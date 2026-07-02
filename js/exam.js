((app) => {
  'use strict';

  const state = {
    questions: [],
    index: 0,
    answers: {},
    marked: new Set(),
    startedAt: null,
    timerId: null,
    elapsed: 0
  };

  function root() {
    return app.UI.$('#appRoot');
  }

  function shuffle(items) {
    return [...items].sort(() => Math.random() - 0.5);
  }

  function formatTime(seconds) {
    const min = Math.floor(seconds / 60).toString().padStart(2, '0');
    const sec = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${min}:${sec}`;
  }

  function clearTimer() {
    if (state.timerId) {
      window.clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function setup() {
    clearTimer();
    const testedCount = app.Storage.examQuestionIds().length;
    const testedRate = window.ExamData.meta.total ? Math.round((testedCount / window.ExamData.meta.total) * 100) : 0;
    root().innerHTML = `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">模擬考</h1>
          <div class="view-head__meta">隨機抽題，交卷後產生分數與錯題列表</div>
        </div>
      </header>
      <section class="panel">
        <div class="form-grid form-grid--exam">
          <label class="field">
            <span class="field__label">題數</span>
            <select class="select" data-exam-size>
              <option value="20">20 題</option>
              <option value="40">40 題</option>
              <option value="80">80 題</option>
              <option value="100">100 題</option>
              <option value="all">全部</option>
            </select>
          </label>
          <label class="field">
            <span class="field__label">範圍</span>
            <select class="select" data-exam-scope>
              <option value="all">全部</option>
              ${window.ExamData.meta.sections.map((section) => `
                <option value="${section.id}">${section.id} ${app.UI.escapeHtml(section.title)}</option>
              `).join('')}
            </select>
          </label>
          <div class="checkbox-field">
            <input id="examExcludeTested" type="checkbox" data-exam-exclude-tested>
            <span class="checkbox-field__body">
              <label class="checkbox-field__title" for="examExcludeTested">排除已考過的題目</label>
              <span class="checkbox-field__hint">目前已考過 ${testedCount} 題 / ${testedRate}%，勾選後只抽未考過題目。</span>
              <button class="text-link text-link--small" type="button" data-exam-action="clear-tested">重置已考過題目記錄</button>
            </span>
          </div>
          <div class="field">
            <span class="field__label">&nbsp;</span>
            <button class="button button--primary" type="button" data-exam-action="start">開始模擬考</button>
          </div>
        </div>
      </section>
    `;
    app.UI.setActiveNav('exam');
  }

  function start() {
    const sizeValue = root().querySelector('[data-exam-size]')?.value || '20';
    const scope = root().querySelector('[data-exam-scope]')?.value || 'all';
    const excludeTested = Boolean(root().querySelector('[data-exam-exclude-tested]')?.checked);
    let source = app.Search.bySection(scope, window.ExamData.questions);
    if (excludeTested) {
      const testedIds = new Set(app.Storage.examQuestionIds());
      source = source.filter((question) => !testedIds.has(question.id));
      if (!source.length) {
        app.UI.toast('這個範圍已經沒有未考過的題目');
        return;
      }
    }
    source = shuffle(source);
    const size = sizeValue === 'all' ? source.length : Number(sizeValue);
    state.questions = source.slice(0, Math.min(size, source.length));
    if (excludeTested && sizeValue !== 'all' && state.questions.length < size) {
      app.UI.toast(`未考過題目只剩 ${state.questions.length} 題`);
    }
    state.index = 0;
    state.answers = {};
    state.marked = new Set();
    state.startedAt = Date.now();
    state.elapsed = 0;
    clearTimer();
    state.timerId = window.setInterval(() => {
      state.elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
      const timer = root().querySelector('[data-exam-timer]');
      if (timer) {
        timer.textContent = formatTime(state.elapsed);
      }
    }, 1000);
    renderExam();
  }

  function currentQuestion() {
    return state.questions[state.index] || null;
  }

  function renderExam() {
    const question = currentQuestion();
    if (!question) {
      root().innerHTML = app.UI.empty('沒有可模擬考的題目');
      return;
    }

    root().innerHTML = `
      <section class="exam-shell">
        <header class="view-head">
          <div>
            <h1 class="view-head__title">模擬考</h1>
            <div class="view-head__meta">
              <span data-exam-timer>${formatTime(state.elapsed)}</span> ·
              第 ${state.index + 1} / ${state.questions.length} 題
            </div>
          </div>
        </header>
        <div class="exam-nav">
          ${state.questions.map((item, index) => `
            <button class="exam-nav__item ${index === state.index ? 'is-active' : ''} ${state.answers[item.id]?.length ? 'is-answered' : ''} ${state.marked.has(item.id) ? 'is-marked' : ''}"
              type="button" data-exam-goto="${index}" aria-label="第 ${index + 1} 題">${index + 1}</button>
          `).join('')}
        </div>
        <article class="panel" data-exam-question="${question.id}">
          <div class="question__meta">${app.UI.questionMeta(question)}</div>
          <h2 class="question__title">${app.UI.escapeHtml(app.UI.questionTitle(question))}</h2>
          <p class="question__stem">${app.UI.escapeHtml(question.stem || question.raw)}</p>
          ${app.UI.choiceInputs(question, state.answers[question.id] || [])}
          <div class="exam-actions">
            <button class="button" type="button" data-exam-action="prev" ${state.index === 0 ? 'disabled' : ''}>上一題</button>
            <button class="button" type="button" data-exam-action="next" ${state.index === state.questions.length - 1 ? 'disabled' : ''}>下一題</button>
            <button class="button" type="button" data-exam-action="mark">${state.marked.has(question.id) ? '取消標記' : '標記'}</button>
            <button class="button button--primary" type="button" data-exam-action="submit">交卷</button>
          </div>
        </article>
      </section>
    `;
  }

  function collect(question) {
    return app.UI.$$(`[data-choice-list="${question.id}"] input:checked`, root())
      .map((input) => input.value)
      .sort();
  }

  function saveCurrentAnswer() {
    const question = currentQuestion();
    if (!question) {
      return;
    }
    state.answers[question.id] = collect(question);
  }

  function goto(index) {
    saveCurrentAnswer();
    state.index = Math.max(0, Math.min(state.questions.length - 1, index));
    renderExam();
  }

  function submit() {
    saveCurrentAnswer();
    clearTimer();
    let correct = 0;
    const wrongItems = [];

    state.questions.forEach((question) => {
      const selected = state.answers[question.id] || [];
      const isCorrect = app.Quiz.equalAnswer(selected, question.answer);
      if (isCorrect) {
        correct += 1;
      } else {
        wrongItems.push({ question, selected });
      }
      app.Storage.recordAnswer(question, isCorrect, selected, 'exam');
    });

    const total = state.questions.length;
    const rate = total ? Math.round((correct / total) * 100) : 0;
    const questionIds = state.questions.map((question) => question.id);
    const record = {
      id: `exam-${Date.now()}`,
      createdAt: new Date().toISOString(),
      total,
      correct,
      wrong: total - correct,
      rate,
      seconds: state.elapsed,
      questionIds
    };
    app.Storage.recordExamQuestions(questionIds);
    app.Storage.addExamRecord(record);
    renderResult(record, wrongItems);
  }

  function renderResult(record, wrongItems) {
    root().innerHTML = `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">交卷結果</h1>
          <div class="view-head__meta">用時 ${formatTime(record.seconds)}</div>
        </div>
        <div class="view-head__actions">
          <button class="button button--primary" type="button" data-nav="exam">再考一次</button>
          <button class="button" type="button" data-nav="wrong">查看錯題本</button>
        </div>
      </header>
      <section class="result-box">
        <p class="result-box__score">${record.correct} / ${record.total}</p>
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-card__label">分數</div><div class="stat-card__value">${record.rate}</div></div>
          <div class="stat-card"><div class="stat-card__label">正確率</div><div class="stat-card__value">${record.rate}%</div></div>
          <div class="stat-card"><div class="stat-card__label">錯題</div><div class="stat-card__value">${record.wrong}</div></div>
          <div class="stat-card"><div class="stat-card__label">時間</div><div class="stat-card__value">${formatTime(record.seconds)}</div></div>
        </div>
      </section>
      <section class="panel">
        <h2 class="panel__title">錯題列表</h2>
        ${wrongItems.length ? `
          <ul class="list">
            ${wrongItems.map(({ question, selected }) => `
              <li class="list__item">
                <strong>${app.UI.escapeHtml(app.UI.questionTitle(question))}</strong>
                <span class="badge">${app.UI.escapeHtml(question.sectionTitle)}</span>
                <p>${app.UI.escapeHtml(question.stem || question.raw)}</p>
                <p>作答：${selected.length ? app.UI.escapeHtml(selected.join('、')) : '未作答'} · 正確：${app.UI.escapeHtml(app.UI.answerText(question))}</p>
                <button class="button" type="button" data-open-question="${question.id}">閱讀此題</button>
              </li>
            `).join('')}
          </ul>
        ` : app.UI.empty('本次沒有錯題')}
      </section>
    `;
  }

  function bind() {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-exam-action]');
      if (button) {
        const action = button.dataset.examAction;
        if (action === 'start') {
          start();
        } else if (action === 'clear-tested') {
          const confirmed = window.confirm('只會清除「已考過題目」記錄，模擬考成績與錯題本會保留。確定要重置嗎？');
          if (!confirmed) {
            return;
          }
          app.Storage.clearExamQuestionIds();
          app.UI.toast('已考過題目記錄已重置');
          setup();
        } else if (action === 'prev') {
          goto(state.index - 1);
        } else if (action === 'next') {
          goto(state.index + 1);
        } else if (action === 'mark') {
          const question = currentQuestion();
          if (question) {
            if (state.marked.has(question.id)) {
              state.marked.delete(question.id);
            } else {
              state.marked.add(question.id);
            }
            renderExam();
          }
        } else if (action === 'submit') {
          submit();
        }
      }

      const gotoButton = event.target.closest('[data-exam-goto]');
      if (gotoButton) {
        goto(Number(gotoButton.dataset.examGoto));
      }
    });

    document.addEventListener('change', (event) => {
      if (event.target.closest('[data-exam-question] input')) {
        saveCurrentAnswer();
      }
    });
  }

  app.Exam = {
    bind,
    setup,
    clearTimer
  };
})(window.ExamApp = window.ExamApp || {});
