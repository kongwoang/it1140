// Builds _site, the folder GitHub Pages publishes.
//
// Every script, style and data file is requested with ?v=<hash of its contents>.
// Nothing has to be bumped by hand: change a file and only that file is fetched again.
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";

import { copySlides, slides } from "./lecture-slides.mjs";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "_site"); // Generated Pages artifact only, never the source tree.
const rootFiles = ["index.html", "sw.js", "manifest.webmanifest", "404.html", "robots.txt", "sitemap.xml", "CNAME", ".nojekyll"];
const runtimeData = ["manifest.json", "subjects/it1140.json", "python-exercises.json"];
const allowedExerciseKeys = new Set([
  "id", "title", "level", "library", "description", "task", "hint", "tests",
  "section", "browserRunnable", "executionNote", "provenance",
]);

const source = (path) => readFile(resolve(root, path), "utf8");
const built = (path) => readFile(resolve(out, path), "utf8");
const digest = (content) => createHash("sha256").update(content).digest("hex").slice(0, 10);

function replaceOnce(text, from, to) {
  assert.equal(text.split(from).length, 2, `Expected exactly one: ${from}`);
  return text.replace(from, () => to);
}

/* ---------- Check the data ---------- */

const bank = JSON.parse(await source("data/subjects/it1140.json"));
const python = JSON.parse(await source("data/python-exercises.json"));
assert.equal(bank.questions.length, 2096);
assert.equal(new Set(python.exercises.map((exercise) => exercise.id)).size, python.exercises.length);
for (const exercise of python.exercises) {
  assert.ok(Object.keys(exercise).every((key) => allowedExerciseKeys.has(key)), `Unexpected public field: ${exercise.id}`);
  if (/^py-(extra|review)-/.test(exercise.id)) assert.ok(exercise.tests.length >= 4, `Missing cases: ${exercise.id}`);
}

// The home page lists chapters and totals in its HTML so it can be read before the
// question bank arrives. They must agree with the bank.
const page = await source("index.html");
const chapterOfTopic = new Map(bank.topics.map((topic) => [topic.id, topic.chapter]));
for (const chapter of bank.chapters) {
  const count = bank.questions.filter((question) => chapterOfTopic.get(question.topic) === chapter.id).length;
  const row = page.split(`data-chapter="${chapter.id}"`)[1]?.split("</a>")[0] || "";
  assert.ok(row.includes(`>${chapter.label.split(" · ").slice(1).join(" · ")}<`), `index.html: wrong name for ${chapter.id}`);
  assert.ok(row.includes(`>${count} câu<`), `index.html: ${chapter.id} has ${count} questions`);
}
assert.ok(page.includes(`${bank.questions.length.toLocaleString("vi-VN")} câu trắc nghiệm`), "index.html: wrong question total");
assert.ok(page.includes(`data-total="${python.exercises.length}"`), "index.html: wrong Python total");
for (const [text, count] of page.matchAll(/(\d+) bài(?: Python|<)/g)) assert.equal(Number(count), python.exercises.length, `index.html: wrong total in "${text}"`);

/* ---------- Copy ---------- */

// Explicit allowlist: never copy the repository root, commerce, private sources,
// solutions, credentials or backups into a public Pages artifact.
await rm(out, { recursive: true, force: true });
await mkdir(resolve(out, "data/subjects"), { recursive: true });
for (const file of rootFiles) await cp(resolve(root, file), resolve(out, file));
await cp(resolve(root, "assets"), resolve(out, "assets"), { recursive: true });
await copySlides(root, out, page);

// Publish data without indentation or the fields only editors use.
const compact = {
  "manifest.json": JSON.parse(await source("data/manifest.json")),
  "subjects/it1140.json": { ...bank, $schema: undefined, sources: undefined, questions: bank.questions.map(({ source: _source, ...question }) => question) },
  "python-exercises.json": { ...python, exercises: python.exercises.map(({ description: _description, provenance: _provenance, ...exercise }) => exercise) },
};
for (const file of runtimeData) await writeFile(resolve(out, "data", file), JSON.stringify(compact[file]));

/* ---------- Stamp addresses with content hashes ---------- */

const stamped = new Map(); // "assets/js/app.js" -> "./assets/js/app.js?v=…"
async function stamp(path) {
  const address = `./${path}?v=${digest(await readFile(resolve(out, path)))}`;
  stamped.set(path, address);
  return address;
}

// Inner files first: a file's hash must include the addresses it contains.
const errors = await stamp("assets/js/python-errors.js");
const worker = replaceOnce(await built("assets/js/python-worker.js"), '"./python-errors.js"', `"./${errors.split("/").pop()}"`);
await writeFile(resolve(out, "assets/js/python-worker.js"), worker);
let lab = await built("assets/js/python-lab.js");
lab = replaceOnce(lab, '"./assets/js/python-worker.js"', `"${await stamp("assets/js/python-worker.js")}"`);
lab = replaceOnce(lab, '"./data/python-exercises.json"', `"${await stamp("data/python-exercises.json")}"`);
await writeFile(resolve(out, "assets/js/python-lab.js"), lab);

let html = await built("index.html");
for (const [, path] of html.matchAll(/(?:src|href)="\.\/((?:assets|data)\/[^"?]+)"/g)) {
  if (!stamped.has(path)) await stamp(path);
}
html = html.replace(/(src|href)="\.\/((?:assets|data)\/[^"?]+)"/g, (_, name, path) => `${name}="${stamped.get(path)}"`);

// Public site token for it1140.hoangpc.io.vn. Install only in the Pages build.
const analytics = `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"84f3f6429bb9436e8659fa9e58d664c0"}'></script>`;
html = replaceOnce(html, "  </body>", `    ${analytics}\n  </body>`);
const version = digest([html, ...stamped.values()].join("\n"));
html = replaceOnce(html, '<html lang="vi"', `<html lang="vi" data-build="${version}"`);
await writeFile(resolve(out, "index.html"), html);

const pyodide = worker.match(/PYODIDE_VERSION = "([^"]+)"/)?.[1];
assert.ok(pyodide && worker.includes(`/v${pyodide}/full/pyodide.mjs`), "python-worker.js must use one Pyodide version");
const shell = ["./", ...[...stamped.values()].filter((address) => !address.includes("/img/share.png"))];
let sw = await built("sw.js");
sw = replaceOnce(sw, 'const VERSION = "dev";', `const VERSION = "${version}";`);
sw = replaceOnce(sw, "const SHELL = [];", `const SHELL = ${JSON.stringify(shell, null, 2)};`);
sw = replaceOnce(sw, 'const PYODIDE = "";', `const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v${pyodide}/full/";`);
await writeFile(resolve(out, "sw.js"), sw);

/* ---------- Check the result ---------- */

async function audit(dir, prefix = "") {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = prefix + entry.name;
    assert.ok(!entry.isSymbolicLink(), `Symlink in public artifact: ${path}`);
    if (entry.isDirectory()) {
      assert.ok(["assets", "assets/js", "assets/css", "assets/img", "data", "data/subjects", "slides"].includes(path), `Unexpected directory: ${path}`);
      await audit(resolve(dir, entry.name), path + "/");
    } else {
      const expected = [...rootFiles, ...slides, ...runtimeData.map((file) => "data/" + file)];
      assert.ok(expected.includes(path) || /^assets\/(?:js\/[^/]+\.js|css\/[^/]+\.css|img\/[^/]+\.(?:svg|png))$/.test(path), `Unexpected public file: ${path}`);
    }
  }
}
await audit(out);
for (const [path, address] of stamped) {
  assert.ok(address.endsWith(digest(await readFile(resolve(out, path)))), `Stale address: ${path}`);
}

console.log(`Pages artifact ${version} verified: ${bank.questions.length} questions, ${python.exercises.length} Python exercises, ${slides.length} lecture PDFs; no backend or private authoring files.`);
