// Regression tests for the Python practice lab: runs the worker's real Python
// template with python3 on repository-authored programs only.
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import vm from "node:vm";

const root = resolve(import.meta.dirname, "..");
const read = (path) => readFile(resolve(root, path), "utf8");
const context = {};
vm.runInNewContext(`${await read("assets/js/python-editor.js")}\n${await read("assets/js/python-errors.js")}`, context);
const { IT1140PythonEditor: editor, IT1140PythonErrors: errors } = context;
const worker = { IT1140PythonErrors: errors, loadPyodide: () => Promise.resolve({}), self: { addEventListener() {} } };
vm.runInNewContext(`${(await read("assets/js/python-worker.js")).replace(/^import .*;\n/gm, "")}\nglobalThis.execute = executeCase;`, worker);

// Run several programs in one interpreter, as the browser worker does.
async function runAll(programs, prelude = "") {
  let source = `import json\n${prelude}\n_results = []\n`;
  for (const { code, input = "", files = {}, collect = [], checks = [] } of programs) {
    const values = new Map();
    let body;
    await worker.execute({
      globals: { set: (key, value) => values.set(key, value), get: (key) => values.get(key) },
      runPythonAsync: async (text) => { body = text; },
    }, code, input, files, collect, checks);
    for (const [key, value] of values) source += `${key} = json.loads(${JSON.stringify(JSON.stringify(value))})\n`;
    source += `${body}\n_results.append({"output": _lab_output, "stderr": _lab_stderr, "promptlessOutput": _lab_promptless, "error": _lab_error, "checkError": _lab_check_error, "fileResults": _lab_file_results})\n`;
  }
  const cwd = await mkdtemp(join(tmpdir(), "it1140-lab-test-"));
  try {
    const result = spawnSync(process.env.TEST_PYTHON || "python3", ["-c", `${source}\nprint(json.dumps(_results))`], { cwd, encoding: "utf8", timeout: 20000 });
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

// Warnings and other stderr text are shown to the learner but never graded.
const [noisy] = await runAll([{ code: 'import sys\nprint("note", file=sys.stderr)\nprint(5)' }]);
assert.equal(noisy.output, "5\n");
assert.equal(noisy.stderr, "note\n");

// Every case starts clean: no files, patched modules or settings from earlier runs.
const runs = await runAll([
  { code: 'import math, builtins, decimal\nopen("a.txt", "a").write("x")\nmath.pi = 3\nbuiltins.len = None\ndecimal.getcontext().prec = 2' },
  { code: 'import math, os, decimal\nprint(os.path.exists("a.txt"), math.pi > 3, len("ab"), decimal.getcontext().prec)' },
  { code: 'open("out.txt", "w").write("ok")', collect: ["out.txt"], checks: ['assert __import__("os").path.exists("out.txt")'] },
  { code: "pass", collect: ["out.txt"], checks: ['assert __import__("os").path.exists("out.txt")'] },
]);
assert.equal(runs[1].output, "False True 2 28\n");
assert.equal(runs[2].fileResults["out.txt"], "ok");
assert.equal(runs[2].checkError, "");
assert.equal(runs[3].checkError, "Chưa lưu hình vào tệp out.txt.");

// Correct answers that also print input() prompts fail with a specific explanation.
const [prompted] = await runAll([{ code: 'n = int(input("Nhập n: "))\nprint(n * 2)', input: "4\n" }]);
const graded = errors.compareCase(prompted, { output: "8\n" });
assert.equal(graded.passed, false);
assert.match(graded.difference.help, /lời nhắc/);
assert.doesNotMatch(errors.compareCase(prompted, { output: "9\n" }).difference.help, /Kết quả tính đã đúng/);

// Tracebacks start in the learner's file.
const [failed] = await runAll([{ code: "print(1 / 0)" }]);
assert.doesNotMatch(failed.error, /<string>|<exec>/);
assert.match(failed.error, /File "main\.py", line 1/);

// Charts: a backend that works without a page, any import alias, clear failure messages.
const pyplot = `import sys, types
_mpl = types.ModuleType("matplotlib"); _plt = types.ModuleType("matplotlib.pyplot"); _mpl.pyplot = _plt
_plt.figures = []; _plt.get_fignums = lambda: list(_plt.figures); _plt.plot = lambda *a: _plt.figures.append(1)
_plt.close = lambda *a: _plt.figures.clear(); _plt.rcdefaults = lambda: None
sys.modules["matplotlib"] = _mpl; sys.modules["matplotlib.pyplot"] = _plt`;
const charts = await runAll([
  { code: 'import os\nimport matplotlib.pyplot as bieu_do\nbieu_do.plot([1])\nprint(os.environ["MPLBACKEND"])', checks: ["assert len(plt.get_fignums()) == 1"] },
  { code: "import matplotlib.pyplot as plt\nplt.plot([1])\nplt.close()", checks: ["assert len(plt.get_fignums()) == 1"] },
  { code: "import matplotlib.pyplot as plt\nplt.plot([1])", checks: ["assert len(plt.get_fignums()) == 2"] },
], pyplot);
assert.equal(charts[0].output, "agg\n");
assert.equal(charts[0].checkError, "");
assert.match(charts[1].checkError, /plt\.close\(\)/);
assert.equal(charts[2].checkError, "Chưa thỏa điều kiện: len(plt.get_fignums()) == 2");

// Typing a docstring with auto-closing quotes must not leave extra quotes behind.
for (const text of ['"""doc"""', "'''a'''", "x = ''", 's = "It\'s"', "print('a', \"b\")"]) {
  let state = { value: "", start: 0, end: 0 };
  for (const key of text) {
    state = editor.pair(state.value, state.start, state.end, key)
      || { value: state.value.slice(0, state.start) + key + state.value.slice(state.end), start: state.start + 1, end: state.start + 1 };
  }
  assert.equal(state.value, text);
}

console.log("OK: Python lab — isolated runs, stderr, prompts, tracebacks, chart checks and quote pairing.");
