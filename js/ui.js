((app) => {
  'use strict';

  const optionMarks = {
    1: '①',
    2: '②',
    3: '③',
    4: '④',
    5: '⑤',
    6: '⑥',
    7: '⑦',
    8: '⑧',
    9: '⑨'
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function formatPercent(value) {
    return `${Number.isFinite(value) ? value : 0}%`;
  }

  function answerText(question) {
    return question.answerLabels.join('、');
  }

  function answerFullText(question) {
    const optionMap = new Map(question.options.map((option) => [option.key, option]));
    return question.answer
      .map((key) => {
        const option = optionMap.get(key);
        return option ? `${option.label}${option.text}` : optionMarks[key] || key;
      })
      .join('；');
  }

  function questionTitle(question) {
    return `第 ${question.globalNumber} 題`;
  }

  function questionMeta(question) {
    return `
      <span class="badge badge--primary">${escapeHtml(question.sectionTitle)}</span>
      <span class="badge">${escapeHtml(question.stableId)}</span>
      <span class="badge">${escapeHtml(question.typeLabel)}</span>
    `;
  }

  function staticOptions(question) {
    if (!question.options.length) {
      return `<p class="question__source">${escapeHtml(question.raw)}</p>`;
    }
    return `
      <ul class="question__options">
        ${question.options.map((option) => `
          <li class="question__option">
            <span class="question__option-label">${escapeHtml(option.label)}</span>
            <span>${escapeHtml(option.text)}</span>
          </li>
        `).join('')}
      </ul>
    `;
  }

  function answerBlock(question, hidden = true) {
    return `
      <div class="question__answer" id="answer-${question.id}" ${hidden ? 'hidden' : ''}>
        <strong>正確答案：${escapeHtml(answerText(question))}</strong>
        <div>${escapeHtml(answerFullText(question))}</div>
      </div>
    `;
  }

  function favoriteLabel(question) {
    return app.Storage.isFavorite(question.id) ? '★ 已收藏' : '☆ 收藏';
  }

  function readLabel(isRead) {
    return isRead ? '✓ 已讀' : '已讀';
  }

  function readerQuestion(question, isRead = false) {
    return `
      <article class="question ${isRead ? 'is-read' : ''}" id="${question.id}" data-question-id="${question.id}" tabindex="-1">
        <div class="question__top">
          <div>
            <h3 class="question__title">
              <a href="#${question.id}" aria-label="${escapeHtml(questionTitle(question))} anchor">${escapeHtml(questionTitle(question))}</a>
              <span class="question__read-check" data-read-check="${question.id}" ${isRead ? '' : 'hidden'} aria-label="已閱讀">✓</span>
            </h3>
            <div class="question__meta">${questionMeta(question)}</div>
          </div>
        </div>
        <p class="question__stem">${escapeHtml(question.stem || question.raw)}</p>
        ${staticOptions(question)}
        <div class="question__actions">
          <button class="button button--ghost" type="button" data-action="toggle-favorite" data-id="${question.id}">${favoriteLabel(question)}</button>
          <button class="button button--ghost" type="button" data-action="toggle-answer" data-id="${question.id}">顯示答案</button>
          <button class="button ${isRead ? 'button--primary' : 'button--ghost'}" type="button" data-action="mark-read" data-id="${question.id}">${readLabel(isRead)}</button>
        </div>
        ${answerBlock(question)}
      </article>
    `;
  }

  function choiceInputs(question, selected = []) {
    const inputType = question.type === 'multiple' ? 'checkbox' : 'radio';
    const name = `answer-${question.id}`;
    return `
      <div class="choice-list" data-choice-list="${question.id}">
        ${question.options.map((option) => {
          const checked = selected.includes(option.key) ? 'checked' : '';
          return `
            <label class="choice">
              <input type="${inputType}" name="${name}" value="${option.key}" ${checked}>
              <span class="choice__label">${escapeHtml(option.label)}</span>
              <span>${escapeHtml(option.text)}</span>
            </label>
          `;
        }).join('')}
      </div>
    `;
  }

  function practiceQuestion(question, selected = [], feedback = '') {
    return `
      <article class="panel" data-practice-question="${question.id}">
        <div class="question__top">
          <div>
            <h2 class="question__title">${escapeHtml(questionTitle(question))}</h2>
            <div class="question__meta">${questionMeta(question)}</div>
          </div>
          <button class="button button--ghost" type="button" data-action="toggle-favorite" data-id="${question.id}">${favoriteLabel(question)}</button>
        </div>
        <p class="question__stem">${escapeHtml(question.stem || question.raw)}</p>
        ${choiceInputs(question, selected)}
        <div class="button-row">
          <button class="button button--primary" type="button" data-practice-action="submit">送出</button>
          <button class="button" type="button" data-practice-action="next">下一題</button>
          <button class="button button--ghost" type="button" data-action="copy-question" data-id="${question.id}">複製題目</button>
        </div>
        ${feedback}
      </article>
    `;
  }

  function empty(message) {
    return `<div class="empty-state">${escapeHtml(message)}</div>`;
  }

  function progress(value) {
    const safeValue = Math.max(0, Math.min(100, Number(value) || 0));
    return `
      <div class="progress" aria-label="進度 ${safeValue}%">
        <div class="progress__bar" style="width: ${safeValue}%"></div>
      </div>
    `;
  }

  let toastTimer = null;
  function toast(message) {
    const toastEl = $('#toast');
    if (!toastEl) {
      return;
    }
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 1800);
  }

  function setActiveNav(view) {
    $$('.app-nav__item').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.nav === view);
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    return Promise.resolve();
  }

  function questionCopyText(question) {
    return [
      `${questionTitle(question)} ${question.sectionTitle} ${question.stableId}`,
      question.raw,
      `答案：${answerText(question)} ${answerFullText(question)}`
    ].join('\n');
  }

  function applyTheme(enabled) {
    document.documentElement.classList.toggle('is-dark', Boolean(enabled));
  }

  function applyFontScale(fontScale) {
    const safeScale = ['normal', 'large', 'xlarge'].includes(fontScale) ? fontScale : 'normal';
    if (safeScale === 'normal') {
      document.documentElement.removeAttribute('data-font-scale');
    } else {
      document.documentElement.dataset.fontScale = safeScale;
    }
  }

  app.UI = {
    $,
    $$,
    escapeHtml,
    formatPercent,
    answerText,
    answerFullText,
    questionTitle,
    questionMeta,
    readLabel,
    readerQuestion,
    practiceQuestion,
    choiceInputs,
    answerBlock,
    empty,
    progress,
    toast,
    setActiveNav,
    copyText,
    questionCopyText,
    applyTheme,
    applyFontScale
  };
})(window.ExamApp = window.ExamApp || {});
