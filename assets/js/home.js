// Home view: what to do next and how far each chapter has come. The page already
// lists the chapters, so it reads correctly before the questions arrive.
(function (root) {
  "use strict";
  const App = root.IT1140App;
  const Q = root.IT1140Quiz;
  const $ = (id) => document.getElementById(id);

  function resume(bank, state) {
    const question = bank.byId.get(state.currentId);
    const started = Object.keys(state.submitted).length > 0;
    $("resume").hidden = !question || !started;
    $("firstSteps").hidden = started;
    if (!question) return;
    const chapter = bank.chapters.find((item) => item.id === bank.chapterOf(question));
    const place = bank.byChapter.get(chapter.id).indexOf(question) + 1;
    $("resumeText").textContent = `Chương ${chapter.number} · ${chapter.name}, câu ${place}`;
  }

  function chapters(bank, state) {
    for (const row of document.querySelectorAll("#chapterList [data-chapter]")) {
      const questions = bank.byChapter.get(row.dataset.chapter) || [];
      const { total, done, correct, wrong, accuracy } = Q.progress(state, questions);
      row.querySelector(".chapter-count").textContent = done
        ? `${done}/${total} câu · đúng ${accuracy}%`
        : `${total} câu`;
      const bar = row.querySelector(".meter");
      bar.style.setProperty("--right", `${total ? (correct / total) * 100 : 0}%`);
      bar.style.setProperty("--wrong", `${total ? (wrong / total) * 100 : 0}%`);
      row.classList.toggle("is-done", done === total && total > 0);
    }
  }

  function show() {
    const { bank, state } = App;
    const all = Q.progress(state, bank.questions);
    resume(bank, state);
    chapters(bank, state);

    $("practiceNote").textContent = all.done
      ? `Đã làm ${Q.formatNumber(all.done)}/${Q.formatNumber(all.total)} câu`
      : `${Q.formatNumber(all.total)} câu, 12 chương`;
    $("mistakesNote").textContent = all.wrong ? `${Q.formatNumber(all.wrong)} câu đang chờ` : "Chưa có câu nào";
    $("mistakesLink").classList.toggle("is-empty", !all.wrong);

    const exam = state.exam;
    const last = state.examHistory.at(-1);
    $("examNote").textContent =
      exam && !exam.submittedAt ? "Bạn đang làm dở một đề" : last ? `Lần gần nhất: ${Q.formatNumber(last.score)} điểm` : "Chưa thi lần nào";

    const python = $("pythonNote");
    App.pythonProgress()
      .catch(() => 0)
      .then((passed) => (python.textContent = passed ? `Đã đạt ${passed}/${python.dataset.total} bài` : `${python.dataset.total} bài`));
  }

  App.register("home", { show, sync: () => App.view === "home" && show() });
})(globalThis);
