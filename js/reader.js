((app) => {
  'use strict';

  let observer = null;
  let currentQuestionId = null;
  let renderedQuestions = [];
  let activeSourceQuestions = [];
  let currentContext = 'reader';
  let answersOnly = false;

  function root() {
    return app.UI.$('#appRoot');
  }

  function questionMap() {
    return new Map(window.ExamData.questions.map((question) => [question.id, question]));
  }

  function shouldTrackReading() {
    return currentContext === 'reader';
  }

  function sectionOptions(sections) {
    return sections.map((section) => `
      <option value="${section.id}">工作項目 ${section.id}：${app.UI.escapeHtml(section.title)}</option>
    `).join('');
  }

  function sidebar(sections) {
    return `
      <aside class="reader-sidebar">
        <p class="reader-sidebar__title">工作項目</p>
        <select class="select reader-sidebar__select" data-reader-section-select>
          <option value="">選擇分類</option>
          ${sectionOptions(sections)}
        </select>
        <div class="reader-sidebar__list">
          ${sections.map((section) => `
            <button class="reader-sidebar__link" type="button" data-reader-section="${section.id}">
              ${app.UI.escapeHtml(section.id)} ${app.UI.escapeHtml(section.title)}
            </button>
          `).join('')}
        </div>
      </aside>
    `;
  }

  function sectionsFromQuestions(questions) {
    const seen = new Map();
    questions.forEach((question) => {
      if (!seen.has(question.sectionId)) {
        seen.set(question.sectionId, {
          id: question.sectionId,
          title: question.sectionTitle,
          total: 0
        });
      }
      seen.get(question.sectionId).total += 1;
    });
    return [...seen.values()];
  }

  function groupedQuestions(questions) {
    const groups = [];
    questions.forEach((question) => {
      const last = groups[groups.length - 1];
      if (!last || last.id !== question.sectionId) {
        groups.push({
          id: question.sectionId,
          title: question.sectionTitle,
          questions: []
        });
      }
      groups[groups.length - 1].questions.push(question);
    });
    return groups;
  }

  function renderDocument(questions) {
    if (!questions.length) {
      return app.UI.empty('沒有符合條件的題目');
    }
    const readIds = new Set(app.Storage.read().readIds);
    return groupedQuestions(questions).map((group) => `
      <section class="reader-section" id="section-${group.id}" data-section-id="${group.id}">
        <h2 class="section-title">工作項目 ${group.id}：${app.UI.escapeHtml(group.title)}</h2>
        ${group.questions.map((question) => app.UI.readerQuestion(question, readIds.has(question.id))).join('')}
      </section>
    `).join('');
  }

  function controls(title, questions, extraActions = '') {
    const stats = app.Storage.stats(window.ExamData.meta.total);
    return `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">${app.UI.escapeHtml(title)}</h1>
          <div class="view-head__meta">
            顯示 ${questions.length} 題 · 閱讀 ${app.UI.formatPercent(stats.reading.percent || 0)} · 完成 ${app.UI.formatPercent(stats.completedRate)}
          </div>
        </div>
        <div class="view-head__actions">
          <input class="input" type="search" placeholder="即時搜尋題號、題目、選項" data-reader-search>
          <input class="input" type="search" placeholder="快速跳題：45 或 245" data-reader-jump>
          <button class="button" type="button" data-reader-action="jump">跳題</button>
          <button class="button" type="button" data-reader-action="answers-only">${answersOnly ? '顯示題目' : '只看答案'}</button>
          <button class="button" type="button" data-action="current-reading">目前閱讀</button>
          ${extraActions}
        </div>
      </header>
    `;
  }

  function render(options = {}) {
    const {
      title = '題庫閱讀',
      questions = window.ExamData.questions,
      baseQuestions = questions,
      context = 'reader',
      extraActions = ''
    } = options;

    currentContext = context;
    renderedQuestions = questions;
    activeSourceQuestions = baseQuestions;
    currentQuestionId = null;
    const sections = sectionsFromQuestions(questions);
    root().innerHTML = `
      ${controls(title, questions, extraActions)}
      <div class="reader-layout ${answersOnly ? 'is-answers-only' : ''}" data-reader-context="${context}">
        ${sidebar(sections)}
        <div class="reader-document">
          ${renderDocument(questions)}
        </div>
      </div>
    `;
    app.UI.setActiveNav(context === 'reader' ? 'reader' : context);
    observe();
    requestAnimationFrame(() => {
      const hashQuestion = app.Search.getByHash(location.hash);
      if (hashQuestion && renderedQuestions.some((question) => question.id === hashQuestion.id)) {
        goToQuestion(hashQuestion.id, false);
      }
    });
  }

  function observe() {
    if (observer) {
      observer.disconnect();
    }
    observer = new IntersectionObserver(onIntersect, {
      root: null,
      rootMargin: '-24% 0px -62% 0px',
      threshold: [0, 0.1, 0.8]
    });
    app.UI.$$('.question', root()).forEach((questionEl) => observer.observe(questionEl));
  }

  function onIntersect(entries) {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));

    if (!visible.length) {
      return;
    }

    setCurrent(visible[0].target.dataset.questionId, true);
  }

  function setCurrent(id, syncUrl) {
    if (!id || id === currentQuestionId) {
      return;
    }
    const questions = questionMap();
    const question = questions.get(id);
    if (!question) {
      return;
    }
    if (currentQuestionId) {
      const previous = document.getElementById(currentQuestionId);
      previous?.classList.remove('is-current');
    }
    currentQuestionId = id;
    document.getElementById(id)?.classList.add('is-current');

    if (shouldTrackReading()) {
      const percent = Math.round((question.globalNumber / window.ExamData.meta.total) * 100);
      app.Storage.setReading(question, percent);
    }
    updateSidebar(question.sectionId);

    if (syncUrl && history.replaceState) {
      history.replaceState(null, '', `#${id}`);
    }
  }

  function markReadIndicator(id) {
    const questionEl = document.getElementById(id);
    questionEl?.classList.add('is-read');
    const check = questionEl?.querySelector(`[data-read-check="${CSS.escape(id)}"]`);
    if (check) {
      check.hidden = false;
    }
    const button = questionEl?.querySelector(`[data-action="mark-read"][data-id="${CSS.escape(id)}"]`);
    if (button) {
      button.textContent = app.UI.readLabel(true);
      button.classList.remove('button--ghost');
      button.classList.add('button--primary');
    }
  }

  function markRead(id) {
    const question = app.Search.getById(id);
    if (!question) {
      return;
    }
    app.Storage.markRead(id);
    markReadIndicator(id);
  }

  function updateSidebar(sectionId) {
    app.UI.$$('.reader-sidebar__link', root()).forEach((button) => {
      button.classList.toggle('is-active', button.dataset.readerSection === sectionId);
    });
  }

  function goToQuestion(id, updateHash = true) {
    const target = document.getElementById(id);
    if (!target) {
      return false;
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
    setCurrent(id, updateHash);
    return true;
  }

  function goToSection(sectionId) {
    const section = root().querySelector(`[data-section-id="${CSS.escape(sectionId)}"]`);
    if (!section) {
      return;
    }
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function currentQuestion() {
    const id = currentQuestionId || app.Storage.read().reading.questionId;
    return id ? app.Search.getById(id) : null;
  }

  function filterReader(query) {
    const filtered = app.Search.filter(query, activeSourceQuestions.length ? activeSourceQuestions : window.ExamData.questions);
    render({
      title: query ? `搜尋：${query}` : '題庫閱讀',
      questions: filtered,
      baseQuestions: activeSourceQuestions,
      context: currentContext
    });
    const input = root().querySelector('[data-reader-search]');
    if (input) {
      input.value = query;
      input.focus();
    }
  }

  function bind() {
    document.addEventListener('click', (event) => {
      const actionButton = event.target.closest('[data-reader-action]');
      if (!actionButton) {
        return;
      }
      const action = actionButton.dataset.readerAction;
      if (action === 'jump') {
        const value = root().querySelector('[data-reader-jump]')?.value;
        const question = app.Search.findByNumber(value);
        if (question) {
          if (!goToQuestion(question.id)) {
            render({ title: '題庫閱讀' });
            requestAnimationFrame(() => goToQuestion(question.id));
          }
        } else {
          app.UI.toast('找不到題號');
        }
      } else if (action === 'answers-only') {
        answersOnly = !answersOnly;
        root().querySelector('.reader-layout')?.classList.toggle('is-answers-only', answersOnly);
        actionButton.textContent = answersOnly ? '顯示題目' : '只看答案';
        if (!answersOnly) {
          app.UI.$$('.question__answer', root()).forEach((answer) => {
            answer.hidden = true;
          });
          app.UI.$$('[data-action="toggle-answer"]', root()).forEach((button) => {
            button.textContent = '顯示答案';
          });
        }
        app.UI.toast(answersOnly ? '只顯示答案' : '顯示完整題目');
      }
    });

    document.addEventListener('click', (event) => {
      const sectionButton = event.target.closest('[data-reader-section]');
      if (sectionButton) {
        goToSection(sectionButton.dataset.readerSection);
      }
    });

    document.addEventListener('change', (event) => {
      const select = event.target.closest('[data-reader-section-select]');
      if (select && select.value) {
        goToSection(select.value);
      }
    });

    document.addEventListener('input', (event) => {
      const search = event.target.closest('[data-reader-search]');
      if (!search) {
        return;
      }
      window.clearTimeout(search._readerTimer);
      search._readerTimer = window.setTimeout(() => filterReader(search.value.trim()), 180);
    });
  }

  app.Reader = {
    bind,
    render,
    goToQuestion,
    currentQuestion,
    markRead,
    get currentQuestionId() {
      return currentQuestionId;
    }
  };
})(window.ExamApp = window.ExamApp || {});
