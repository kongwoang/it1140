// Page shell: which view is open, saved progress, dialogs, theme and offline copy.
(function (root) {
  "use strict";
  const Q = root.IT1140Quiz;
  const PYTHON_KEY = "it1140-python-lab:v4";
  const THEME_KEY = "it1140-theme";
  const ROUTES = { "trang-chu": "home", "trac-nghiem": "quiz", "thi-thu": "exam", python: "python", slide: "slides" };
  const TITLES = { home: "", quiz: "Trắc nghiệm", exam: "Thi thử", python: "Thực hành Python", slides: "Slide bài giảng" };
  // Where this tab is looking. Another tab must not move it.
  const LOCAL_FIELDS = ["mode", "chapter", "difficulty", "status", "query", "currentId", "shuffleSeed"];

  const page = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const node = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  /* ---------- Saved progress ---------- */

  let resolveReady;
  const views = new Map();
  const App = {
    bank: null,
    state: null,
    ready: new Promise((resolve) => (resolveReady = resolve)),
    view: page.dataset.view,
  };

  function readStorage(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  App.save = function () {
    try {
      localStorage.setItem(Q.STORAGE_KEY, JSON.stringify(App.state));
      $("storageWarning").hidden = true;
    } catch {
      $("storageWarning").hidden = false;
    }
  };

  async function load() {
    $("loadError").hidden = true;
    try {
      const response = await fetch($("bankData").href);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      App.bank = Q.createBank(await response.json());
      App.state = Q.normalizeState(readStorage(Q.STORAGE_KEY), App.bank);
      App.save();
      resolveReady();
    } catch (error) {
      console.error(error);
      $("loadError").hidden = false;
    }
  }

  // Two tabs share one save. Take the other tab's progress as soon as it is written,
  // so this tab does not later overwrite it with an older copy.
  window.addEventListener("storage", (event) => {
    if (event.key !== Q.STORAGE_KEY || !App.bank) return;
    const fresh = Q.normalizeState(readStorage(Q.STORAGE_KEY), App.bank);
    for (const field of LOCAL_FIELDS) fresh[field] = App.state[field];
    App.state = fresh;
    for (const view of views.values()) view.sync?.();
  });

  /* ---------- Views and addresses ---------- */

  // onShow(param, first): param is what follows the view in the address, such as
  // "chuong-4" in #trac-nghiem/chuong-4.
  App.register = (name, view) => views.set(name, view);

  App.go = function (address) {
    if (location.hash === address) show();
    else location.hash = address;
  };

  App.setAddress = function (address) {
    if (location.hash !== address) history.replaceState(null, "", address);
  };

  App.setTitle = function (text) {
    document.title = text ? `${text} – IT1140` : "Tin học đại cương – IT1140";
  };

  async function show(event) {
    const [name, param = ""] = location.hash.slice(1).split("/");
    const view = ROUTES[name] || "home";
    const changed = view !== App.view;
    App.view = view;
    page.dataset.view = view;
    for (const link of document.querySelectorAll("[data-tab]")) {
      if (link.dataset.tab === view) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    $("skipLink").setAttribute("href", `#${{ quiz: "questionText", python: "pythonEditor" }[view] || `${view}View`}`);
    App.setTitle(TITLES[view]);
    if (changed) window.scrollTo(0, 0);
    if (view === "python") openLab();
    else {
      await App.ready;
      if (App.view === view) views.get(view)?.show?.(param);
    }
    // Move screen reader and keyboard users to the new view, but not on first load.
    if (event && changed) $(`${view}View`).focus({ preventScroll: true });
  }

  let labOpened = false;
  function openLab() {
    if (labOpened) return;
    labOpened = true;
    for (const source of $("labScripts").content.querySelectorAll("script")) {
      const script = document.createElement("script");
      script.src = source.getAttribute("src");
      script.async = false; // Keep the order written in index.html.
      script.addEventListener("error", () => ($("labError").hidden = false), { once: true });
      document.body.append(script);
    }
  }

  /* ---------- Dialogs and messages ---------- */

  // Resolves to the value of the chosen action, or undefined when dismissed.
  App.choose = function ({ title, body, actions }) {
    const dialog = $("appDialog");
    if (!dialog.showModal) {
      const main = actions.find((action) => action.primary || action.danger) || actions[0];
      return Promise.resolve(window.confirm(`${title}\n\n${body}`) ? main.value : undefined);
    }
    return new Promise((resolve) => {
      $("dialogTitle").textContent = title;
      $("dialogBody").textContent = body;
      let chosen;
      $("dialogActions").replaceChildren(
        ...actions.map((action) => {
          const button = node("button", action.danger ? "btn danger" : action.primary ? "btn primary" : "btn", action.label);
          button.type = "button";
          button.addEventListener("click", () => {
            chosen = action.value;
            dialog.close();
          });
          return button;
        }),
      );
      dialog.addEventListener("close", () => resolve(chosen), { once: true });
      dialog.showModal();
    });
  };

  App.confirm = ({ title, body, confirm, danger = false }) =>
    App.choose({ title, body, actions: [{ label: "Hủy", value: false }, { label: confirm, value: true, primary: !danger, danger }] }).then(Boolean);

  let toastTimer;
  App.toast = function (text, action) {
    const toast = $("toast");
    toast.replaceChildren(node("span", "", text));
    if (action) {
      const button = node("button", "text-btn", action.label);
      button.type = "button";
      button.addEventListener("click", () => {
        toast.hidden = true;
        action.run();
      });
      toast.append(button);
    }
    toast.hidden = false;
    clearTimeout(toastTimer);
    if (!action?.sticky) toastTimer = setTimeout(() => (toast.hidden = true), action ? 9000 : 4000);
  };

  $("appDialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close(); // Backdrop.
  });

  /* ---------- Theme ---------- */

  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  function savedTheme() {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch {
      return null;
    }
  }
  function applyTheme() {
    const saved = savedTheme();
    const theme = saved === "dark" || saved === "light" ? saved : systemDark.matches ? "dark" : "light";
    page.dataset.theme = theme;
    $("themeBtn").setAttribute("aria-pressed", String(theme === "dark"));
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#121816" : "#0f766e";
  }
  $("themeBtn").addEventListener("click", () => {
    const next = page.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(THEME_KEY, next);
      applyTheme();
    } catch {
      page.dataset.theme = next;
    }
  });
  systemDark.addEventListener?.("change", applyTheme);
  applyTheme();

  /* ---------- Moving progress to another device ---------- */

  // Counts only exercises that are still on the site: saves may hold ones that were removed.
  App.pythonProgress = async function () {
    const saved = readStorage(PYTHON_KEY);
    const completed = saved?.completed || {};
    const records = saved?.practice?.records || {};
    const ids = new Set([...Object.keys(completed), ...Object.keys(records)]);
    const passed = [...ids].filter((id) => {
      const last = Array.isArray(records[id]) ? records[id].at(-1) : null;
      return last ? last.total > 0 && last.passed === last.total : completed[id] === true;
    });
    if (!passed.length) return 0;
    const response = await fetch($("exerciseData").getAttribute("href"));
    if (!response.ok) throw new Error(`${response.status}`);
    const listed = new Set((await response.json()).exercises.map((exercise) => exercise.id));
    return passed.filter((id) => listed.has(id)).length;
  };

  function exportProgress() {
    const file = {
      app: "it1140",
      version: 1,
      exportedAt: new Date().toISOString(),
      quiz: readStorage(Q.STORAGE_KEY),
      python: readStorage(PYTHON_KEY),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" }));
    const link = node("a");
    link.href = url;
    link.download = `it1140-tien-do-${file.exportedAt.slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    App.toast("Đã tải tệp tiến độ. Mở trang này trên máy khác rồi chọn Nhập tiến độ.");
  }

  async function importProgress(file) {
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      data = null;
    }
    if (data?.app !== "it1140" || (!data.quiz && !data.python)) {
      App.toast("Tệp này không phải tệp tiến độ của IT1140.");
      return;
    }
    await App.ready;
    const quiz = Q.normalizeState(data.quiz, App.bank);
    const done = Q.progress(quiz, App.bank.questions).done;
    const agreed = await App.confirm({
      title: "Thay tiến độ trên máy này?",
      body: `Tệp có ${Q.formatNumber(done)} câu đã làm. Tiến độ trắc nghiệm và mã Python hiện có trên máy này sẽ được thay bằng nội dung trong tệp.`,
      confirm: "Thay bằng tệp này",
    });
    if (!agreed) return;
    const write = () => {
      try {
        localStorage.setItem(Q.STORAGE_KEY, JSON.stringify(quiz));
        if (data.python) localStorage.setItem(PYTHON_KEY, JSON.stringify(data.python));
        return true;
      } catch {
        return false;
      }
    };
    if (!write()) {
      App.toast("Trình duyệt không cho lưu tiến độ. Hãy thử ngoài chế độ ẩn danh.");
      return;
    }
    // The Python view saves its editor when the page closes. Write again after it.
    window.addEventListener("pagehide", write);
    location.hash = "#trang-chu";
    location.reload();
  }

  $("exportBtn").addEventListener("click", exportProgress);
  $("importBtn").addEventListener("click", () => $("importFile").click());
  $("importFile").addEventListener("change", (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (file) importProgress(file);
  });

  /* ---------- Offline copy ---------- */

  // The build adds data-build. Opening the source folder directly stays uncached.
  if ("serviceWorker" in navigator && page.dataset.build) {
    const hadWorker = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadWorker || reloading) return;
      reloading = true;
      location.reload();
    });
    const offer = (worker) =>
      App.toast("Trang có bản mới.", { label: "Tải lại", sticky: true, run: () => worker.postMessage("activate") });
    navigator.serviceWorker
      .register("./sw.js")
      .then((registration) => {
        if (registration.waiting && hadWorker) offer(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) offer(worker);
          });
        });
      })
      .catch(() => {
        // The site works without the offline copy, for example in private windows.
      });
  }

  App.start = function () {
    $("retryLoadBtn").addEventListener("click", load);
    window.addEventListener("hashchange", show);
    $("skipLink").addEventListener("click", (event) => {
      event.preventDefault(); // Keep the address: it says which view is open.
      const target = $(event.currentTarget.hash.slice(1));
      target.focus();
      target.scrollIntoView();
    });
    load();
    show();
  };

  App.node = node;
  root.IT1140App = App;
})(globalThis);
