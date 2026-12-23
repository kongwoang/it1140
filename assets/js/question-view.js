// Draws one question. The practice and exam views share it; neither reads the page
// to find out what was chosen, they get the value through onAnswer.
(function (root) {
  "use strict";
  const Q = root.IT1140Quiz;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function create({ prompt, choices, feedback, onAnswer, onEnter }) {
    let question = null;
    let value;
    let locked = false;
    let rows = [];
    let numeric = null;
    let hint = null;

    function pick(index) {
      if (!question || locked || !rows[index]) return;
      if (Array.isArray(question.answer)) {
        const selected = Q.selectedAnswers(value);
        const next = selected.includes(index) ? selected.filter((item) => item !== index) : [...selected, index].sort((a, b) => a - b);
        value = next.length ? next : undefined;
      } else value = index;
      paint(false);
      onAnswer(value);
    }

    function buildNumber() {
      const label = node("label", "numeric-answer");
      numeric = node("input");
      numeric.type = "text";
      numeric.inputMode = "text"; // The decimal keyboard on iPhone has no minus sign.
      numeric.autocomplete = "off";
      numeric.spellcheck = false;
      numeric.enterKeyHint = "done";
      numeric.maxLength = 40;
      hint = node("small", "numeric-hint");
      hint.id = "numericHint";
      numeric.setAttribute("aria-describedby", hint.id);
      numeric.addEventListener("input", () => {
        value = numeric.value.trim() ? numeric.value : undefined;
        paintNumber(false);
        onAnswer(value);
      });
      numeric.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.isComposing) return;
        event.preventDefault();
        onEnter?.();
      });
      label.append(node("span", "", "Điền đáp án là một số"), numeric, hint);
      choices.append(label);
    }

    function buildChoices() {
      const multiple = Array.isArray(question.answer);
      rows = question.choices.map((choice, index) => {
        const label = node("label", "choice");
        const input = node("input", "choice-control");
        input.type = multiple ? "checkbox" : "radio";
        input.name = `answer-${question.id}`;
        input.addEventListener("change", () => pick(index));
        const letter = node("span", "choice-letter", Q.LETTERS[index]);
        const text = node("div", "choice-text");
        root.IT1140Text.render(text, choice, { code: question.kind === "code" });
        const note = node("span", "choice-note");
        label.append(input, letter, text, note);
        choices.append(label);
        return { label, input, note };
      });
    }

    function paintNumber(revealed) {
      const invalid = Boolean(String(value ?? "").trim()) && !Q.isAnswered(question, value);
      numeric.classList.toggle("is-correct", revealed && Q.isCorrect(question, value));
      numeric.classList.toggle("is-wrong", revealed && !Q.isCorrect(question, value));
      numeric.setAttribute("aria-invalid", String(invalid));
      hint.textContent = invalid ? "Chỉ nhập một số, ví dụ 12 hoặc −3,5." : "Số thập phân dùng dấu phẩy hoặc dấu chấm đều được.";
    }

    function paint(revealed) {
      if (numeric) {
        numeric.disabled = locked;
        paintNumber(revealed);
        return;
      }
      const selected = Q.selectedAnswers(value);
      const correct = Q.correctAnswers(question);
      rows.forEach(({ label, input, note }, index) => {
        const chosen = selected.includes(index);
        const right = correct.includes(index);
        input.checked = chosen;
        input.disabled = locked;
        label.classList.toggle("is-selected", chosen);
        label.classList.toggle("is-locked", locked);
        label.classList.toggle("is-correct", revealed && right);
        label.classList.toggle("is-wrong", revealed && chosen && !right);
        // Words as well as color, for color-blind learners and screen readers.
        note.textContent = !revealed ? "" : right ? (chosen ? "Bạn chọn đúng" : "Đáp án đúng") : chosen ? "Bạn chọn" : "";
      });
    }

    function paintFeedback(revealed, neutral) {
      feedback.replaceChildren();
      feedback.hidden = !revealed;
      if (!revealed) return;
      const correct = Q.isCorrect(question, value);
      const answered = Q.isAnswered(question, value);
      feedback.className = `feedback ${neutral ? "neutral" : correct ? "good" : "bad"}`;
      const answer = Q.answerLabel(question);
      const title = neutral || !answered ? `Đáp án: ${answer}` : correct ? "Đúng rồi" : `Chưa đúng. Đáp án: ${answer}`;
      const detail = node("div");
      root.IT1140Text.render(detail, question.explanation || "");
      feedback.append(node("strong", "", !neutral && !answered ? `Bạn bỏ trống câu này. ${title}` : title), detail);
    }

    return {
      // neutral: the answer is shown for reading, not as the result of an attempt.
      show(next, options = {}) {
        const changed = question !== next;
        question = next;
        value = options.value;
        locked = Boolean(options.locked);
        if (changed) {
          root.IT1140Text.render(prompt, question.prompt, { heading: true });
          choices.replaceChildren();
          rows = [];
          numeric = null;
          if (question.responseType === "number") buildNumber();
          else buildChoices();
          choices.setAttribute("role", rows.length && !Array.isArray(question.answer) ? "radiogroup" : "group");
        }
        if (numeric && numeric.value !== String(value ?? "")) numeric.value = value ?? "";
        paint(Boolean(options.revealed));
        paintFeedback(Boolean(options.revealed), Boolean(options.neutral));
      },
      clear(message) {
        question = null;
        rows = [];
        numeric = null;
        root.IT1140Text.render(prompt, message, { heading: true });
        choices.replaceChildren();
        feedback.hidden = true;
      },
      pick,
      focusAnswer() {
        (numeric || rows.find((row) => row.input.checked)?.input || rows[0]?.input)?.focus({ preventScroll: true });
      },
    };
  }

  function tags(element, bank, question) {
    const chapter = bank.chapters.find((item) => item.id === bank.chapterOf(question));
    const items = [
      [`Chương ${chapter?.number ?? "?"}`, ""],
      [Q.LEVELS[question.difficulty] || Q.LEVELS[2], `level-${question.difficulty}`],
    ];
    if (Array.isArray(question.answer)) items.push(["Chọn nhiều đáp án", "note"]);
    if (question.responseType === "number") items.push(["Điền số", "note"]);
    element.replaceChildren(...items.map(([text, kind]) => node("span", `tag ${kind}`.trim(), text)));
  }

  root.IT1140QuestionView = { create, tags, node };
})(globalThis);
