((app) => {
  'use strict';

  const bankId = window.ExamData?.meta?.bankId || 'default';
  const safeBankId = String(bankId).replace(/[^\w-]/g, '-');
  const KEY = `readExam:${safeBankId}:v1`;

  const defaults = {
    reading: {
      questionId: null,
      globalNumber: 0,
      sectionId: null,
      sectionTitle: '',
      localNumber: 0,
      percent: 0,
      updatedAt: null
    },
    readIds: [],
    favorites: [],
    wrong: [],
    answered: {},
    examQuestionIds: [],
    examQuestionResetAt: null,
    examRecords: [],
    darkMode: true,
    fontScale: 'normal',
    readingProgressVersion: 2
  };

  const cloneDefaults = () => JSON.parse(JSON.stringify(defaults));

  const unique = (items) => [...new Set(items)].filter(Boolean);

  function mergeState(raw) {
    const state = cloneDefaults();
    if (!raw || typeof raw !== 'object') {
      return state;
    }
    const merged = {
      ...state,
      ...raw,
      reading: { ...state.reading, ...(raw.reading || {}) },
      readIds: unique(raw.readIds || []),
      favorites: unique(raw.favorites || []),
      wrong: unique(raw.wrong || []),
      answered: raw.answered && typeof raw.answered === 'object' ? raw.answered : {},
      examQuestionIds: unique(raw.examQuestionIds || []),
      examQuestionResetAt: typeof raw.examQuestionResetAt === 'string' ? raw.examQuestionResetAt : null,
      examRecords: Array.isArray(raw.examRecords) ? raw.examRecords.slice(0, 30) : [],
      darkMode: typeof raw.darkMode === 'boolean' ? raw.darkMode : state.darkMode,
      fontScale: ['normal', 'large', 'xlarge'].includes(raw.fontScale) ? raw.fontScale : 'normal',
      readingProgressVersion: 2
    };

    if (raw.readingProgressVersion !== 2) {
      merged.readIds = [];
    }

    return merged;
  }

  function read() {
    try {
      return mergeState(JSON.parse(localStorage.getItem(KEY)));
    } catch (error) {
      return cloneDefaults();
    }
  }

  function write(state) {
    localStorage.setItem(KEY, JSON.stringify(mergeState(state)));
  }

  function update(mutator) {
    const state = read();
    mutator(state);
    write(state);
    return mergeState(state);
  }

  function inList(listName, id) {
    return read()[listName].includes(id);
  }

  function toggleListItem(listName, id) {
    return update((state) => {
      const list = new Set(state[listName]);
      if (list.has(id)) {
        list.delete(id);
      } else {
        list.add(id);
      }
      state[listName] = [...list];
    });
  }

  function removeListItem(listName, id) {
    return update((state) => {
      state[listName] = state[listName].filter((item) => item !== id);
    });
  }

  function clearList(listName) {
    return update((state) => {
      state[listName] = [];
    });
  }

  function setReading(question, percent) {
    return update((state) => {
      state.reading = {
        questionId: question.id,
        globalNumber: question.globalNumber,
        sectionId: question.sectionId,
        sectionTitle: question.sectionTitle,
        localNumber: question.localNumber,
        percent,
        updatedAt: new Date().toISOString()
      };
    });
  }

  function markRead(questionId) {
    return update((state) => {
      state.readIds = unique([...state.readIds, questionId]);
    });
  }

  function recordAnswer(question, isCorrect, selected, source) {
    return update((state) => {
      const existing = state.answered[question.id] || {
        correct: 0,
        wrong: 0,
        attempts: 0
      };
      existing.attempts += 1;
      existing.lastAnswer = selected;
      existing.lastSource = source;
      existing.lastAt = new Date().toISOString();
      if (isCorrect) {
        existing.correct += 1;
      } else {
        existing.wrong += 1;
        state.wrong = unique([...state.wrong, question.id]);
      }
      state.answered[question.id] = existing;
    });
  }

  function addExamRecord(record) {
    return update((state) => {
      state.examRecords = [record, ...state.examRecords].slice(0, 30);
    });
  }

  function recordExamQuestions(questionIds) {
    return update((state) => {
      state.examQuestionIds = unique([...(state.examQuestionIds || []), ...questionIds]);
    });
  }

  function isAfterReset(value, resetAt) {
    if (!resetAt) {
      return true;
    }
    const time = Date.parse(value || '');
    return Number.isFinite(time) && time > resetAt;
  }

  function getExamQuestionIds(state = read()) {
    const resetAt = state.examQuestionResetAt ? Date.parse(state.examQuestionResetAt) : null;
    const fromRecords = state.examRecords
      .filter((record) => isAfterReset(record.createdAt, resetAt))
      .flatMap((record) => (
        Array.isArray(record.questionIds) ? record.questionIds : []
      ));
    const fromAnswered = Object.entries(state.answered)
      .filter(([, item]) => item?.lastSource === 'exam' && isAfterReset(item.lastAt, resetAt))
      .map(([id]) => id);
    return unique([...(state.examQuestionIds || []), ...fromRecords, ...fromAnswered]);
  }

  function clearExamQuestionIds() {
    return update((state) => {
      state.examQuestionIds = [];
      state.examQuestionResetAt = new Date().toISOString();
    });
  }

  function resetStats() {
    return update((state) => {
      const fresh = cloneDefaults();
      state.reading = fresh.reading;
      state.readIds = [];
      state.wrong = [];
      state.answered = {};
      state.examQuestionIds = [];
      state.examQuestionResetAt = fresh.examQuestionResetAt;
      state.examRecords = [];
    });
  }

  function stats(total) {
    const state = read();
    const answeredItems = Object.values(state.answered);
    const correct = answeredItems.reduce((sum, item) => sum + (item.correct || 0), 0);
    const wrong = answeredItems.reduce((sum, item) => sum + (item.wrong || 0), 0);
    const attempts = correct + wrong;
    const completed = state.readIds.length;
    const examQuestionCount = getExamQuestionIds(state).length;
    return {
      total,
      completed,
      completedRate: total ? Math.round((completed / total) * 100) : 0,
      correct,
      wrong,
      attempts,
      correctRate: attempts ? Math.round((correct / attempts) * 100) : 0,
      favorites: state.favorites.length,
      wrongCount: state.wrong.length,
      reading: state.reading,
      examQuestionCount,
      examQuestionRate: total ? Math.round((examQuestionCount / total) * 100) : 0,
      examRecords: state.examRecords
    };
  }

  app.Storage = {
    read,
    write,
    update,
    stats,
    setReading,
    markRead,
    recordAnswer,
    addExamRecord,
    recordExamQuestions,
    examQuestionIds: () => getExamQuestionIds(),
    clearExamQuestionIds,
    resetStats,
    isFavorite: (id) => inList('favorites', id),
    toggleFavorite: (id) => toggleListItem('favorites', id),
    wrongHas: (id) => inList('wrong', id),
    removeWrong: (id) => removeListItem('wrong', id),
    clearWrong: () => clearList('wrong'),
    setDarkMode: (enabled) => update((state) => {
      state.darkMode = Boolean(enabled);
    }),
    setFontScale: (fontScale) => update((state) => {
      state.fontScale = ['normal', 'large', 'xlarge'].includes(fontScale) ? fontScale : 'normal';
    }),
    key: KEY
  };
})(window.ExamApp = window.ExamApp || {});
