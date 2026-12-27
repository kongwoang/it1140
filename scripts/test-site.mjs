// Opens the built site in Chrome and does what a learner does. Run after
// build-static-site.mjs. Needs Chrome and: npm install --no-save playwright-core@1.63.0
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { chromium } from "playwright-core";

const root = resolve(import.meta.dirname, "../_site");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".pdf": "application/pdf" };
const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname.replace(/\/$/, "/index.html");
  try {
    const body = await readFile(resolve(root, `.${path}`));
    response.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream", "cache-control": "no-store" }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const home = `http://127.0.0.1:${server.address().port}/`;

const bank = JSON.parse(await readFile(resolve(root, "data/subjects/it1140.json"), "utf8"));
const exercises = JSON.parse(await readFile(resolve(root, "data/python-exercises.json"), "utf8")).exercises;
const byId = new Map(bank.questions.map((question) => [question.id, question]));

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort()); // No analytics or CDN in tests.
context.setDefaultTimeout(8000);
const page = await context.newPage();
const failures = [];
page.on("pageerror", (error) => failures.push(error.message));

const state = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), "it1140-quiz-state:v2");
const current = async () => byId.get((await state()).currentId);
const text = (selector) => page.locator(selector).innerText();
async function shows(selector, expected) {
  await page
    .waitForFunction(([target, value]) => document.querySelector(target)?.innerText.includes(value), [selector, expected])
    .catch(async () => assert.fail(`${selector} should show "${expected}", not "${await text(selector)}"`));
}
const right = (question) => [question.answer].flat();
async function press(question, choices) {
  if (question.responseType === "number") await page.fill("#choiceList input", String(question.answer).replace(".", ","));
  else for (const choice of choices) await page.keyboard.press(String(choice + 1));
}

try {
  /* From the home page into a chapter. */
  await page.goto(home);
  assert.equal(await page.locator(".chapter-row").count(), 12);
  await page.click('[data-chapter="chuong-9"]');
  await page.waitForSelector("#choiceList > *");
  await shows("#questionCount", "Câu 1/158");

  /* Keyboard only: answer wrongly, read the explanation, move on. */
  let question = await current();
  assert.equal(question.responseType, "choice");
  await press(question, [[0, 1, 2, 3].find((choice) => !right(question).includes(choice))]);
  await page.keyboard.press("Enter");
  await shows("#feedbackBox", "Chưa đúng");
  await page.keyboard.press("Enter");
  await shows("#questionCount", "Câu 2/158");
  question = await current();
  await press(question, right(question));
  if (question.responseType === "number") await page.keyboard.press("Enter");
  else await page.click("#submitBtn");
  await shows("#feedbackBox", "Đúng rồi");

  /* Progress survives a reload and shows on the home page. */
  await page.reload();
  await page.waitForSelector("#choiceList > *");
  await shows("#progressText", "2/158");
  await page.click(".brand");
  await shows('[data-chapter="chuong-9"]', "2/158");
  await shows("#mistakesNote", "1 câu");
  assert.ok(await page.locator("#resume").isVisible());

  /* The wrong question can be tried again, then leaves the list. */
  await page.click("#mistakesLink");
  await shows("#questionCount", "Câu 1/1");
  assert.ok(await page.locator("#feedbackBox").isHidden(), "The earlier answer is not shown");
  question = await current();
  await press(question, right(question));
  await page.click("#submitBtn");
  assert.deepEqual((await state()).mistakes, {});

  /* A mock exam hides answers until it is submitted, then gives a score. */
  await page.goto(`${home}#thi-thu`);
  await page.check('#examForm [name=count][value="20"]');
  await page.click("#examForm button[type=submit]");
  await page.waitForSelector("#examChoices > *");
  const paper = (await state()).exam.ids.map((id) => byId.get(id));
  assert.equal(paper.length, 20);
  for (const item of paper.slice(0, 15)) {
    if (item.responseType === "number") await page.fill("#examChoices input", String(item.answer).replace(".", ","));
    else for (const choice of right(item)) await page.locator("#examChoices .choice").nth(choice).click();
    assert.equal(await page.locator("#examView .is-correct:visible").count(), 0);
    await page.click("#examNext");
  }
  await page.reload();
  await page.waitForSelector("#examChoices > *");
  await shows("#examAnswered", "15/20");
  await page.click("#examSubmit");
  await page.click("#dialogActions .primary");
  await shows("#resultScore", "7,5");
  assert.equal(await page.locator(".review-item").count(), 5);

  /* Everything but running Python works with no network. */
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.goto(`${home}#trac-nghiem/chuong-3`);
  await page.reload();
  await page.waitForSelector("#choiceList > *");
  await shows("#questionCount", "Câu 1/248");
  await page.click('[data-tab="python"]');
  await page.waitForFunction((count) => document.querySelectorAll(".exercise-item").length === count, exercises.length);
  assert.deepEqual(await page.locator("#exerciseTask h3").allInnerTexts(), ["Yêu cầu", "Dữ liệu vào", "Kết quả", "Ví dụ"]);
  await page.click("#exerciseToggle");
  await page.fill("#exerciseSearch", "chan le");
  await page.locator(".exercise-item").first().click();
  assert.equal(await page.locator("#exerciseList").isVisible(), false, "Choosing an exercise closes the list on a phone");
  await shows("#exerciseTitle", "Kiểm tra chẵn lẻ");
  await page.click("#nextExerciseBtn");
  await shows("#exerciseTitle", "1.2.2");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "No sideways scrolling on a phone");

  /* Slides: every chapter opens and downloads its own file. */
  await context.setOffline(false);
  await page.click('[data-tab="slides"]');
  await page.waitForSelector(".slide-open");
  assert.equal(await page.locator(".slide-open:visible").count(), 12);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "The slide list fits a phone");
  const slide = await page.evaluate(async () => {
    const response = await fetch(document.querySelector(".slide-open").href);
    return [response.status, response.headers.get("content-type")];
  });
  assert.deepEqual(slide, [200, "application/pdf"]);

  /* A save can hold exercises that were later removed: keep the save, count only what is listed. */
  await page.goto("about:blank");
  await page.goto(home);
  await page.evaluate((id) => localStorage.setItem("it1140-python-lab:v4", JSON.stringify({ code: { "py-removed": "x = 1" }, completed: { [id]: true, "py-removed": true }, currentId: "py-removed" })), exercises[2].id);
  await page.reload();
  await shows("#pythonNote", `Đã đạt 1/${exercises.length} bài`);
  await page.click('[data-tab="python"]');
  await shows("#exerciseProgress", `1/${exercises.length} đã đạt`);
  await shows("#exerciseTitle", exercises[0].title);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("it1140-python-lab:v4")).code["py-removed"]), "x = 1");

  assert.deepEqual(failures, []);
  console.log("OK: home, chapter practice by keyboard, review list, mock exam, saved progress, offline use, Python exercises and slides.");
} finally {
  await browser.close();
  server.close();
}
