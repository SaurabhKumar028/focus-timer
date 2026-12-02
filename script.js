const MODES = {
  focus: { minutes: 25, label: "Time to focus" },
  short: { minutes: 5,  label: "Take a short break" },
  long:  { minutes: 15, label: "Take a long break" }
};
const CIRC = 2 * Math.PI * 52;
const $ = id => document.getElementById(id);
const bar = $("bar");
bar.style.strokeDasharray = CIRC;

let mode = "focus", total = MODES.focus.minutes * 60, left = total;
let timer = null, endAt = 0, sessions = 0;
let tasks = [];

/* ---- storage helpers (safe if storage is blocked) ---- */
function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}

/* ---- timer ---- */
function render() {
  const m = String(Math.floor(left / 60)).padStart(2, "0");
  const s = String(left % 60).padStart(2, "0");
  $("clock").textContent = m + ":" + s;
  bar.style.strokeDashoffset = CIRC * (1 - left / total);
  document.title = (timer ? m + ":" + s + " · " : "") + "Focus Timer";
  $("start").textContent = timer ? "Pause" : (left < total ? "Resume" : "Start");
  $("label").textContent = MODES[mode].label;
  $("stats").textContent = sessions + (sessions === 1 ? " focus session" : " focus sessions") + " today";
}

function tick() {
  left = Math.max(0, Math.round((endAt - Date.now()) / 1000));
  if (left === 0) { finish(); return; }
  render();
}

function start() {
  if (timer) return;
  endAt = Date.now() + left * 1000;
  timer = setInterval(tick, 250);
  render();
}
function pause() { clearInterval(timer); timer = null; render(); }

function finish() {
  pause();
  beep();
  if (mode === "focus") {
    sessions++;
    save("sessions", { day: new Date().toDateString(), count: sessions });
    setMode(sessions % 4 === 0 ? "long" : "short");
  } else {
    setMode("focus");
  }
}

function setMode(next) {
  pause();
  mode = next;
  total = left = MODES[next].minutes * 60;
  document.body.dataset.mode = next;
  document.querySelectorAll(".tab").forEach(t =>
    t.setAttribute("aria-selected", String(t.dataset.mode === next)));
  render();
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880; gain.gain.value = 0.15;
    osc.start(); osc.stop(ctx.currentTime + 0.4);
  } catch (e) {}
}

$("start").onclick = () => (timer ? pause() : start());
$("reset").onclick = () => { pause(); left = total; render(); };
document.querySelectorAll(".tab").forEach(t => t.onclick = () => setMode(t.dataset.mode));

/* ---- tasks ---- */
function renderTasks() {
  const list = $("list");
  list.innerHTML = "";
  tasks.forEach(task => {
    const li = document.createElement("li");
    if (task.done) li.className = "done";

    const box = document.createElement("input");
    box.type = "checkbox"; box.checked = task.done; box.id = "t" + task.id;
    box.onchange = () => { task.done = box.checked; persist(); };

    const label = document.createElement("label");
    label.htmlFor = box.id; label.textContent = task.text;

    const del = document.createElement("button");
    del.type = "button"; del.textContent = "×"; del.setAttribute("aria-label", "Delete task");
    del.onclick = () => { tasks = tasks.filter(t => t.id !== task.id); persist(); };

    li.append(box, label, del);
    list.appendChild(li);
  });
  $("empty").hidden = tasks.length > 0;
}
function persist() { save("tasks", tasks); renderTasks(); }

function addTask() {
  const input = $("newTask");
  const text = input.value.trim();
  if (!text) { input.focus(); return; }
  tasks.push({ id: Date.now(), text, done: false });
  input.value = "";
  persist();
}
$("addBtn").onclick = addTask;
$("newTask").addEventListener("keydown", e => { if (e.key === "Enter") addTask(); });

/* ---- theme ---- */
$("theme").onclick = () => {
  const root = document.documentElement;
  const dark = root.dataset.theme
    ? root.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  root.dataset.theme = dark ? "light" : "dark";
};

/* ---- init ---- */
tasks = load("tasks", []);
const saved = load("sessions", null);
if (saved && saved.day === new Date().toDateString()) sessions = saved.count;
renderTasks();
render();
