import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";

import { copySlides, slides } from "./lecture-slides.mjs";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "_site"); // Generated Pages artifact only, never the source tree.
const rootFiles = ["index.html", "sw.js", "CNAME", ".nojekyll"];
const pdfFiles = ["code.pdf", "lab.pdf"];
const runtimeData = ["manifest.json", "subjects/it1140.json", "python-exercises.json"];
const allowedExerciseKeys = new Set([
  "id", "title", "level", "library", "description", "task", "hint", "tests",
  "section", "browserRunnable", "executionNote", "provenance",
]);
const bank = JSON.parse(await readFile(resolve(root, "data/subjects/it1140.json"), "utf8"));
const python = JSON.parse(await readFile(resolve(root, "data/python-exercises.json"), "utf8"));
assert.equal(bank.questions.length, 2096);
assert.equal(python.exercises.length, 208);
assert.equal(new Set(python.exercises.map(e => e.id)).size, python.exercises.length);
for (const exercise of python.exercises) {
  assert.ok(Object.keys(exercise).every(key => allowedExerciseKeys.has(key)), `Unexpected public field: ${exercise.id}`);
  if (/^py-(extra|review)-/.test(exercise.id)) assert.ok(exercise.tests.length >= 4, `Missing cases: ${exercise.id}`);
}
const pdfSource = resolve(root, "code.pdf");
const pdf = await readFile(pdfSource);
assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-", "code.pdf must be the supplied PDF document");

// Explicit allowlist: never copy the repository root, commerce, private sources,
// solutions, credentials or backups into a public Pages artifact.
await rm(out, { recursive: true, force: true });
await mkdir(resolve(out, "data/subjects"), { recursive: true });
for (const file of rootFiles) {
  await cp(resolve(root, file), resolve(out, file));
}
for (const file of pdfFiles) {
  await cp(pdfSource, resolve(out, file));
}
await cp(resolve(root, "assets"), resolve(out, "assets"), { recursive: true });
for (const file of runtimeData) await cp(resolve(root, "data", file), resolve(out, "data", file));

const indexPath = resolve(out, "index.html");
const html = await readFile(indexPath, "utf8");
await copySlides(root, out, html);

async function audit(dir, prefix = "") {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = prefix + entry.name;
    assert.ok(!entry.isSymbolicLink(), `Symlink in public artifact: ${path}`);
    if (entry.isDirectory()) {
      assert.ok(["assets", "assets/js", "assets/css", "data", "data/subjects", "slides"].includes(path), `Unexpected directory: ${path}`);
      await audit(resolve(dir, entry.name), path + "/");
    } else {
      const expected = [...rootFiles, ...pdfFiles, ...slides, ...runtimeData.map(file => "data/" + file)];
      assert.ok(expected.includes(path) || /^assets\/(?:js\/[^/]+\.js|css\/[^/]+\.css)$/.test(path), `Unexpected public file: ${path}`);
    }
  }
}
await audit(out);
for (const file of pdfFiles) {
  assert.ok(!html.includes(file), `${file} must be accessible by direct link only`);
  assert.ok((await readFile(resolve(out, file))).equals(pdf), `${file} must match the supplied PDF byte for byte`);
}
for (const match of html.matchAll(/(?:src|href)="\.\/([^"?]+\.(?:js|css))(?:\?[^"\s]*)?"/g)) {
  await readFile(resolve(out, match[1]));
}

// Public site token for it1140.hoangpc.io.vn. Install only in the Pages build.
const analytics = `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"84f3f6429bb9436e8659fa9e58d664c0"}'></script>`;
assert.equal(html.split("</body>").length, 2, "Expected one closing body tag for Web Analytics");
await writeFile(indexPath, html.replace(/^(\s*)<\/body>/m, (_, indent) => `${indent}  ${analytics}\n${indent}</body>`));

console.log(`Pages artifact verified: ${bank.questions.length} questions, ${python.exercises.length} Python exercises, ${slides.length} lecture PDFs; no backend or private authoring files.`);
