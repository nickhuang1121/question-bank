((app) => {
  'use strict';

  const state = {
    pool: [],
    index: 0,
    currentFeedback: ''
  };

  function root() {
    return app.UI.$('#appRoot');
  }

  function shuffle(items) {
    return [...items].sort(() => Math.random() - 0.5);
  }

  function buildPool(mode, sectionId) {
    const storage = app.Storage.read();
    let questions = window.ExamData.questions;

    if (mode === 'section') {
      questions = app.Search.bySection(sectionId, questions);
    } else if (mode === 'unanswered') {
      questions = questions.filter((question) => !storage.answered[question.id]);
    } else if (mode === 'wrong') {
      questions = app.Search.idsToQuestions(storage.wrong);
    } else if (mode === 'favorites') {
      questions = app.Search.idsToQuestions(storage.favorites);
    }

    return shuffle(questions);
  }

  function filterPanel() {
    return `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">分類練習</h1>
          <div class="view-head__meta">送出後立即判斷，答錯會加入錯題本</div>
        </div>
      </header>
      <section class="panel">
        <div class="form-grid">
          <label class="field">
            <span class="field__label">題目範圍</span>
            <select class="select" data-quiz-mode>
              <option value="all">全部</option>
              <option value="section">指定工作項目</option>
              <option value="unanswered">未作答</option>
              <option value="wrong">錯題</option>
              <option value="favorites">收藏</option>
            </select>
          </label>
          <label class="field">
            <span class="field__label">工作項目</span>
            <select class="select" data-quiz-section>
              ${window.ExamData.meta.sections.map((section) => `
                <option value="${section.id}">${section.id} ${app.UI.escapeHtml(section.title)}</option>
              `).join('')}
            </select>
          </label>
          <div class="field">
            <span class="field__label">&nbsp;</span>
            <button class="button button--primary" type="button" data-quiz-action="start">開始練習</button>
          </div>
        </div>
      </section>
      <div id="practiceArea"></div>
    `;
  }

  function renderSetup() {
    root().innerHTML = filterPanel();
    app.UI.setActiveNav('practice');
  }

  function renderQuestion() {
    const area = app.UI.$('#practiceArea');
    if (!area) {
      return;
    }
    if (!state.pool.length) {
      area.innerHTML = app.UI.empty('目前沒有可練習的題目');
      return;
    }

    const question = state.pool[state.index];
    area.innerHTML = `
      <div class="panel">
        <div class="toolbar">
          <span class="badge badge--primary">${state.index + 1} / ${state.pool.length}</span>
          <button class="button" type="button" data-quiz-action="prev" ${state.index === 0 ? 'disabled' : ''}>上一題</button>
          <button class="button" type="button" data-practice-action="next">下一題</button>
        </div>
      </div>
      ${app.UI.practiceQuestion(question, [], state.currentFeedback)}
    `;
  }

  function start(mode, sectionId) {
    state.pool = buildPool(mode, sectionId);
    state.index = 0;
    state.currentFeedback = '';
    renderQuestion();
  }

  function collectAnswer(question) {
    const inputs = app.UI.$$(`[data-choice-list="${question.id}"] input:checked`, root());
    return inputs.map((input) => input.value).sort();
  }

  function equalAnswer(selected, answer) {
    const sortedAnswer = [...answer].sort();
    return selected.length === sortedAnswer.length && selected.every((value, index) => value === sortedAnswer[index]);
  }

  function submit() {
    const question = state.pool[state.index];
    if (!question) {
      return;
    }
    const selected = collectAnswer(question);
    if (!selected.length) {
      app.UI.toast('請先選擇答案');
      return;
    }

    const isCorrect = equalAnswer(selected, question.answer);
    app.Storage.recordAnswer(question, isCorrect, selected, 'practice');
    state.currentFeedback = `
      <div class="feedback ${isCorrect ? 'feedback--correct' : 'feedback--wrong'}">
        <strong>${isCorrect ? '✔ 正確' : '✘ 錯誤'}</strong>
        <div>正確答案：${app.UI.escapeHtml(app.UI.answerText(question))}</div>
        <div>${app.UI.escapeHtml(app.UI.answerFullText(question))}</div>
      </div>
    `;
    renderQuestion();
  }

  function next() {
    if (!state.pool.length) {
      return;
    }
    state.index = (state.index + 1) % state.pool.length;
    state.currentFeedback = '';
    renderQuestion();
  }

  function prev() {
    if (!state.pool.length || state.index === 0) {
      return;
    }
    state.index -= 1;
    state.currentFeedback = '';
    renderQuestion();
  }

  function startFromIds(ids) {
    state.pool = shuffle(app.Search.idsToQuestions(ids));
    state.index = 0;
    state.currentFeedback = '';
    root().innerHTML = `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">集中練習</h1>
          <div class="view-head__meta">共 ${state.pool.length} 題</div>
        </div>
      </header>
      <div id="practiceArea"></div>
    `;
    renderQuestion();
  }

  function bind() {
    document.addEventListener('click', (event) => {
      const quizButton = event.target.closest('[data-quiz-action]');
      if (quizButton) {
        const action = quizButton.dataset.quizAction;
        if (action === 'start') {
          const mode = root().querySelector('[data-quiz-mode]')?.value || 'all';
          const sectionId = root().querySelector('[data-quiz-section]')?.value || '01';
          start(mode, sectionId);
        } else if (action === 'prev') {
          prev();
        }
      }

      const practiceButton = event.target.closest('[data-practice-action]');
      if (!practiceButton) {
        return;
      }
      if (practiceButton.dataset.practiceAction === 'submit') {
        submit();
      } else if (practiceButton.dataset.practiceAction === 'next') {
        next();
      }
    });
  }

  app.Quiz = {
    bind,
    renderSetup,
    start,
    startFromIds,
    equalAnswer
  };
})(window.ExamApp = window.ExamApp || {});
