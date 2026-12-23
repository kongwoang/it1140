import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v314.0.6/full/pyodide.mjs";
import "./python-errors.js";

const PYODIDE_VERSION = "314.0.6";
const PYODIDE_BASE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

let pyodidePromise = loadPyodide({ indexURL: PYODIDE_BASE_URL });

function text(value) {
  return value == null ? "" : String(value);
}

async function getPyodide() {
  return pyodidePromise;
}

async function executeCase(pyodide, code, input, files, collectNames, checks) {
  pyodide.globals.set("_lab_user_code", code);
  pyodide.globals.set("_lab_input_text", input || "");
  pyodide.globals.set("_lab_files_json", JSON.stringify(files || {}));
  pyodide.globals.set("_lab_collect_json", JSON.stringify(collectNames || []));
  pyodide.globals.set("_lab_checks_json", JSON.stringify(checks || []));

  await pyodide.runPythonAsync(`
import builtins
import contextlib
import io
import json
import os
import re
import shutil
import sys
import tempfile
import warnings
${globalThis.IT1140PythonErrors.pythonHelpers}

# One worker serves many runs. Undo what earlier programs changed so that every
# case starts like a separate "python main.py".
if "_lab_baseline" not in globals():
    import math
    import random
    _lab_baseline = [(_lab_module, dict(vars(_lab_module))) for _lab_module in (builtins, math, random)]
    _lab_recursion_limit = sys.getrecursionlimit()
else:
    for _lab_module, _lab_saved in _lab_baseline:
        for _lab_name in set(vars(_lab_module)) - set(_lab_saved):
            delattr(_lab_module, _lab_name)
        vars(_lab_module).update(_lab_saved)
    random.seed()
    sys.setrecursionlimit(_lab_recursion_limit)
    if "decimal" in sys.modules:
        sys.modules["decimal"].setcontext(sys.modules["decimal"].Context())
    if "numpy" in sys.modules:
        sys.modules["numpy"].set_printoptions(edgeitems=3, infstr="inf", linewidth=75, nanstr="nan", precision=8, suppress=False, threshold=1000, formatter=None)
        sys.modules["numpy"].random.seed()

# The default Pyodide backend needs a page; a worker has none, so plt.show() would crash.
os.environ["MPLBACKEND"] = "agg"
if "matplotlib.pyplot" in sys.modules:
    import matplotlib.pyplot as plt
    plt.close("all")
    plt.rcdefaults()

_lab_original_cwd = os.getcwd()
_lab_workdir = tempfile.mkdtemp(prefix="lab-")
os.chdir(_lab_workdir)
for _lab_name, _lab_content in json.loads(_lab_files_json).items():
    _lab_parent = os.path.dirname(_lab_name)
    if _lab_parent:
        os.makedirs(_lab_parent, exist_ok=True)
    with open(_lab_name, "w", encoding="utf-8") as _lab_file:
        _lab_file.write(_lab_content)

_lab_scope = {"__name__": "__main__", "__file__": "main.py", "__package__": None}
_lab_stdin = io.StringIO(_lab_input_text, newline=None)
_lab_buffer = _IT1140Output()
_lab_stderr_buffer = _IT1140Output()
_lab_prompts = []
_lab_error = ""
_lab_diagnostic = None
_lab_check_error = ""
_lab_original_input = builtins.input
_lab_original_stdin = sys.stdin
_lab_original_argv = sys.argv

def _lab_input(_lab_prompt="", /):
    if sys.stdout is _lab_buffer and str(_lab_prompt):
        _lab_prompts.append((_lab_buffer.tell(), len(str(_lab_prompt))))
    print(_lab_prompt, end="")
    _lab_line = _lab_stdin.readline()
    if _lab_line == "":
        raise EOFError("Không còn dữ liệu đầu vào")
    return _lab_line.rstrip("\\n")

try:
    builtins.input = _lab_input
    sys.stdin = _lab_stdin
    sys.argv = ["main.py"]
    with warnings.catch_warnings(), contextlib.redirect_stdout(_lab_buffer), contextlib.redirect_stderr(_lab_stderr_buffer):
        warnings.filterwarnings("ignore", message=".*non-interactive.*", category=UserWarning)
        warnings.filterwarnings("ignore", message=".*in Matplotlib.*", category=DeprecationWarning)
        exec(compile(_lab_user_code, "main.py", "exec"), _lab_scope)
except BaseException as _lab_exc:
    if not (isinstance(_lab_exc, SystemExit) and _lab_exc.code in (None, 0)):
        _lab_diagnostic = _it1140_diagnostic(_lab_exc, _lab_user_code)
        _lab_error = _lab_diagnostic["traceback"]
finally:
    builtins.__dict__.update(_lab_baseline[0][1])
    builtins.input = _lab_original_input
    sys.stdin = _lab_original_stdin
    sys.argv = _lab_original_argv
    os.chdir(_lab_workdir)

if not _lab_error:
    # Checks refer to pyplot as plt whatever name the learner imported it under.
    _lab_check_scope = dict(_lab_scope)
    _lab_pyplot = sys.modules.get("matplotlib.pyplot")
    if _lab_pyplot:
        _lab_check_scope["plt"] = _lab_pyplot
    _lab_has_figure = bool(_lab_pyplot and _lab_pyplot.get_fignums())
    for _lab_check in json.loads(_lab_checks_json):
        try:
            exec(_lab_check, _lab_check_scope)
        except Exception as _lab_exc:
            _lab_missing_file = re.search(r"exists\\(.([\\w.-]+).\\)$", _lab_check.strip())
            if "plt." in _lab_check and not _lab_has_figure:
                _lab_check_error = "Không tìm thấy biểu đồ. Hãy vẽ bằng matplotlib.pyplot và không gọi plt.close() trước khi chương trình kết thúc."
            elif str(_lab_exc):
                _lab_check_error = str(_lab_exc)
            elif _lab_missing_file:
                _lab_check_error = f"Chưa lưu hình vào tệp {_lab_missing_file[1]}."
            else:
                _lab_check_error = "Chưa thỏa điều kiện: " + _lab_check.strip().removeprefix("assert ")[:300]
            break

_lab_file_results = {}
for _lab_name in json.loads(_lab_collect_json):
    if os.path.isfile(_lab_name):
        try:
            with open(_lab_name, "r", encoding="utf-8") as _lab_file:
                _lab_file_results[_lab_name] = _lab_file.read(1000001)
        except (OSError, UnicodeDecodeError):
            _lab_file_results[_lab_name] = None

os.chdir(_lab_original_cwd)
shutil.rmtree(_lab_workdir, ignore_errors=True)

_lab_output = _lab_buffer.getvalue()
_lab_stderr = _lab_stderr_buffer.getvalue()
_lab_promptless = _lab_output
for _lab_start, _lab_length in reversed(_lab_prompts):
    _lab_promptless = _lab_promptless[:_lab_start] + _lab_promptless[_lab_start + _lab_length:]
_lab_file_results_json = json.dumps(_lab_file_results, ensure_ascii=False)
_lab_diagnostic_json = json.dumps(_lab_diagnostic, ensure_ascii=False)
`);

  const output = text(pyodide.globals.get("_lab_output"));
  const stderr = text(pyodide.globals.get("_lab_stderr"));
  const promptlessOutput = text(pyodide.globals.get("_lab_promptless"));
  const error = text(pyodide.globals.get("_lab_error"));
  const checkError = text(pyodide.globals.get("_lab_check_error"));
  const fileResults = JSON.parse(text(pyodide.globals.get("_lab_file_results_json") || "{}"));
  const diagnostic = JSON.parse(text(pyodide.globals.get("_lab_diagnostic_json") || "null"));
  return { output, stderr, promptlessOutput, error, checkError, fileResults, diagnostic };
}

async function capturePlots(pyodide) {
  await pyodide.runPythonAsync(`
import base64
import io
import json
import sys

_lab_plots = []
if "matplotlib.pyplot" in sys.modules:
    import matplotlib.pyplot as plt
    for _lab_number in plt.get_fignums()[:6]:
        _lab_chart_buffer = io.BytesIO()
        plt.figure(_lab_number).savefig(_lab_chart_buffer, format="png", bbox_inches="tight", dpi=120)
        _lab_plots.append(base64.b64encode(_lab_chart_buffer.getvalue()).decode("ascii"))
    plt.close("all")
_lab_plots_json = json.dumps(_lab_plots)
`);
  return JSON.parse(text(pyodide.globals.get("_lab_plots_json")) || "[]");
}

// A failed runtime download can leave loadPyodide() pending forever; report it at once.
// The page may start this worker before the first run, so also remember an early failure.
let loadingRunId = 0;
let loadFailure = "";
self.addEventListener("unhandledrejection", (event) => {
  loadFailure = `Failed to load Python: ${event.reason?.message || event.reason}`;
  self.postMessage(loadingRunId ? { type: "fatal", runId: loadingRunId, error: loadFailure } : { type: "unavailable" });
});

self.addEventListener("message", async (event) => {
  if (event.data?.type !== "run") return;

  const { runId, code, tests = [], mode = "tests", input = "", files = {} } = event.data;
  try {
    if (loadFailure) throw new Error(loadFailure);
    self.postMessage({ type: "status", runId, status: "loading" });
    loadingRunId = runId;
    const pyodide = await getPyodide();
    loadingRunId = 0;

    // Compile before import discovery: syntax errors should point to the learner's
    // file, not an internal Pyodide/package-loader traceback.
    pyodide.globals.set("_lab_user_code", code);
    await pyodide.runPythonAsync(`${globalThis.IT1140PythonErrors.pythonHelpers}
import json
try:
    compile(_lab_user_code, "main.py", "exec")
    _lab_syntax_json = "null"
except SyntaxError as exc:
    _lab_syntax_json = json.dumps(_it1140_diagnostic(exc, _lab_user_code), ensure_ascii=False)
`);
    const syntax = JSON.parse(text(pyodide.globals.get("_lab_syntax_json")));
    if (syntax) {
      self.postMessage({ type: "result", runId, mode, output: "", error: syntax.traceback, diagnostic: syntax, tests: [], plots: [] });
      return;
    }

    self.postMessage({ type: "status", runId, status: "packages" });
    // Pyodide reports failed downloads here instead of throwing; without this the
    // learner would be told that the library does not exist.
    const loadErrors = [];
    await pyodide.loadPackagesFromImports(code, { errorCallback: (message) => loadErrors.push(message) });
    if (loadErrors.length) throw new Error(`Failed to load package: ${loadErrors[0]}`);
    self.postMessage({ type: "status", runId, status: "running" });

    const cases = mode === "single" ? [{ label: "Chạy input hiện tại", input, files, output: "", checks: [] }] : tests;
    const collectNames = globalThis.IT1140PythonErrors.caseFileNames([...tests, ...cases]);
    const results = [];
    let lastOutput = "";
    let firstError = "";
    let diagnostic = null;

    for (const test of cases) {
      const result = await executeCase(pyodide, code, test.input || "", test.files || {}, collectNames, test.checks || []);
      lastOutput = result.output;
      if (result.stderr) lastOutput += (lastOutput && !lastOutput.endsWith("\n") ? "\n" : "") + result.stderr;
      if (result.error && !firstError) { firstError = result.error; diagnostic = result.diagnostic; }
      results.push(globalThis.IT1140PythonErrors.compareCase(result,test,mode));
      if (result.error) break;
    }

    const plots = await capturePlots(pyodide);
    self.postMessage({
      type: "result",
      runId,
      mode,
      output: lastOutput,
      error: firstError,
      diagnostic,
      tests: results,
      plots,
      plot: plots[0] || "",
    });
  } catch (error) {
    self.postMessage({ type: "fatal", runId, error: error?.message || String(error) });
  }
});
