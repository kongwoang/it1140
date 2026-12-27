import assert from "node:assert/strict";
import { cp, lstat, mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";

export const slides = Array.from({ length: 12 }, (_, i) => `slides/chuong-${i + 1}.pdf`);

export async function copySlides(root, out, html) {
  const links = [...html.matchAll(/href="\.\/(slides\/[^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(links, slides.flatMap(path => [path, path]), "Expected an open and download link per chapter");
  await mkdir(resolve(out, "slides"), { recursive: true });
  for (const path of slides) {
    const source = resolve(root, path);
    assert.ok((await lstat(source)).isFile(), `Invalid slide file: ${path}`);
    const pdf = await readFile(source);
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-", path);
    await cp(source, resolve(out, path));
  }
}
