// Quiz logic shared by the home, practice and exam views. Nothing here touches the
// page, so scripts/test-quiz.mjs runs this exact file.
(function (root) {
  "use strict";

  const STORAGE_KEY = "it1140-quiz-state:v2";
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const LEVELS = { 1: "Dễ", 2: "Vừa", 3: "Khó" };
  const MODES = ["practice", "review"];
  const STATUSES = ["all", "new", "wrong", "pinned"];
  const HISTORY_LIMIT = 20;

  const isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const record = (value) => (isRecord(value) ? { ...value } : {});

  function fold(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  }

  /* ---------- Question bank ---------- */

  function createBank(subject) {
    const chapterOfTopic = new Map(subject.topics.map((topic) => [topic.id, topic.chapter]));
    const byId = new Map();
    const byChapter = new Map(subject.chapters.map((chapter) => [chapter.id, []]));
    for (const question of subject.questions) {
      byId.set(question.id, question);
      byChapter.get(chapterOfTopic.get(question.topic))?.push(question);
    }
    // Folding 2,000 questions takes tens of milliseconds, so do it once per question.
    const haystacks = new Map();
    return {
      questions: subject.questions,
      topics: subject.topics,
      byId,
      byChapter,
      chapters: subject.chapters.map((chapter, index) => {
        const [prefix, ...name] = chapter.label.split(" · ");
        return { id: chapter.id, number: index + 1, label: chapter.label, name: name.join(" · ") || prefix };
      }),
      chapterOf: (question) => chapterOfTopic.get(question.topic) || "",
      haystack(question) {
        if (!haystacks.has(question.id)) {
          const parts = [question.prompt, question.choices.join(" "), question.explanation].map(root.IT1140Text.plain);
          haystacks.set(question.id, fold([...parts, ...(question.tags || [])].join(" ")));
        }
        return haystacks.get(question.id);
      },
    };
  }

  /* ---------- Answers ---------- */

  function correctAnswers(question) {
    return Array.isArray(question.answer) ? question.answer : [question.answer];
  }

  function selectedAnswers(value) {
    if (value === undefined || value === null) return [];
    return Array.isArray(value) ? value : [value];
  }

  function parseNumericAnswer(value) {
    if (typeof value !== "string" && typeof value !== "number") return null;
    const text = String(value).trim().replace(",", ".").replace(/^−/, "-");
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }

  function isAnswered(question, value) {
    if (question.responseType === "number") return parseNumericAnswer(value) !== null;
    return selectedAnswers(value).length > 0;
  }

  function isCorrect(question, value) {
    if (question.responseType === "number") return parseNumericAnswer(value) === question.answer;
    const selected = [...selectedAnswers(value)].sort((a, b) => a - b);
    const correct = [...correctAnswers(question)].sort((a, b) => a - b);
    return selected.length === correct.length && selected.every((item, index) => item === correct[index]);
  }

  function answerLabel(question) {
    if (question.responseType === "number") return String(question.answer).replace(".", ",").replace(/^-/, "−");
    return correctAnswers(question).map((index) => LETTERS[index]).join(", ");
  }

  /* ---------- Saved progress ---------- */

  function defaultState() {
    return {
      mode: "practice",
      chapter: "all",
      difficulty: "all",
      status: "all",
      query: "",
      currentId: "",
      shuffleSeed: 0,
      positions: {},
      answers: {},
      submitted: {},
      mistakes: {},
      bookmarks: {},
      exam: null,
      examHistory: [],
    };
  }

  // Accepts anything found in storage, including saves from older versions of the
  // site and damaged ones, and always returns a usable state.
  function normalizeState(raw, bank) {
    const state = defaultState();
    if (!isRecord(raw)) return state;

    state.mode = MODES.includes(raw.mode) ? raw.mode : "practice";
    state.query = typeof raw.query === "string" ? raw.query.slice(0, 150) : "";
    state.difficulty = ["1", "2", "3"].includes(String(raw.difficulty)) ? String(raw.difficulty) : "all";
    state.status = STATUSES.includes(raw.status) ? raw.status : raw.bookmarkOnly === true ? "pinned" : "all";
    for (const key of ["answers", "submitted", "bookmarks", "positions"]) state[key] = record(raw[key]);

    // Before chapters were a filter, the site saved a topic instead.
    const chapter = "chapter" in raw ? raw.chapter : bank.topics.find((topic) => topic.id === raw.topic)?.chapter;
    state.chapter = bank.byChapter.has(chapter) ? chapter : "all";

    // The old exam mode kept its answers with the practice ones and only marked the
    // chapter as revealed. Count what was answered there as attempted.
    for (const [key, revealed] of Object.entries(record(raw.examRevealed))) {
      const scope = key.split(":")[1];
      if (!revealed || !scope) continue;
      for (const question of scope === "all" ? bank.questions : bank.byChapter.get(scope) || []) {
        if (isAnswered(question, state.answers[question.id])) state.submitted[question.id] = true;
      }
    }

    if (isRecord(raw.mistakes)) state.mistakes = record(raw.mistakes);
    else {
      for (const id of Object.keys(state.submitted)) {
        const question = bank.byId.get(id);
        if (question && state.submitted[id] && !isCorrect(question, state.answers[id])) state.mistakes[id] = true;
      }
    }

    const oldOrder = isRecord(raw.orders) ? Object.values(raw.orders).find((order) => Array.isArray(order) && order.length) : null;
    state.shuffleSeed = Number.isInteger(raw.shuffleSeed) && raw.shuffleSeed > 0 ? raw.shuffleSeed : oldOrder ? 1 : 0;

    if (typeof raw.currentId === "string" && bank.byId.has(raw.currentId)) state.currentId = raw.currentId;
    else if (Number.isInteger(raw.currentIndex) && raw.currentIndex > 0 && !oldOrder) {
      state.currentId = filterQuestions(bank, state)[raw.currentIndex]?.id || "";
    }

    state.exam = normalizeExam(raw.exam, bank);
    state.examHistory = (Array.isArray(raw.examHistory) ? raw.examHistory : []).filter(validResult).slice(-HISTORY_LIMIT);
    return state;
  }

  const isPinned = (state, question) => Boolean(state.bookmarks[question.id]);

  // "wrong" lasts until the learner answers the question correctly.
  function statusOf(state, question) {
    if (state.mistakes[question.id]) return "wrong";
    return state.submitted[question.id] ? "right" : "new";
  }

  function recordAttempt(state, question, value) {
    if (!isAnswered(question, value)) return false;
    state.answers[question.id] = value;
    state.submitted[question.id] = true;
    if (isCorrect(question, value)) delete state.mistakes[question.id];
    else state.mistakes[question.id] = true;
    return true;
  }

  // Clears the current answer. A question that was wrong stays in the review list.
  function retry(state, question) {
    delete state.answers[question.id];
    delete state.submitted[question.id];
  }

  function clearProgress(state, questions) {
    for (const question of questions) {
      retry(state, question);
      delete state.mistakes[question.id];
    }
  }

  function progress(state, questions) {
    let correct = 0;
    let wrong = 0;
    for (const question of questions) {
      const status = statusOf(state, question);
      if (status === "right") correct += 1;
      else if (status === "wrong") wrong += 1;
    }
    const done = correct + wrong;
    return { total: questions.length, done, correct, wrong, accuracy: done ? Math.round((correct / done) * 100) : 0 };
  }

  /* ---------- Filters and order ---------- */

  function shuffleRank(seed, id) {
    let hash = 2166136261 ^ seed;
    for (let index = 0; index < id.length; index += 1) hash = Math.imul(hash ^ id.charCodeAt(index), 16777619);
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
    return (hash ^ (hash >>> 16)) >>> 0;
  }

  function scopeQuestions(bank, state) {
    return state.chapter === "all" ? bank.questions : bank.byChapter.get(state.chapter) || [];
  }

  function matchesStatus(state, question, status) {
    if (status === "all") return true;
    if (status === "pinned") return isPinned(state, question);
    return statusOf(state, question) === status;
  }

  function filterQuestions(bank, state) {
    const words = fold(state.query).split(/\s+/).filter(Boolean);
    const found = scopeQuestions(bank, state).filter(
      (question) =>
        (state.difficulty === "all" || question.difficulty === Number(state.difficulty)) &&
        matchesStatus(state, question, state.status) &&
        words.every((word) => bank.haystack(question).includes(word)),
    );
    if (!state.shuffleSeed) return found;
    return found
      .map((question) => [shuffleRank(state.shuffleSeed, question.id), question])
      .sort((a, b) => a[0] - b[0])
      .map((entry) => entry[1]);
  }

  // How many questions each filter option would leave, so no choice is a dead end.
  function filterCounts(bank, state) {
    const scope = scopeQuestions(bank, state);
    const levels = { all: 0, 1: 0, 2: 0, 3: 0 };
    const statuses = { all: 0, new: 0, wrong: 0, pinned: 0 };
    for (const question of scope) {
      if (matchesStatus(state, question, state.status)) {
        levels.all += 1;
        levels[question.difficulty] += 1;
      }
      if (state.difficulty === "all" || question.difficulty === Number(state.difficulty)) {
        for (const status of STATUSES) if (matchesStatus(state, question, status)) statuses[status] += 1;
      }
    }
    return { levels, statuses };
  }

  /* ---------- Mock exam ---------- */

  // Shares a total between groups in proportion to their sizes (largest remainder).
  function allocate(sizes, count) {
    const total = sizes.reduce((sum, size) => sum + size, 0);
    const target = Math.min(count, total);
    if (!target) return sizes.map(() => 0);
    const exact = sizes.map((size) => (target * size) / total);
    const picked = exact.map(Math.floor);
    let left = target - picked.reduce((sum, size) => sum + size, 0);
    const order = sizes.map((_, index) => index).sort((a, b) => exact[b] - picked[b] - (exact[a] - picked[a]) || a - b);
    for (const index of order) {
      if (!left) break;
      picked[index] += 1;
      left -= 1;
    }
    return picked;
  }

  function shuffled(items, random) {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const target = Math.floor(random() * (index + 1));
      [copy[index], copy[target]] = [copy[target], copy[index]];
    }
    return copy;
  }

  function createExam(bank, { chapter = "all", count = 40, minutes = 0 }, now = Date.now(), random = Math.random) {
    const groups = chapter === "all" ? [...bank.byChapter.values()] : [bank.byChapter.get(chapter) || []];
    const sizes = allocate(groups.map((group) => group.length), count);
    const questions = groups.flatMap((group, index) => shuffled(group, random).slice(0, sizes[index]));
    return {
      chapter,
      minutes,
      startedAt: now,
      deadlineAt: minutes ? now + minutes * 60000 : null,
      submittedAt: null,
      ids: shuffled(questions, random).map((question) => question.id),
      answers: {},
      flags: {},
      index: 0,
    };
  }

  const validTime = (value) => Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000;

  function normalizeExam(raw, bank) {
    if (!isRecord(raw) || !Array.isArray(raw.ids) || !validTime(raw.startedAt)) return null;
    const ids = [...new Set(raw.ids)].filter((id) => bank.byId.has(id));
    if (!ids.length) return null;
    const minutes = Number.isInteger(raw.minutes) && raw.minutes > 0 ? raw.minutes : 0;
    return {
      chapter: bank.byChapter.has(raw.chapter) ? raw.chapter : "all",
      minutes,
      startedAt: raw.startedAt,
      deadlineAt: minutes ? raw.startedAt + minutes * 60000 : null,
      submittedAt: validTime(raw.submittedAt) ? raw.submittedAt : null,
      ids,
      answers: record(raw.answers),
      flags: record(raw.flags),
      index: Number.isInteger(raw.index) ? Math.min(ids.length - 1, Math.max(0, raw.index)) : 0,
    };
  }

  function remaining(exam, now = Date.now()) {
    return exam.deadlineAt === null ? Infinity : Math.max(0, exam.deadlineAt - now);
  }

  function gradeExam(exam, bank) {
    const chapters = new Map();
    const result = { total: exam.ids.length, correct: 0, wrong: 0, blank: 0, wrongIds: [], blankIds: [] };
    for (const id of exam.ids) {
      const question = bank.byId.get(id);
      const outcome = !isAnswered(question, exam.answers[id]) ? "blank" : isCorrect(question, exam.answers[id]) ? "correct" : "wrong";
      result[outcome] += 1;
      if (outcome === "wrong") result.wrongIds.push(id);
      if (outcome === "blank") result.blankIds.push(id);
      const chapter = bank.chapterOf(question);
      if (!chapters.has(chapter)) chapters.set(chapter, { chapter, total: 0, correct: 0 });
      chapters.get(chapter).total += 1;
      if (outcome === "correct") chapters.get(chapter).correct += 1;
    }
    result.score = Math.round((result.correct / result.total) * 1000) / 100;
    result.byChapter = [...chapters.values()].sort((a, b) => a.correct / a.total - b.correct / b.total || b.total - a.total);
    return result;
  }

  // Locks the exam, adds it to the history and counts its answers as attempts.
  function submitExam(state, bank, now = Date.now()) {
    const exam = state.exam;
    if (!exam || exam.submittedAt) return null;
    exam.submittedAt = exam.deadlineAt === null ? now : Math.min(now, exam.deadlineAt);
    const result = gradeExam(exam, bank);
    for (const id of exam.ids) recordAttempt(state, bank.byId.get(id), exam.answers[id]);
    state.examHistory = [
      ...state.examHistory,
      {
        at: exam.submittedAt,
        chapter: exam.chapter,
        minutes: exam.minutes,
        total: result.total,
        correct: result.correct,
        score: result.score,
        usedMs: Math.max(0, exam.submittedAt - exam.startedAt),
      },
    ].slice(-HISTORY_LIMIT);
    return result;
  }

  function validResult(row) {
    return (
      isRecord(row) &&
      validTime(row.at) &&
      Number.isInteger(row.total) &&
      row.total > 0 &&
      Number.isInteger(row.correct) &&
      row.correct >= 0 &&
      row.correct <= row.total &&
      Number.isFinite(row.score) &&
      Number.isFinite(row.usedMs) &&
      typeof row.chapter === "string"
    );
  }

  /* ---------- Formatting ---------- */

  function clock(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    const pad = (value) => String(value).padStart(2, "0");
    const hours = Math.floor(seconds / 3600);
    const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
    return hours ? `${hours}:${rest}` : rest;
  }

  const formatNumber = (value) => Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

  root.IT1140Quiz = {
    STORAGE_KEY, LETTERS, LEVELS, STATUSES,
    fold, createBank,
    correctAnswers, selectedAnswers, parseNumericAnswer, isAnswered, isCorrect, answerLabel,
    defaultState, normalizeState, isPinned, statusOf, recordAttempt, retry, clearProgress, progress,
    filterQuestions, filterCounts, scopeQuestions,
    allocate, createExam, remaining, gradeExam, submitExam,
    clock, formatNumber,
  };
})(globalThis);
