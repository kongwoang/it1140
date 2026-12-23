// Practice view: one question at a time, checked straight away.
(function (root) {
  "use strict";
  const App = root.IT1140App;
  const Q = root.IT1140Quiz;
  const V = root.IT1140QuestionView;
  const $ = (id) => document.getElementById(id);
  const MAP_PAGE = 60;
  const MODE_HELP = {
    practice: "Chọn đáp án rồi bấm Kiểm tra để xem giải thích ngay.",
    review: "Đáp án và giải thích hiện sẵn. Dùng để đọc nhanh trước khi thi.",
  };
  const STATUS_LABELS = { all: "Tất cả", new: "Chưa làm", wrong: "Cần ôn lại", pinned: "Đã ghim" };

  // The questions being gone through. It is fixed when a filter changes, so answering
  // a "Chưa làm" question does not pull it out from under the learner.
  let list = [];
  let index = 0;
  let mapPage = 0;

  const question = () => list[index];
  const revealed = (item) => App.state.mode === "review" || Boolean(App.state.submitted[item.id]);

  const view = V.create({
    prompt: $("questionText"),
    choices: $("choiceList"),
    feedback: $("feedbackBox"),
    onAnswer(value) {
      const item = question();
      if (value === undefined) delete App.state.answers[item.id];
      else App.state.answers[item.id] = value;
      App.save();
      renderActions();
    },
    onEnter: () => !$("submitBtn").disabled && $("submitBtn").click(),
  });

  /* ---------- Choosing what to practice ---------- */

  function refreshList(preferredId) {
    const { bank, state } = App;
    list = Q.filterQuestions(bank, state);
    const at = (id) => (id ? list.findIndex((item) => item.id === id) : -1);
    index = at(preferredId);
    if (index < 0) index = at(state.positions[state.chapter]);
    if (index < 0) index = list.findIndex((item) => Q.statusOf(state, item) === "new");
    index = Math.max(0, index);
    mapPage = Math.floor(index / MAP_PAGE);
  }

  function setFilter(patch, { keep = false } = {}) {
    const before = App.state.status;
    Object.assign(App.state, patch);
    // Opening the review list is for trying again, so hide the earlier wrong answers.
    if (App.state.status === "wrong" && before !== "wrong") clearWrongAnswers();
    refreshList(keep ? App.state.currentId : "");
    render();
  }

  function clearWrongAnswers() {
    for (const item of Q.scopeQuestions(App.bank, App.state)) if (App.state.mistakes[item.id]) Q.retry(App.state, item);
  }

  function resetFilters() {
    setFilter({ difficulty: "all", status: "all", query: "" }, { keep: true });
  }

  function reviewMistakes(chapter = "all") {
    App.state.status = "all";
    setFilter({ mode: "practice", chapter, difficulty: "all", query: "", status: "wrong" });
  }

  function go(next) {
    if (next < 0 || next >= list.length) return;
    index = next;
    mapPage = Math.floor(index / MAP_PAGE);
    render();
    $("questionText").focus({ preventScroll: true });
    const top = $("quizStage").getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) $("quizStage").scrollIntoView();
  }

  async function finish() {
    const { bank, state } = App;
    const { correct, wrong } = Q.progress(state, list);
    const chapter = bank.chapters.findIndex((item) => item.id === state.chapter);
    const next = chapter >= 0 ? bank.chapters[chapter + 1] : null;
    const chosen = await App.choose({
      title: "Bạn đã tới câu cuối của danh sách",
      body: `Trong ${Q.formatNumber(list.length)} câu này: ${Q.formatNumber(correct)} câu đúng, ${Q.formatNumber(wrong)} câu cần ôn lại, ${Q.formatNumber(list.length - correct - wrong)} câu chưa làm.`,
      actions: [
        { label: "Ở lại", value: "stay" },
        ...(next ? [{ label: `Sang chương ${next.number}`, value: "next", primary: !wrong }] : []),
        ...(wrong ? [{ label: "Làm lại câu sai", value: "wrong", primary: true }] : []),
      ],
    });
    if (chosen === "wrong") reviewMistakes(state.chapter);
    if (chosen === "next") setFilter({ chapter: next.id, status: "all" });
  }

  /* ---------- Drawing ---------- */

  function renderFilters() {
    const { bank, state } = App;
    const { levels, statuses } = Q.filterCounts(bank, state);
    const option = (label, value, count, disabled) => {
      const item = new Option(`${label} (${Q.formatNumber(count)})`, value);
      item.disabled = disabled;
      return item;
    };
    if ($("chapterFilter").options.length !== bank.chapters.length + 1) {
      $("chapterFilter").replaceChildren(
        new Option("Tất cả 12 chương", "all"),
        ...bank.chapters.map((chapter) => new Option(`${chapter.number}. ${chapter.name}`, chapter.id)),
      );
    }
    $("chapterFilter").value = state.chapter;
    $("difficultyFilter").replaceChildren(
      option("Mọi mức", "all", levels.all, false),
      ...[1, 2, 3].map((level) => option(Q.LEVELS[level], String(level), levels[level], !levels[level] && state.difficulty !== String(level))),
    );
    $("difficultyFilter").value = state.difficulty;
    $("statusFilter").replaceChildren(
      ...Q.STATUSES.map((status) => option(STATUS_LABELS[status], status, statuses[status], !statuses[status] && state.status !== status && status !== "all")),
    );
    $("statusFilter").value = state.status;
    if ($("searchInput").value !== state.query) $("searchInput").value = state.query;
    $("shuffleToggle").checked = Boolean(state.shuffleSeed);
    const active = [state.mode === "review", state.difficulty !== "all", state.status !== "all", Boolean(state.query.trim()), Boolean(state.shuffleSeed)].filter(Boolean).length;
    $("filterToggle").textContent = active ? `Tùy chọn (${active})` : "Tùy chọn";
    for (const button of document.querySelectorAll("[data-mode]")) button.setAttribute("aria-pressed", String(button.dataset.mode === state.mode));
    $("modeHelp").textContent = MODE_HELP[state.mode];
  }

  function renderActions() {
    const { state } = App;
    const item = question();
    const done = Boolean(item) && revealed(item);
    const last = index >= list.length - 1;
    $("prevBtn").disabled = index <= 0;
    // Once checked there is one way forward, so the main button takes it.
    $("skipBtn").hidden = done;
    $("skipBtn").disabled = !item || last;
    $("submitBtn").textContent = !done ? "Kiểm tra" : last ? "Xong danh sách" : "Câu tiếp theo";
    $("submitBtn").disabled = !item || (!done && !Q.isAnswered(item, state.answers[item.id]));
    $("quizActions").classList.toggle("is-done", done);
    $("retryBtn").hidden = !item || state.mode !== "practice" || !state.submitted[item.id];
  }

  function renderProgress() {
    const { state } = App;
    const { total, done, correct, wrong, accuracy } = Q.progress(state, list);
    $("progressText").textContent = `${Q.formatNumber(done)}/${Q.formatNumber(total)}`;
    const bar = $("progressBar");
    bar.style.setProperty("--right", `${total ? (correct / total) * 100 : 0}%`);
    bar.style.setProperty("--wrong", `${total ? (wrong / total) * 100 : 0}%`);
    $("correctText").textContent = Q.formatNumber(correct);
    $("wrongText").textContent = Q.formatNumber(wrong);
    $("accuracyText").textContent = done ? `${accuracy}%` : "–";
  }

  function renderMap() {
    const { state } = App;
    const pages = Math.max(1, Math.ceil(list.length / MAP_PAGE));
    mapPage = Math.min(mapPage, pages - 1);
    const start = mapPage * MAP_PAGE;
    const words = { new: "chưa làm", right: "đúng", wrong: "cần ôn lại" };
    $("questionMap").replaceChildren(
      ...list.slice(start, start + MAP_PAGE).map((item, offset) => {
        const place = start + offset;
        const status = Q.statusOf(state, item);
        const button = V.node("button", `map-btn is-${status}`, String(place + 1));
        button.type = "button";
        button.dataset.index = String(place);
        button.classList.toggle("is-pinned", Q.isPinned(state, item));
        button.setAttribute("aria-label", `Câu ${place + 1}, ${words[status]}${Q.isPinned(state, item) ? ", đã ghim" : ""}`);
        if (place === index) button.setAttribute("aria-current", "true");
        return button;
      }),
    );
    $("mapPager").hidden = pages < 2;
    $("mapRange").textContent = `${start + 1}–${Math.min(list.length, start + MAP_PAGE)}`;
    $("mapPrev").disabled = mapPage === 0;
    $("mapNext").disabled = mapPage >= pages - 1;
  }

  function renderEmpty() {
    const { state } = App;
    const filtered = state.query.trim() || state.difficulty !== "all" || state.status !== "all";
    const message =
      state.status === "wrong" && !state.query.trim() && state.difficulty === "all"
        ? "Không có câu nào cần ôn lại ở đây. Câu bạn làm sai sẽ tự vào danh sách này."
        : state.status === "pinned" && !state.query.trim() && state.difficulty === "all"
          ? "Bạn chưa ghim câu nào ở đây. Bấm Ghim ở góc câu hỏi để giữ lại câu cần xem sau."
          : "Không có câu nào khớp bộ lọc.";
    view.clear(message);
    $("tagRow").replaceChildren();
    $("questionCount").textContent = "0 câu";
    $("clearFiltersBtn").hidden = !filtered;
  }

  function render() {
    const { bank, state } = App;
    const item = question();
    renderFilters();
    $("clearFiltersBtn").hidden = true;
    $("bookmarkBtn").hidden = !item;
    if (!item) renderEmpty();
    else {
      state.currentId = item.id;
      state.positions[state.chapter] = item.id;
      const pinned = Q.isPinned(state, item);
      $("questionCount").textContent = `Câu ${Q.formatNumber(index + 1)}/${Q.formatNumber(list.length)}`;
      $("bookmarkBtn").setAttribute("aria-pressed", String(pinned));
      $("bookmarkBtn").textContent = pinned ? "★ Đã ghim" : "☆ Ghim";
      V.tags($("tagRow"), bank, item);
      const open = revealed(item);
      view.show(item, { value: state.answers[item.id], revealed: open, locked: open, neutral: state.mode === "review" && !state.submitted[item.id] });
    }
    renderActions();
    renderProgress();
    renderMap();
    App.save();
    if (App.view === "quiz") {
      App.setAddress(state.chapter === "all" ? "#trac-nghiem" : `#trac-nghiem/${state.chapter}`);
      const chapter = bank.chapters.find((entry) => entry.id === state.chapter);
      App.setTitle(chapter ? `Chương ${chapter.number} · ${chapter.name}` : "Luyện câu hỏi");
    }
  }

  /* ---------- Events ---------- */

  $("chapterFilter").addEventListener("change", (event) => setFilter({ chapter: event.target.value }));
  $("difficultyFilter").addEventListener("change", (event) => setFilter({ difficulty: event.target.value }));
  $("statusFilter").addEventListener("change", (event) => setFilter({ status: event.target.value }));
  $("shuffleToggle").addEventListener("change", (event) =>
    setFilter({ shuffleSeed: event.target.checked ? 1 + Math.floor(Math.random() * 1e9) : 0 }, { keep: !event.target.checked }),
  );
  let searchTimer;
  $("searchInput").addEventListener("input", (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => setFilter({ query: event.target.value }), 150);
  });
  $("filterToggle").addEventListener("click", () => {
    const open = $("toolbar").classList.toggle("is-open");
    $("filterToggle").setAttribute("aria-expanded", String(open));
  });
  $("clearFiltersBtn").addEventListener("click", resetFilters);
  for (const button of document.querySelectorAll("[data-mode]")) {
    button.addEventListener("click", () => {
      App.state.mode = button.dataset.mode;
      render();
    });
  }

  $("prevBtn").addEventListener("click", () => go(index - 1));
  $("skipBtn").addEventListener("click", () => go(index + 1));
  $("submitBtn").addEventListener("click", () => {
    const item = question();
    if (!item) return;
    if (revealed(item)) {
      if (index < list.length - 1) go(index + 1);
      else finish();
      return;
    }
    if (!Q.recordAttempt(App.state, item, App.state.answers[item.id])) return;
    render();
    $("feedbackBox").focus({ preventScroll: true });
    $("feedbackBox").scrollIntoView({ block: "nearest" });
  });
  $("retryBtn").addEventListener("click", () => {
    Q.retry(App.state, question());
    render();
    view.focusAnswer();
  });
  $("bookmarkBtn").addEventListener("click", () => {
    const { id } = question();
    if (App.state.bookmarks[id]) delete App.state.bookmarks[id];
    else App.state.bookmarks[id] = true;
    render();
  });

  $("questionMap").addEventListener("click", (event) => {
    const button = event.target.closest("[data-index]");
    if (button) go(Number(button.dataset.index));
  });
  $("mapPrev").addEventListener("click", () => {
    mapPage -= 1;
    renderMap();
  });
  $("mapNext").addEventListener("click", () => {
    mapPage += 1;
    renderMap();
  });

  $("resetBtn").addEventListener("click", async () => {
    const { bank, state } = App;
    const chapter = bank.chapters.find((item) => item.id === state.chapter);
    const scope = Q.scopeQuestions(bank, state);
    const { done } = Q.progress(state, scope);
    const place = chapter ? `chương ${chapter.number}` : "tất cả 12 chương";
    if (!done) {
      App.toast(`Chưa có câu nào đã làm trong ${place}.`);
      return;
    }
    const agreed = await App.confirm({
      title: `Xóa tiến độ ${place}?`,
      body: `Đáp án của ${Q.formatNumber(done)} câu đã làm sẽ bị xóa. Câu đã ghim${chapter ? ", tiến độ các chương khác" : ""} và lịch sử thi thử vẫn còn.`,
      confirm: "Xóa tiến độ",
      danger: true,
    });
    if (!agreed) return;
    const backup = JSON.stringify([App.state.answers, App.state.submitted, App.state.mistakes, App.state.positions]);
    Q.clearProgress(App.state, scope);
    delete App.state.positions[App.state.chapter];
    refreshList();
    render();
    App.toast(`Đã xóa tiến độ ${place}.`, {
      label: "Hoàn tác",
      run() {
        [App.state.answers, App.state.submitted, App.state.mistakes, App.state.positions] = JSON.parse(backup);
        refreshList(App.state.currentId);
        render();
      },
    });
  });

  // 1–9 or A–D choose, Enter checks and moves on, arrows move between questions.
  document.addEventListener("keydown", (event) => {
    if (App.view !== "quiz" || !App.state || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || $("appDialog").open) return;
    const { target } = event;
    if (target.matches("textarea, select, input:not([type=radio]):not([type=checkbox])")) return;
    const choice = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : /^[a-h]$/i.test(event.key) ? Q.LETTERS.indexOf(event.key.toUpperCase()) : -1;
    if (choice >= 0) view.pick(choice);
    else if (event.key === "Enter" && !target.closest("button, a, summary")) {
      event.preventDefault();
      if (!$("submitBtn").disabled) $("submitBtn").click();
    } else if (event.key === "ArrowRight" && !target.matches("input, pre")) go(index + 1);
    else if (event.key === "ArrowLeft" && !target.matches("input, pre")) go(index - 1);
  });

  let opened = false;
  App.register("quiz", {
    show(param) {
      if (param === "cau-sai") reviewMistakes();
      else if (App.bank.byChapter.has(param) && (param !== App.state.chapter || App.state.status === "wrong")) {
        setFilter({ chapter: param, difficulty: "all", status: "all", query: "" });
      } else {
        if (!opened) refreshList(App.state.currentId);
        render();
      }
      opened = true;
    },
    sync() {
      if (!opened) return;
      render();
    },
  });
})(globalThis);
