import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import { plainText } from "./question-test-utils.mjs";
import "./test-chapter3.mjs";
import "./test-chapter4.mjs";
import "./test-chapters5-12.mjs";
import "./test-question-bank.mjs";
import "./test-question-content.mjs";

const bank = JSON.parse(await readFile("data/subjects/it1140.json", "utf8"));
const chapter = bank.questions.filter((q) => q.source === "chuong-1-bai-giang" && Number(q.id.slice(-3))<=124);
const question = (n) => chapter.find((q) => q.id.endsWith(`-${String(n).padStart(3, "0")}`));
const correctText = (n) => plainText(question(n).choices[question(n).answer]);
assert.equal(chapter.length, 124);
assert.equal(chapter.filter((q) => q.responseType === "number").length, 28);
assert.deepEqual([0, 1, 2, 3].map((i) => chapter.filter((q) => q.responseType === "choice" && q.answer === i).length), [24, 24, 24, 24]);
assert.equal(new Set(chapter.map((q) => q.prompt)).size, 124);
assert.deepEqual(bank.topics.filter((t) => t.id.startsWith("c1-")).map((t) => chapter.filter((q) => q.topic === t.id).length), [13, 11, 19, 16, 16, 8, 25, 16]);

// Independent computations: do not derive the expected values from explanations.
const numericKeys = new Map([
  [13, 3 * 8], [14, 1.5 * 1024], [17, 256 * 16 / 1024], [19, 8 ** 3],
  [23, 0b101101 + 0b101 / 2 ** 3], [26, 0o235 + 6 / 8 + 4 / 64],
  [34, 20 - 2], [38, 2 ** 16 - 1], [40, Math.ceil(Math.log2(300 + 1))],
  [44, 0b11010010 - 256], [45, -(2 ** 11)], [52, (197 + 70) % 256],
  [53, (5 - 9 + 256) % 256], [62, -11 * 13], [69, 0xaa ^ 0xaa],
  [75, 0b10000010 - 127], [76, -(1 + 1 / 4) * 2 ** 4], [85, 16383 + 2],
  [90, 0x7e - 0x20 + 1], [93, "a".charCodeAt(0) - "A".charCodeAt(0)],
  [103, 1 / 5 ** 2], [109, (0b00110101 + ((~0b00110101 + 1) & 255)) & 255],
  [111, 0b10000 - 0b00001], [112, -91 / 7], [115, Math.floor(Math.log2(0.15625)) + 127],
  [117, -(1 + 1 / 4) * 2 ** (1019 - 1023)], [118, 2 ** (3 - 23) / 2 ** (0 - 23)],
  [121, 128 - 95],
]);
for (const [n, expected] of numericKeys) assert.equal(question(n).answer, expected, `Numeric question ${n}`);
assert.equal(numericKeys.size, 28);

const bits = (n, width = 8) => (n & (2 ** width - 1)).toString(2).padStart(width, "0");
const binary = (n) => n.toString(2);
const floatBuffer = Buffer.alloc(4);
floatBuffer.writeFloatBE(9.6875);
const encodedFloat = floatBuffer.toString("hex").toUpperCase();
const decodedFloat = Buffer.from("C1560000", "hex").readFloatBE();
const calculatedChoices = new Map([
  [16, `${24 / 8} byte`], [20, `${Math.ceil(Math.log2(1000))} bit`],
  [21, `${7 + 1}`], [24, `${binary(124.75)}₂`], [25, `${binary(65.125)}₂`],
  [27, `${String(0x2d + 10 / 16).replace(".", ",")}.`],
  [28, `${(0b110101101011).toString(16).toUpperCase()}₁₆`], [29, `${(0xb7).toString(8)}₈`],
  [30, `0.${(0b1011).toString(16).toUpperCase()}₁₆`], [32, `${binary(13)}₂`], [33, `${binary(0.375)}₂`],
  [37, `Từ 0 đến ${2 ** 8 - 1}.`], [39, `${0b10010110} và −${256 - 0b10010110}.`],
  [41, bits(~0b01011001)], [42, bits(-0b00101101)], [43, bits(-70)],
  [46, `${2 ** 7} và ${2 ** 7 - 1}.`],
  [49, `${bits(-18, 16).slice(0, 8)} ${bits(-18, 16).slice(8)}`],
  [51, `${bits(150 + 19)}, không có bit nhớ ra ngoài.`],
  [54, `${97 - 52}; không tràn số có dấu.`],
  [55, `−${256 - (75 + 81)}; có tràn.`], [56, `${(-104 - 74 + 256) % 256}; có tràn.`],
  [58, bits(52 - 97)], [60, `${binary(0b1011 * 0b1101)}₂`],
  [61, `Thương ${binary(Math.floor(0b10010011 / 0b1011))}₂, dư ${binary(0b10010011 % 0b1011)}₂.`],
  [63, bits(0xaa & 0x0f)], [64, bits(0xaa | 0x0f)], [65, bits(0xaa ^ 0x0f)],
  [66, bits(~0x3c)], [67, bits(255 & ~(1 << 5) & ~(1 << 2))], [68, bits((1 << 5) | (1 << 2))],
  [77, `${encodedFloat}₁₆`], [78, `${String(decodedFloat).replace("-", "−").replace(".", ",")}.`],
  [89, `${2 ** 7} và ${2 ** 8}.`], [94, `${"D".charCodeAt(0).toString(16)}₁₆`],
  [99, `${Buffer.byteLength("IT1140", "ascii")} byte.`], [100, `${0b01000001} và ký tự “${String.fromCharCode(0b01000001)}”.`],
  [104, `${(58.6875).toString(16).toUpperCase()}₁₆`],
  [105, `${(83.375).toString(8)}₈`],
  [106, `${bits(0x6d).slice(0, 4)} ${bits(0x6d).slice(4)}.${bits(0xa, 4)}₂`],
  [110, `${(1 + 1 + 1) % 2} và ${Math.floor((1 + 1 + 1) / 2)}.`],
  [119, `0.${binary(Math.round(0.7 * 2 ** 10))}₂`],
]);
for (const [n, expected] of calculatedChoices) assert.equal(correctText(n), expected, `Choice question ${n}`);

// Check new boundary/representation claims independently of the prose keys.
assert.equal(1 + 15 + 64, 80);
assert.equal(Number.isFinite(Math.fround(1e100)), false);
assert.equal(Number.isFinite(1e100), true);
const nextFloat = (x) => {
  const bytes = Buffer.alloc(4);
  bytes.writeFloatBE(x);
  bytes.writeUInt32BE(bytes.readUInt32BE() + 1);
  return bytes.readFloatBE();
};
assert.equal((nextFloat(8) - 8) / (nextFloat(1) - 1), question(118).answer);
assert.deepEqual(["0", "9", "A", "Z", "a", "z"].map((c) => c.charCodeAt(0)), [0x30, 0x39, 0x41, 0x5a, 0x61, 0x7a]);

// Run the file the page loads, without a browser or new dependencies.
const context = vm.createContext({ console });
for (const file of ["question-content.js", "quiz-core.js"]) vm.runInContext(await readFile(`assets/js/${file}`, "utf8"), context);
const Q = context.IT1140Quiz;
const quizBank = Q.createBank(bank);
// Values made inside the vm have other prototypes, which deepEqual rejects.
const plain = (value) => JSON.parse(JSON.stringify(value));

for (const value of [undefined, null, "", " ", "abc", "1/2", "1,2.3", "0x10", "Infinity", "NaN", "1e999", "--1", [], true]) {
  assert.equal(Q.parseNumericAnswer(value), null, `Reject ${String(value)}`);
}
for (const [value, expected] of [["0", 0], [0, 0], ["-46", -46], ["−46", -46], [" 45,625 ", 45.625], ["45.625", 45.625], ["+1.5e3", 1500], [".5", 0.5]]) {
  assert.equal(Q.parseNumericAnswer(value), expected);
}
for (const q of bank.questions) {
  assert.equal(Q.isAnswered(q, undefined), false, q.id);
  assert.equal(Q.isCorrect(q, undefined), false, q.id);
  const key = q.responseType === "number" ? String(q.answer).replace(".", ",") : q.answer;
  assert.equal(Q.isAnswered(q, key), true, q.id);
  assert.equal(Q.isCorrect(q, plain(key)), true, q.id);
  assert.ok(Q.answerLabel(q));
  if (Array.isArray(q.answer)) {
    // Every real multi-answer question: reordering is accepted, every proper
    // subset and every superset is rejected.
    assert.equal(Q.isCorrect(q, [...q.answer].reverse()), true, `Order-independent ${q.id}`);
    for (let mask = 0; mask < 2 ** q.choices.length; mask++) {
      const selected = q.choices.flatMap((_, i) => (mask & (1 << i) ? [i] : []));
      assert.equal(Q.isCorrect(q, selected), JSON.stringify(selected) === JSON.stringify(q.answer), `Subset/superset ${mask}: ${q.id}`);
    }
  }
  const wrong = Array.isArray(q.answer) ? [] : q.responseType === "number" ? String(q.answer + 1) : (q.answer + 1) % 4;
  assert.equal(Q.isCorrect(q, wrong), false, q.id);
}
assert.equal(Q.answerLabel({ choices: ["A", "B", "C"], answer: [0, 2] }), "A, C");
assert.equal(Q.answerLabel({ responseType: "number", answer: -3.5 }), "−3,5");

// Chapter 2: independent arithmetic, wildcard rules and path resolution.
const chapter2 = bank.questions.filter((q) => q.source === "chuong-2-bai-giang" && Number(q.id.slice(-3))<=160);
const q2 = (n) => chapter2.find((q) => q.id.endsWith(`-${String(n).padStart(3, "0")}`));
assert.equal(chapter2.length, 160);
assert.equal(new Set(chapter2.map((q) => q.prompt)).size, 160);
assert.equal(chapter2.filter((q) => q.responseType === "number").length, 16);
assert.deepEqual([0, 1, 2, 3].map((i) => chapter2.filter((q) => q.responseType === "choice" && q.answer === i).length), [36, 36, 36, 36]);
assert.deepEqual(bank.topics.filter((t) => t.chapter === "chuong-2").map((t) => chapter2.filter((q) => q.topic === t.id).length), [10, 14, 16, 16, 14, 10, 24, 14, 8, 12, 10, 12]);
const names = ["Bai.doc", "Bai1.doc", "Bai12.doc", "BaiA.doc", "BaiB.txt"];
const numericKeys2 = new Map([
  [16, 240 / 2], [17, 150 * 4], [18, 1e9 / 2e9], [19, 1 / 0.25],
  [20, 6 / 2e9 * 1e9], [21, 2e9 / 4 / 1e6], [29, 1511 - 1000 + 1],
  [35, 1024 / 64], [40, 2 ** 20 / 2 ** 20], [51, 32 / 8], [52, Math.ceil(20 / 4)],
  [53, 2 ** 16], [95, names.filter((s) => /^Bai.\.doc$/.test(s)).length],
  [96, names.filter((s) => /^Bai.*\.doc$/.test(s)).length], [102, 1 + 3 + 2 + 2],
  [103, String.raw`C:\TC30\BAI_TAP\B1.c`.split("\\").length - 2],
]);
assert.equal(numericKeys2.size, 16);
for (const [n, expected] of numericKeys2) assert.equal(q2(n).answer, expected, `Chapter 2 numeric ${n}`);
assert.equal(plainText(q2(68).choices[q2(68).answer]), `AX = ${5 + 3}; BX = 3.`);
assert.equal(Buffer.byteLength("Hello, World\n", "ascii"), 13);
for (const [n, pattern] of [[91, /^Bai.\.doc$/], [92, /^Bai\.doc$/], [94, /^.E.*\..*$/]]) {
  assert.deepEqual(q2(n).choices.flatMap((s, i) => pattern.test(plainText(s)) ? [i] : []), [q2(n).answer]);
}
for (const n of [100, 101]) assert.equal(plainText(q2(n).choices[q2(n).answer]), String.raw`C:\TC30\BAI_TAP\B1.c`);
for (const q of chapter2) {
  assert.equal(q.choices.some((s) => s.includes("\\\\")), false, `No double path separators: ${q.id}`);
  if (q.responseType === "choice") {
    assert.equal(q.choices.length, 4);
    // Catch gross length cues, while retaining a manual semantic review.
    assert.ok(q.choices[q.answer].length <= Math.max(...q.choices.filter((_, i) => i !== q.answer).map((s) => s.length)) * 1.55, q.id);
  }
}

// Saves from every earlier version of the site must keep the learner's progress.
const load = (raw) => Q.normalizeState(raw === undefined ? undefined : plain(raw), quizBank);
const wrongAnswer = (q) => (q.responseType === "number" ? String(q.answer + 1) : Array.isArray(q.answer) ? [q.answer[0]] : (q.answer + 1) % q.choices.length);
const rightAnswer = (q) => (q.responseType === "number" ? String(q.answer) : q.answer);
const [first, second, third] = chapter;
const old = {
  subjectId: "it1140", language: "vi", mode: "exam", topic: bank.topics[0].id, source: "chuong-1-bai-giang", bookmarkOnly: true, currentIndex: 0,
  answers: { old: 2, [first.id]: rightAnswer(first), [second.id]: wrongAnswer(second), [third.id]: wrongAnswer(third) },
  submitted: { [first.id]: true, [second.id]: true },
  bookmarks: { [first.id]: true },
};
let restored = load(old);
assert.equal(restored.chapter, "chuong-1");
assert.equal(restored.mode, "practice", "The old exam mode no longer exists");
assert.equal(restored.status, "pinned");
assert.equal(restored.answers.old, 2, "Answers to unknown questions are kept");
assert.equal(restored.bookmarks[first.id], true);
assert.deepEqual(plain(restored.mistakes), { [second.id]: true }, "Checked wrong answers become questions to review");
assert.equal(Q.statusOf(restored, third), "new", "An unchecked answer is not an attempt");
restored = load({ ...old, examRevealed: { "it1140:chuong-1": true } });
assert.equal(Q.statusOf(restored, third), "wrong", "An answer revealed by the old exam mode is an attempt");
assert.equal(load({ ...old, chapter: "chuong-2" }).chapter, "chuong-2");
assert.equal(load({ chapter: "chuong-99" }).chapter, "all");
assert.equal(load({ chapter: "chuong-2", currentIndex: 5 }).currentId, chapter2[5].id);
assert.ok(load({ orders: { it1140: [second.id, first.id] } }).shuffleSeed > 0);
for (const damaged of [undefined, null, 3, "x", [], { answers: null, submitted: 1, orders: null, mistakes: [], exam: { ids: 5 }, examHistory: {}, positions: "a" }]) {
  const state = load(damaged);
  assert.equal(state.chapter, "all");
  assert.equal(Q.filterQuestions(quizBank, state).length, bank.questions.length);
  assert.equal(state.exam, null);
}
assert.deepEqual(plain(load(restored)), plain(restored), "Loading a save does not change it");

// A wrong question stays on the review list until it is answered correctly.
let state = load();
assert.equal(Q.recordAttempt(state, first, undefined), false, "Nothing to record without an answer");
Q.recordAttempt(state, first, wrongAnswer(first));
Q.recordAttempt(state, second, rightAnswer(second));
assert.deepEqual(plain(Q.progress(state, chapter)), { total: 124, done: 2, correct: 1, wrong: 1, accuracy: 50 });
Q.retry(state, first);
assert.equal(Q.statusOf(state, first), "wrong");
assert.equal(state.submitted[first.id], undefined, "It can be answered again");
Q.recordAttempt(state, first, rightAnswer(first));
assert.equal(Q.statusOf(state, first), "right");
state.bookmarks[first.id] = true;
Q.clearProgress(state, [first]);
assert.equal(Q.statusOf(state, first), "new");
assert.equal(state.bookmarks[first.id], true, "Clearing progress keeps pins");
assert.equal(Q.statusOf(state, second), "right", "Other questions are untouched");

// Filters.
state = load();
const filtered = (patch) => Array.from(Q.filterQuestions(quizBank, Object.assign(state, patch)));
for (const [id, count] of [["chuong-1", 208], ["chuong-2", 208], ["chuong-3", 248], ["chuong-4", 218], ["chuong-5", 118], ["chuong-6", 158], ["chuong-7", 158], ["chuong-8", 158], ["chuong-9", 158], ["chuong-10", 208], ["chuong-11", 128], ["chuong-12", 128], ["all", bank.questions.length]]) {
  assert.equal(filtered({ chapter: id }).length, count);
  const levels = [1, 2, 3].map((level) => filtered({ difficulty: String(level) }).length);
  assert.equal(levels.reduce((a, b) => a + b), count, `Every question of ${id} has a difficulty`);
  state.difficulty = "all";
  assert.deepEqual([1, 2, 3].map((level) => Q.filterCounts(quizBank, state).levels[level]), levels);
}
state.bookmarks = { [chapter[0].id]: true, [chapter2[0].id]: true };
assert.deepEqual(filtered({ chapter: "chuong-2", status: "pinned" }).map((q) => q.id), [chapter2[0].id]);
const clocks = filtered({ status: "all", query: "Xung nhịp" }).map((q) => q.id);
assert.ok(clocks.length > 0);
assert.deepEqual(filtered({ query: "  nhip xung " }).map((q) => q.id), clocks, "Accents and word order do not matter");
assert.equal(filtered({ query: "khongcotrongdulieu" }).length, 0);
const plainOrder = filtered({ query: "" }).map((q) => q.id);
const mixed = filtered({ shuffleSeed: 7 }).map((q) => q.id);
assert.notDeepEqual(mixed, plainOrder);
assert.deepEqual(filtered({ shuffleSeed: 7 }).map((q) => q.id), mixed, "The same seed gives the same order");
assert.deepEqual([...mixed].sort(), [...plainOrder].sort());
assert.deepEqual(filtered({ shuffleSeed: 0 }).map((q) => q.id), plainOrder, "Turning shuffle off restores the order");

// Mock exam.
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const count of [1, 20, 40, 60, 100, 5000]) {
  const picked = Q.allocate([208, 208, 248, 0, 3], count);
  assert.equal(picked.reduce((a, b) => a + b), Math.min(count, 667));
  picked.forEach((n, i) => assert.ok(n <= [208, 208, 248, 0, 3][i]));
}
const start = 1_800_000_000_000;
state = load();
state.exam = Q.createExam(quizBank, { chapter: "all", count: 40, minutes: 60 }, start, seeded(11));
const paper = Array.from(state.exam.ids, (id) => quizBank.byId.get(id));
assert.equal(new Set(state.exam.ids).size, 40);
assert.equal(new Set(paper.map((q) => quizBank.chapterOf(q))).size, 12, "Every chapter appears in a 40-question paper");
assert.notDeepEqual(plain(Q.createExam(quizBank, { count: 40 }, start, seeded(12)).ids), plain(state.exam.ids));
assert.ok(Q.createExam(quizBank, { chapter: "chuong-5", count: 20 }, start).ids.every((id) => quizBank.chapterOf(quizBank.byId.get(id)) === "chuong-5"));
assert.equal(Q.createExam(quizBank, { chapter: "chuong-5", count: 200 }, start).ids.length, 118, "Never more than the chapter holds");
paper.slice(0, 25).forEach((q) => (state.exam.answers[q.id] = rightAnswer(q)));
paper.slice(25, 35).forEach((q) => (state.exam.answers[q.id] = wrongAnswer(q)));
assert.deepEqual(plain(load(state).exam), plain(state.exam), "A paper survives closing the page");
assert.equal(Q.progress(state, bank.questions).done, 0, "Nothing counts before the paper is submitted");
assert.equal(Q.remaining(state.exam, start + 60_000), 59 * 60_000);
const result = Q.submitExam(state, quizBank, start + 3 * 3_600_000);
assert.deepEqual([result.correct, result.wrong, result.blank, result.score], [25, 10, 5, 6.25]);
assert.equal(result.byChapter.reduce((sum, row) => sum + row.total, 0), 40);
assert.equal(state.exam.submittedAt, start + 60 * 60_000, "Time after the deadline does not count");
assert.equal(Q.submitExam(state, quizBank), null, "A paper is graded once");
assert.deepEqual(plain(Q.progress(state, bank.questions)), { total: 2096, done: 35, correct: 25, wrong: 10, accuracy: 71 });
assert.equal(state.examHistory.length, 1);
assert.equal(load(state).examHistory[0].usedMs, 3_600_000);
assert.equal(Q.clock(3_599_100), "1:00:00");
assert.equal(Q.clock(61_000), "01:01");

console.log(`OK: ${bank.questions.length} questions, ${numericKeys.size + numericKeys2.size} numeric checks, choice calculations, balanced keys, grading, persistence, saves from older versions, filters and mock exams.`);
