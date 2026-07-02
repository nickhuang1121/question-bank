(() => {
  'use strict';

  const bankMap = window.ExamBanks || {};
  const bankList = window.ExamBankList || [];
  const config = window.ExamPageConfig || {};

  function sourceEntries() {
    if (Array.isArray(config.sources) && config.sources.length) {
      return config.sources;
    }
    return bankList.map((bank) => ({ bankId: bank.meta.bankId }));
  }

  function bankFromEntry(entry) {
    const bankId = entry.bankId || entry.id;
    return bankMap[bankId];
  }

  function padSection(value) {
    return String(value).padStart(2, '0');
  }

  function cloneQuestion(question) {
    return {
      ...question,
      answer: [...question.answer],
      answerLabels: [...question.answerLabels],
      options: question.options.map((option) => ({ ...option })),
    };
  }

  function sectionMapper(entry) {
    const start = Number(entry.sectionStart);
    if (!Number.isFinite(start) || start <= 0) {
      return (sectionId) => sectionId;
    }

    const sectionMap = new Map();
    let nextSection = start;
    return (sectionId) => {
      if (!sectionMap.has(sectionId)) {
        sectionMap.set(sectionId, padSection(nextSection));
        nextSection += 1;
      }
      return sectionMap.get(sectionId);
    };
  }

  function buildSearchText(question) {
    return [
      question.globalNumber,
      question.stableId,
      question.pdfNumber,
      question.sectionId,
      question.sectionTitle,
      question.sourceBankId,
      question.sourceStableId,
      question.raw,
      question.options.map((option) => option.text).join(' '),
    ].join(' ').toLowerCase();
  }

  function buildSections(questions) {
    const sections = [];
    questions.forEach((question) => {
      const last = sections[sections.length - 1];
      if (!last || last.id !== question.sectionId) {
        sections.push({
          id: question.sectionId,
          title: question.sectionTitle,
          total: 0,
          startGlobal: question.globalNumber,
          endGlobal: question.globalNumber,
        });
      }
      sections[sections.length - 1].total += 1;
      sections[sections.length - 1].endGlobal = question.globalNumber;
    });
    return sections;
  }

  function unique(values) {
    return [...new Set(values.filter(Boolean))];
  }

  function compose() {
    const entries = sourceEntries();
    const missing = entries.filter((entry) => !bankFromEntry(entry)).map((entry) => entry.bankId || entry.id);
    if (missing.length) {
      throw new Error(`Missing exam data: ${missing.join(', ')}`);
    }

    const questions = [];
    const sourcePaths = [];
    const sourceBanks = [];

    entries.forEach((entry) => {
      const bank = bankFromEntry(entry);
      const mapSection = sectionMapper(entry);

      sourceBanks.push({
        bankId: bank.meta.bankId,
        title: bank.meta.title,
        total: bank.meta.total,
      });
      sourcePaths.push(...(bank.meta.source || []));

      bank.questions.forEach((originalQuestion) => {
        const question = cloneQuestion(originalQuestion);
        const globalNumber = questions.length + 1;
        const sectionId = mapSection(originalQuestion.sectionId);

        question.id = `q-${String(globalNumber).padStart(3, '0')}`;
        question.globalNumber = globalNumber;
        question.sourceBankId = bank.meta.bankId;
        question.sourceQuestionId = originalQuestion.id;
        question.sourceStableId = originalQuestion.stableId;
        question.sourceGlobalNumber = originalQuestion.globalNumber;
        question.sectionId = sectionId;
        question.stableId = `${sectionId}-${String(question.localNumber).padStart(3, '0')}`;
        question.searchText = buildSearchText(question);
        questions.push(question);
      });
    });

    const firstBank = entries.length ? bankFromEntry(entries[0]) : null;
    window.ExamData = {
      meta: {
        bankId: config.bankId || firstBank?.meta.bankId || 'exam',
        title: config.title || firstBank?.meta.title || '題庫',
        source: unique(sourcePaths),
        sourceBanks,
        total: questions.length,
        sections: buildSections(questions),
        generatedAt: new Date().toISOString(),
      },
      questions,
    };
  }

  compose();
})();
