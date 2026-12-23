// Mock exam view: choose a paper, sit it against the clock, then read the result.
(function (root) {
  "use strict";
  const App = root.IT1140App;
  const Q = root.IT1140Quiz;
  const V = root.IT1140QuestionView;
  const $ = (id) => document.getElementById(id);
  const node = V.node;
  const LOW_TIME = 5 * 60000;

  const exam = () => App.state.exam;
  const running = () => Boolean(exam() && !exam().submittedAt);
  const current = () => App.bank.byId.get(exam().ids[exam().index]);
  const scopeLabel = (id) => {
    const chapter = App.bank.chapters.find((item) => item.id === id);
    return chapter ? `Chương ${chapter.number} · ${chapter.name}` : "Tất cả 12 chương";
  };

  const view = V.create({
    prompt: $("examQuestion"),
    choices: $("examChoices"),
    feedback: $("examFeedback"),
    onAnswer(value) {
      const { answers } = exam();
      if (value === undefined) delete answers[current().id];
      else answers[current().id] = value;
      App.save();
      renderMap();
    },
    onEnter: () => go(exam().index + 1),
  });

  /* ---------- Before ---------- */

  function renderSetup() {
    const select = $("examChapter");
    if (!select.options.length) {
      select.append(new Option("Tất cả 12 chương", "all"), ...App.bank.chapters.map((item) => new Option(`${item.number}. ${item.name}`, item.id)));
    }
    const rows = [...App.state.examHistory].reverse();
    $("examHistory").hidden = !rows.length;
    $("examHistoryRows").replaceChildren(
      ...rows.map((row) => {
        const line = node("tr");
        const cells = [
          new Date(row.at).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
          scopeLabel(row.chapter),
          `${row.correct}/${row.total}`,
          Q.clock(row.usedMs),
          Q.formatNumber(row.score),
        ];
        line.append(...cells.map((text) => node("td", "", text)));
        return line;
      }),
    );
  }

  function start(event) {
    event.preventDefault();
    const form = new FormData($("examForm"));
    App.state.exam = Q.createExam(App.bank, {
      chapter: form.get("chapter"),
      count: Number(form.get("count")),
      minutes: Number(form.get("minutes")),
    });
    App.save();
    render();
    window.scrollTo(0, 0);
    $("examQuestion").focus({ preventScroll: true });
  }

  /* ---------- During ---------- */

  function renderMap() {
    const { ids, answers, flags, index } = exam();
    const answered = ids.filter((id) => Q.isAnswered(App.bank.byId.get(id), answers[id])).length;
    $("examAnswered").textContent = `Đã trả lời ${answered}/${ids.length}`;
    $("examMap").replaceChildren(
      ...ids.map((id, place) => {
        const done = Q.isAnswered(App.bank.byId.get(id), answers[id]);
        const button = node("button", `map-btn${done ? " is-answered" : ""}${flags[id] ? " is-pinned" : ""}`, String(place + 1));
        button.type = "button";
        button.dataset.index = String(place);
        button.setAttribute("aria-label", `Câu ${place + 1}, ${done ? "đã trả lời" : "chưa trả lời"}${flags[id] ? ", đánh dấu xem lại" : ""}`);
        if (place === index) button.setAttribute("aria-current", "true");
        return button;
      }),
    );
  }

  function renderRunning() {
    const { ids, answers, flags, index } = exam();
    const question = current();
    $("examCount").textContent = `Câu ${index + 1}/${ids.length}`;
    V.tags($("examTags"), App.bank, question);
    view.show(question, { value: answers[question.id] });
    $("examFlag").setAttribute("aria-pressed", String(Boolean(flags[question.id])));
    $("examFlag").textContent = flags[question.id] ? "⚑ Đã đánh dấu" : "⚐ Xem lại sau";
    $("examPrev").disabled = index === 0;
    $("examNext").disabled = index === ids.length - 1;
    renderMap();
    renderClock();
  }

  function renderClock() {
    const active = Boolean(App.state) && running();
    const timed = active && exam().deadlineAt !== null;
    const left = timed ? Q.remaining(exam()) : 0;
    const text = timed ? Q.clock(left) : active ? Q.clock(Date.now() - exam().startedAt) : "";
    $("examClock").textContent = text;
    $("examClock").setAttribute("aria-label", timed ? `Còn ${text}` : `Đã làm ${text}`);
    $("examClock").classList.toggle("is-low", timed && left <= LOW_TIME);
    // Keep the clock in sight while the learner is on another view.
    $("examTabClock").hidden = !active || App.view === "exam";
    $("examTabClock").textContent = text;
    if (timed && left === 0) {
      submit();
      App.toast("Hết giờ, bài đã được nộp.");
    }
  }

  function go(next) {
    if (!running() || next < 0 || next >= exam().ids.length) return;
    exam().index = next;
    App.save();
    renderRunning();
    $("examQuestion").focus({ preventScroll: true });
    if ($("examStage").getBoundingClientRect().top < 0) $("examStage").scrollIntoView();
  }

  function submit() {
    if (!Q.submitExam(App.state, App.bank)) return;
    App.save();
    if (App.view === "exam") {
      render();
      window.scrollTo(0, 0);
    } else renderClock();
  }

  async function askSubmit() {
    const sitting = exam();
    const { blank } = Q.gradeExam(sitting, App.bank);
    const flagged = sitting.ids.filter((id) => sitting.flags[id]).length;
    const notes = [blank ? `Còn ${blank} câu chưa trả lời.` : "Bạn đã trả lời hết các câu."];
    if (flagged) notes.push(`${flagged} câu đang được đánh dấu xem lại.`);
    const agreed = await App.confirm({ title: "Nộp bài?", body: `${notes.join(" ")} Nộp rồi thì không sửa được nữa.`, confirm: "Nộp bài" });
    if (agreed && exam() === sitting) submit();
  }

  async function askQuit() {
    const agreed = await App.confirm({
      title: "Bỏ đề này?",
      body: "Bài làm của đề này sẽ bị xóa và không tính vào tiến độ.",
      confirm: "Bỏ đề",
      danger: true,
    });
    if (!agreed || !running()) return;
    App.state.exam = null;
    App.save();
    render();
  }

  /* ---------- After ---------- */

  function renderResult() {
    const paper = exam();
    const result = Q.gradeExam(paper, App.bank);
    $("resultScore").textContent = Q.formatNumber(result.score);
    $("resultSummary").textContent = `${result.correct} câu đúng, ${result.wrong} câu sai, ${result.blank} câu bỏ trống. Làm trong ${Q.clock(paper.submittedAt - paper.startedAt)}.`;
    $("resultMistakes").hidden = !result.wrong;
    $("resultChapters").replaceChildren(
      ...result.byChapter.map(({ chapter, correct, total }) => {
        const row = node("li");
        const link = node("a", "", scopeLabel(chapter));
        link.href = `#trac-nghiem/${chapter}`;
        const meter = node("span", "meter");
        meter.style.setProperty("--right", `${(correct / total) * 100}%`);
        meter.style.setProperty("--wrong", `${((total - correct) / total) * 100}%`);
        row.append(link, meter, node("span", "result-count", `${correct}/${total}`));
        return row;
      }),
    );
    renderReview(result);
  }

  function renderReview(result) {
    const missed = new Set([...result.wrongIds, ...result.blankIds]);
    const onlyMissed = $("reviewMissed").checked;
    const { ids, answers } = exam();
    const shown = ids.map((id, place) => ({ id, place })).filter(({ id }) => !onlyMissed || missed.has(id));
    $("reviewEmpty").hidden = shown.length > 0;
    $("reviewList").replaceChildren(
      ...shown.map(({ id, place }) => {
        const question = App.bank.byId.get(id);
        const answered = Q.isAnswered(question, answers[id]);
        const outcome = missed.has(id) ? (answered ? "Sai" : "Bỏ trống") : "Đúng";
        const item = node("details", `review-item ${missed.has(id) ? "is-wrong" : "is-right"}`);
        const summary = node("summary");
        const [firstLine] = root.IT1140Text.plain(question.prompt).split("\n");
        summary.append(node("span", "review-outcome", `Câu ${place + 1} · ${outcome}`), node("span", "review-prompt", firstLine));
        item.append(summary);
        // Forty questions are a lot of page. Build each one when it is opened.
        item.addEventListener(
          "toggle",
          () => {
            const [prompt, choices, feedback] = ["question-text", "choice-list", "feedback"].map((name) => node("div", name));
            item.append(prompt, choices, feedback);
            V.create({ prompt, choices, feedback, onAnswer() {} }).show(question, { value: answers[id], revealed: true, locked: true });
          },
          { once: true },
        );
        return item;
      }),
    );
  }

  /* ---------- Events ---------- */

  function render() {
    const stage = running() ? "running" : exam() ? "result" : "setup";
    $("examView").dataset.stage = stage;
    if (stage === "running") renderRunning();
    else if (stage === "result") renderResult();
    else renderSetup();
    renderClock();
  }

  $("examForm").addEventListener("submit", start);
  $("examPrev").addEventListener("click", () => go(exam().index - 1));
  $("examNext").addEventListener("click", () => go(exam().index + 1));
  $("examFlag").addEventListener("click", () => {
    const { id } = current();
    if (exam().flags[id]) delete exam().flags[id];
    else exam().flags[id] = true;
    App.save();
    renderRunning();
  });
  $("examMap").addEventListener("click", (event) => {
    const button = event.target.closest("[data-index]");
    if (button) go(Number(button.dataset.index));
  });
  $("examSubmit").addEventListener("click", askSubmit);
  $("examQuit").addEventListener("click", askQuit);
  $("examAgain").addEventListener("click", () => {
    App.state.exam = null;
    App.save();
    render();
    window.scrollTo(0, 0);
  });
  for (const id of ["reviewMissed", "reviewAll"]) $(id).addEventListener("change", () => renderReview(Q.gradeExam(exam(), App.bank)));

  document.addEventListener("keydown", (event) => {
    if (App.view !== "exam" || !App.state || !running() || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || $("appDialog").open) return;
    const { target } = event;
    if (target.matches("textarea, select, input:not([type=radio]):not([type=checkbox])")) return;
    const choice = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : /^[a-h]$/i.test(event.key) ? Q.LETTERS.indexOf(event.key.toUpperCase()) : -1;
    if (choice >= 0) view.pick(choice);
    else if (event.key === "Enter" && !target.closest("button, a, summary")) go(exam().index + 1);
    else if (event.key === "ArrowRight" && !target.matches("input, pre")) go(exam().index + 1);
    else if (event.key === "ArrowLeft" && !target.matches("input, pre")) go(exam().index - 1);
  });

  App.ready.then(() => {
    renderClock();
    setInterval(() => running() && renderClock(), 500);
    document.addEventListener("visibilitychange", () => running() && renderClock());
  });
  App.register("exam", { show: render, sync: () => App.view === "exam" && render() });
  root.IT1140App.start();
})(globalThis);
