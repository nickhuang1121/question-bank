((app) => {
  'use strict';

  const normalize = (value) => String(value ?? '').trim().toLowerCase();

  function allQuestions() {
    return window.ExamData.questions;
  }

  function getById(id) {
    return allQuestions().find((question) => question.id === id) || null;
  }

  function getByHash(hash) {
    const id = String(hash || '').replace(/^#/, '');
    return getById(id);
  }

  function findByNumber(value) {
    const raw = String(value || '').trim();
    if (!raw) {
      return null;
    }

    const hashMatch = raw.match(/q-(\d+)/i);
    if (hashMatch) {
      return getById(`q-${hashMatch[1].padStart(3, '0')}`);
    }

    const stableMatch = raw.match(/^(\d{1,2})-(\d{1,3})$/);
    if (stableMatch) {
      const stableId = `${stableMatch[1].padStart(2, '0')}-${stableMatch[2].padStart(3, '0')}`;
      return allQuestions().find((question) => question.stableId === stableId) || null;
    }

    const number = Number(raw.replace(/\D/g, ''));
    if (!Number.isFinite(number) || number <= 0) {
      return null;
    }

    return allQuestions().find((question) => question.globalNumber === number)
      || allQuestions().find((question) => question.localNumber === number)
      || null;
  }

  function filter(query, source = allQuestions()) {
    const term = normalize(query);
    if (!term) {
      return source;
    }
    return source.filter((question) => question.searchText.includes(term));
  }

  function bySection(sectionId, source = allQuestions()) {
    if (!sectionId || sectionId === 'all') {
      return source;
    }
    return source.filter((question) => question.sectionId === sectionId);
  }

  function idsToQuestions(ids) {
    const questionMap = new Map(allQuestions().map((question) => [question.id, question]));
    return ids.map((id) => questionMap.get(id)).filter(Boolean);
  }

  app.Search = {
    normalize,
    allQuestions,
    getById,
    getByHash,
    findByNumber,
    filter,
    bySection,
    idsToQuestions
  };
})(window.ExamApp = window.ExamApp || {});
