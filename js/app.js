((app) => {
  'use strict';

  const data = window.ExamData;
  const root = () => app.UI.$('#appRoot');
  const siteTitle = '證照題庫練習平台';

  function applySiteMeta() {
    const bankTitle = data.meta?.title || '題庫';
    const bankId = data.meta?.bankId || '題庫';
    document.title = `${bankTitle}｜${siteTitle}`;

    const bankIdEl = app.UI.$('#siteBankId');
    const titleEl = app.UI.$('#siteTitle');
    if (bankIdEl) {
      bankIdEl.textContent = bankId;
    }
    if (titleEl) {
      titleEl.textContent = siteTitle;
    }
  }

  function lastReadingText(reading) {
    if (!reading || !reading.questionId) {
      return '尚未開始';
    }
    return `工作項目 ${reading.sectionId} ${reading.sectionTitle} · 第 ${reading.localNumber} 題`;
  }

  function renderHome() {
    app.Exam.clearTimer();
    const stats = app.Storage.stats(data.meta.total);
    root().innerHTML = `
      <section class="dashboard">
        <header class="view-head">
          <div>
            <h1 class="view-head__title">${app.UI.escapeHtml(data.meta.title)}</h1>
            <div class="view-head__meta">GitHub Pages 靜態版 · ${app.UI.escapeHtml(data.meta.bankId)}</div>
          </div>
          <div class="view-head__actions">
            <button class="button button--primary" type="button" data-action="last-reading">繼續閱讀</button>
            <button class="button" type="button" data-nav="reader">題庫閱讀</button>
          </div>
        </header>

        <div class="stats-grid">
          <div class="stat-card"><div class="stat-card__label">總題數</div><div class="stat-card__value">${stats.total}</div></div>
          <div class="stat-card"><div class="stat-card__label">分類數</div><div class="stat-card__value">${data.meta.sections.length}</div></div>
          <div class="stat-card"><div class="stat-card__label">已完成題數</div><div class="stat-card__value">${stats.completed}</div></div>
          <div class="stat-card"><div class="stat-card__label">正確率</div><div class="stat-card__value">${stats.correctRate}%</div></div>
        </div>

        <section class="panel">
          <h2 class="panel__title">最後閱讀位置</h2>
          <p>${app.UI.escapeHtml(lastReadingText(stats.reading))}</p>
          ${app.UI.progress(stats.reading.percent || 0)}
        </section>

        <div class="action-grid">
          ${homeAction('reader', '題庫閱讀', `${stats.completedRate}% 完成`, '→')}
          ${homeAction('practice', '分類練習', `${stats.attempts} 次作答`, '✓')}
          ${homeAction('exam', '模擬考', `${stats.examRecords.length} 份紀錄`, '◷')}
          ${homeAction('wrong', '錯題本', `${stats.wrongCount} 題`, '✕')}
          ${homeAction('favorites', '收藏題', `${stats.favorites} 題`, '★')}
          ${homeAction('stats', '統計資料', `${stats.correct} 對 / ${stats.wrong} 錯`, '％')}
        </div>
      </section>
    `;
    app.UI.setActiveNav('home');
  }

  function homeAction(view, title, meta, icon) {
    return `
      <button class="action-card" type="button" data-nav="${view}">
        <span>
          <span class="action-card__title">${app.UI.escapeHtml(title)}</span>
          <span class="action-card__meta">${app.UI.escapeHtml(meta)}</span>
        </span>
        <span class="action-card__icon" aria-hidden="true">${icon}</span>
      </button>
    `;
  }

  function renderStats() {
    app.Exam.clearTimer();
    const stats = app.Storage.stats(data.meta.total);
    const storage = app.Storage.read();
    root().innerHTML = `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">統計資料</h1>
          <div class="view-head__meta">閱讀、作答與模擬考紀錄</div>
        </div>
        <div class="view-head__actions">
          <button class="button button--danger" type="button" data-action="reset-stats">重置統計</button>
        </div>
      </header>

      <div class="stats-grid">
        <div class="stat-card"><div class="stat-card__label">閱讀完成率</div><div class="stat-card__value">${stats.completedRate}%</div></div>
        <div class="stat-card"><div class="stat-card__label">正確率</div><div class="stat-card__value">${stats.correctRate}%</div></div>
        <div class="stat-card"><div class="stat-card__label">收藏題</div><div class="stat-card__value">${stats.favorites}</div></div>
        <div class="stat-card"><div class="stat-card__label">錯題</div><div class="stat-card__value">${stats.wrongCount}</div></div>
        <div class="stat-card"><div class="stat-card__label">模擬考已考</div><div class="stat-card__value">${stats.examQuestionCount} / ${stats.examQuestionRate}%</div></div>
      </div>

      <section class="panel">
        <h2 class="panel__title">工作項目</h2>
        <ul class="list">
          ${data.meta.sections.map((section) => {
            const sectionQuestions = data.questions.filter((question) => question.sectionId === section.id);
            const readCount = sectionQuestions.filter((question) => storage.readIds.includes(question.id)).length;
            return `
              <li class="list__item">
                <strong>工作項目 ${section.id}：${app.UI.escapeHtml(section.title)}</strong>
                <div>${readCount} / ${section.total} 題 · ${section.total ? Math.round((readCount / section.total) * 100) : 0}%</div>
                ${app.UI.progress(section.total ? Math.round((readCount / section.total) * 100) : 0)}
              </li>
            `;
          }).join('')}
        </ul>
      </section>

      <section class="panel">
        <h2 class="panel__title">模擬考紀錄</h2>
        ${stats.examRecords.length ? `
          <ul class="list">
            ${stats.examRecords.map((record) => `
              <li class="list__item">
                <strong>${new Date(record.createdAt).toLocaleString()}</strong>
                <div>${record.correct} / ${record.total} · 正確率 ${record.rate}% · ${Math.floor(record.seconds / 60)}分${record.seconds % 60}秒</div>
              </li>
            `).join('')}
          </ul>
        ` : app.UI.empty('尚無模擬考紀錄')}
      </section>
    `;
    app.UI.setActiveNav('stats');
  }

  function renderSearch(query = '') {
    app.Exam.clearTimer();
    const results = app.Search.filter(query, data.questions).slice(0, 120);
    root().innerHTML = `
      <header class="view-head">
        <div>
          <h1 class="view-head__title">搜尋</h1>
          <div class="view-head__meta">${query ? `找到 ${results.length} 筆` : '輸入題號、題目或選項文字'}</div>
        </div>
        <div class="view-head__actions">
          <input class="input" type="search" value="${app.UI.escapeHtml(query)}" placeholder="即時搜尋" data-search-input autofocus>
        </div>
      </header>
      <section class="panel">
        ${query ? searchResults(results) : app.UI.empty('')}
      </section>
    `;
    app.UI.setActiveNav('');
    const input = root().querySelector('[data-search-input]');
    input?.focus();
  }

  function searchResults(results) {
    if (!results.length) {
      return app.UI.empty('沒有符合的題目');
    }
    return `
      <ul class="list">
        ${results.map((question) => `
          <li class="list__item">
            <strong>${app.UI.escapeHtml(app.UI.questionTitle(question))}</strong>
            <span class="badge">${app.UI.escapeHtml(question.sectionTitle)}</span>
            <span class="badge">${app.UI.escapeHtml(question.typeLabel)}</span>
            <p>${app.UI.escapeHtml(question.stem || question.raw)}</p>
            <button class="button" type="button" data-open-question="${question.id}">閱讀此題</button>
            <button class="button button--ghost" type="button" data-action="toggle-favorite" data-id="${question.id}">${app.Storage.isFavorite(question.id) ? '★ 已收藏' : '☆ 收藏'}</button>
          </li>
        `).join('')}
      </ul>
    `;
  }

  function renderCollection(type) {
    app.Exam.clearTimer();
    const storage = app.Storage.read();
    const ids = type === 'favorites' ? storage.favorites : storage.wrong;
    const title = type === 'favorites' ? '收藏題' : '錯題本';
    const questions = app.Search.idsToQuestions(ids);
    const extraActions = `
      <button class="button button--primary" type="button" data-collection-practice="${type}">集中練習</button>
      ${type === 'wrong' ? '<button class="button button--danger" type="button" data-action="clear-wrong">全部清空</button>' : ''}
    `;
    if (!questions.length) {
      root().innerHTML = `
        <header class="view-head">
          <div>
            <h1 class="view-head__title">${title}</h1>
            <div class="view-head__meta">0 題</div>
          </div>
        </header>
        ${app.UI.empty(type === 'favorites' ? '尚無收藏題' : '尚無錯題')}
      `;
      app.UI.setActiveNav(type);
      return;
    }
    app.Reader.render({
      title,
      questions,
      context: type,
      extraActions
    });
  }

  function openQuestion(id) {
    const question = app.Search.getById(id);
    if (!question) {
      app.UI.toast('找不到題目');
      return;
    }
    app.Reader.render({ title: '題庫閱讀' });
    requestAnimationFrame(() => {
      app.Reader.goToQuestion(question.id);
    });
  }

  function goLastReading() {
    const reading = app.Storage.read().reading;
    if (reading?.questionId) {
      openQuestion(reading.questionId);
    } else {
      navigate('reader');
    }
  }

  function goCurrentReading() {
    const current = app.Reader.currentQuestion();
    if (current && document.getElementById(current.id)) {
      app.Reader.goToQuestion(current.id);
      return;
    }
    goLastReading();
  }

  function navigate(view) {
    if (view !== 'exam') {
      app.Exam.clearTimer();
    }
    if (view === 'home') {
      renderHome();
    } else if (view === 'reader') {
      app.Reader.render({ title: '題庫閱讀' });
    } else if (view === 'practice') {
      app.Quiz.renderSetup();
    } else if (view === 'exam') {
      app.Exam.setup();
    } else if (view === 'wrong' || view === 'favorites') {
      renderCollection(view);
    } else if (view === 'stats') {
      renderStats();
    }
    root().focus({ preventScroll: true });
  }

  function setToolPanel(open) {
    const panel = app.UI.$('#toolPanel');
    const backdrop = app.UI.$('#toolBackdrop');
    const toggle = app.UI.$('[data-action="toggle-tools"]');
    if (!panel || !toggle) {
      return;
    }
    panel.hidden = !open;
    if (backdrop) {
      backdrop.hidden = !open;
    }
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      const search = app.UI.$('#globalSearchInput');
      window.setTimeout(() => search?.focus(), 0);
    }
  }

  function cycleFontScale() {
    const order = ['normal', 'large', 'xlarge'];
    const labels = {
      normal: '一般字型',
      large: '大字型',
      xlarge: '更大字型'
    };
    const current = app.Storage.read().fontScale || 'normal';
    const currentIndex = order.includes(current) ? order.indexOf(current) : 0;
    const next = order[(currentIndex + 1) % order.length];
    app.Storage.setFontScale(next);
    app.UI.applyFontScale(next);
    app.UI.toast(labels[next]);
  }

  function refreshFavoriteButtons(id) {
    const label = app.Storage.isFavorite(id) ? '★ 已收藏' : '☆ 收藏';
    app.UI.$$(`[data-action="toggle-favorite"][data-id="${id}"]`).forEach((button) => {
      button.textContent = label;
    });
  }

  function bindGlobalEvents() {
    document.addEventListener('click', (event) => {
      const nav = event.target.closest('[data-nav]');
      if (nav) {
        setToolPanel(false);
        navigate(nav.dataset.nav);
        return;
      }

      const open = event.target.closest('[data-open-question]');
      if (open) {
        openQuestion(open.dataset.openQuestion);
        return;
      }

      const collectionPractice = event.target.closest('[data-collection-practice]');
      if (collectionPractice) {
        const storage = app.Storage.read();
        const ids = collectionPractice.dataset.collectionPractice === 'favorites'
          ? storage.favorites
          : storage.wrong;
        app.Quiz.startFromIds(ids);
        return;
      }

      const action = event.target.closest('[data-action]');
      if (!action) {
        return;
      }
      handleAction(action);
    });

    document.addEventListener('submit', (event) => {
      if (event.target.id !== 'globalSearchForm') {
        return;
      }
      event.preventDefault();
      const query = app.UI.$('#globalSearchInput')?.value.trim() || '';
      const question = app.Search.findByNumber(query);
      setToolPanel(false);
      if (question) {
        openQuestion(question.id);
      } else {
        renderSearch(query);
      }
    });

    document.addEventListener('input', (event) => {
      if (event.target.matches('#globalSearchInput')) {
        const query = event.target.value.trim();
        window.clearTimeout(event.target._searchTimer);
        event.target._searchTimer = window.setTimeout(() => {
          if (query.length >= 2) {
            renderSearch(query);
          }
        }, 220);
      }

      if (event.target.matches('[data-search-input]')) {
        const query = event.target.value.trim();
        window.clearTimeout(event.target._searchTimer);
        event.target._searchTimer = window.setTimeout(() => renderSearch(query), 160);
      }
    });
  }

  function handleAction(action) {
    const type = action.dataset.action;
    if (type === 'toggle-theme') {
      const enabled = !document.documentElement.classList.contains('is-dark');
      app.Storage.setDarkMode(enabled);
      app.UI.applyTheme(enabled);
    } else if (type === 'cycle-font-size') {
      cycleFontScale();
    } else if (type === 'toggle-tools') {
      const panel = app.UI.$('#toolPanel');
      setToolPanel(Boolean(panel?.hidden));
    } else if (type === 'close-tools') {
      setToolPanel(false);
    } else if (type === 'last-reading') {
      setToolPanel(false);
      goLastReading();
    } else if (type === 'current-reading') {
      goCurrentReading();
    } else if (type === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (type === 'toggle-favorite') {
      app.Storage.toggleFavorite(action.dataset.id);
      refreshFavoriteButtons(action.dataset.id);
      app.UI.toast(app.Storage.isFavorite(action.dataset.id) ? '已加入收藏' : '已取消收藏');
    } else if (type === 'toggle-answer') {
      const answer = document.getElementById(`answer-${action.dataset.id}`);
      if (answer) {
        const nextHidden = !answer.hidden;
        answer.hidden = nextHidden;
        action.textContent = nextHidden ? '顯示答案' : '隱藏答案';
      }
    } else if (type === 'mark-read') {
      app.Reader.markRead(action.dataset.id);
      app.UI.toast('已標記為已讀');
    } else if (type === 'copy-question') {
      const question = app.Search.getById(action.dataset.id);
      if (question) {
        app.UI.copyText(app.UI.questionCopyText(question)).then(() => app.UI.toast('已複製題目'));
      }
    } else if (type === 'clear-wrong') {
      app.Storage.clearWrong();
      app.UI.toast('錯題本已清空');
      renderCollection('wrong');
    } else if (type === 'reset-stats') {
      const confirmed = window.confirm('這會清除閱讀進度、上次閱讀、答題紀錄、錯題本、模擬考紀錄與已考過題目，收藏題會保留。確定要重置統計嗎？');
      if (!confirmed) {
        return;
      }
      app.Storage.resetStats();
      app.UI.toast('統計記錄已重置');
      renderStats();
    }
  }

  function init() {
    applySiteMeta();
    const savedState = app.Storage.read();
    app.UI.applyTheme(savedState.darkMode);
    app.UI.applyFontScale(savedState.fontScale);
    app.Reader.bind();
    app.Quiz.bind();
    app.Exam.bind();
    bindGlobalEvents();

    const hashQuestion = app.Search.getByHash(location.hash);
    if (hashQuestion) {
      openQuestion(hashQuestion.id);
    } else {
      renderHome();
    }
  }

  window.addEventListener('DOMContentLoaded', init);

  app.App = {
    navigate,
    openQuestion,
    renderHome
  };
})(window.ExamApp = window.ExamApp || {});
