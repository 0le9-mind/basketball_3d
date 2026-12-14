"use strict";
/* ===== Баскетбол 3D ===== */
const $ = id => document.getElementById(id);
const tg = window.Telegram && window.Telegram.WebApp;
const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- М'ячі ---------- */
// assist: допомога прицілу; scatter: розкид; bounce: пружність дужки; rim: розширення кільця (м); preview: довжина підказки
const BALLS = [
  { id: "basic",  name: "Дворовий",   price: 0,     c1: "#f59e42", c2: "#b4530f", seam: "#3b1a05", assist: .12, scatter: .10, bounce: .62, rim: 0,    preview: .42, desc: "Звичайний м'яч без бонусів" },
  { id: "street", name: "Стрітбол",   price: 150,   c1: "#ef4444", c2: "#1e3a8a", seam: "#fff",    assist: .16, scatter: .06, bounce: .58, rim: 0,    preview: .46, desc: "Менше розкиду" },
  { id: "pro",    name: "Профі",      price: 600,   c1: "#d97706", c2: "#78350f", seam: "#111",    assist: .22, scatter: .045, bounce: .48, rim: .005, preview: .52, desc: "Довша підказка, м'якший відскок" },
  { id: "ice",    name: "Крижаний",   price: 1800,  c1: "#e0f2fe", c2: "#0284c7", seam: "#fff",    assist: .28, scatter: .02, bounce: .45, rim: .01,  preview: .56, desc: "Дуже стабільна траєкторія" },
  { id: "fire",   name: "Вогняний",   price: 4500,  c1: "#fde047", c2: "#dc2626", seam: "#450a0a", assist: .34, scatter: .02, bounce: .42, rim: .02,  preview: .62, desc: "Ширша зона влучання, вогняний слід", trail: "#fb923c" },
  { id: "galaxy", name: "Галактика",  price: 10000, c1: "#a855f7", c2: "#1e1b4b", seam: "#67e8f9", assist: .42, scatter: .01, bounce: .36, rim: .025, preview: .70, desc: "Чудовий контроль прицілу", trail: "#a78bfa" },
  { id: "gold",   name: "Золотий MVP",price: 25000, c1: "#fef08a", c2: "#a16207", seam: "#713f12", assist: .50, scatter: 0,   bounce: .28, rim: .035, preview: .82, desc: "Найкращий: м'яка дужка, нуль розкиду", trail: "#fde047" },
];
const ballById = id => BALLS.find(b => b.id === id) || BALLS[0];

/* ---------- Мова ---------- */
const t = (key, vars = {}) => (I18N[P.lang][key] || I18N.uk[key]).replace(/\{(\w+)\}/g, (m, v) => vars[v]);
const locName = i => I18N[P.lang].locs[i];
const ballText = id => I18N[P.lang].balls[id]; // [назва, опис]

/* ---------- Локації ---------- */
const LOCS = [
  { name: "Вуличний двір",      sky: ["#6cc4f5", "#d9f1ff"], floor: ["#6b7280", "#3f4650"], line: "#f3f4f6", scene: "yard" },
  { name: "Шкільний спортзал",  sky: ["#d6c7a1", "#efe3c2"], floor: ["#d99a55", "#a86a2c"], line: "#fff",    scene: "gym", wood: true },
  { name: "Вечірній стрітбол",  sky: ["#1e1b4b", "#f97316"], floor: ["#4b4453", "#26222e"], line: "#fcd34d", scene: "evening" },
  { name: "Критий манеж «Арена»", sky: ["#05060f", "#1c2448"], floor: ["#c2803f", "#7c4a1e"], line: "#fff", scene: "arena", wood: true },
  { name: "Пляж",               sky: ["#38bdf8", "#fef3c7"], floor: ["#e9c886", "#c99e58"], line: "#fff",    scene: "beach" },
  { name: "Дах хмарочоса",      sky: ["#312e81", "#f9a8d4"], floor: ["#64748b", "#334155"], line: "#e2e8f0", scene: "roof" },
  { name: "Зимовий парк",       sky: ["#93a9c9", "#eef4fb"], floor: ["#dbe7f3", "#9fb4cc"], line: "#2563eb", scene: "winter" },
  { name: "Неонова арена",      sky: ["#0b0221", "#2a0a4a"], floor: ["#1f1147", "#0d0628"], line: "#22d3ee", scene: "neon" },
  { name: "Пустельний корт",    sky: ["#fb923c", "#fde68a"], floor: ["#c2714a", "#8a4527"], line: "#fef3c7", scene: "desert" },
  { name: "Космічна станція",   sky: ["#000008", "#111633"], floor: ["#475569", "#1e293b"], line: "#a5f3fc", scene: "space" },
];
const locIndex = stage => Math.floor((stage - 1) / 10) % LOCS.length;

/* ---------- Стадії ---------- */
function stageInfo(s) {
  const need = Math.min(3 + Math.floor((s - 1) / 40), 8);
  const timed = s % 2 === 0;
  return {
    need, timed,
    time: Math.round(8 + need * Math.max(3.6, 7 - s * .012)),
    shots: need + Math.max(3, Math.round(need * (1.3 - s / 1000))),
    reward: Math.round(10 + (s - 1) * 1.5 + .03 * Math.pow(s, 1.5)),
    dist: 4.4 + Math.min(1.5, (s - 1) * .006) + (s > 5 ? (s % 3) * .15 : 0),
    moveX: s < 13 ? 0 : Math.min(1.0, .3 + (s - 13) * .004),
    speed: .9 + Math.min(.9, s * .003),
    moveY: s < 120 ? 0 : Math.min(.22, (s - 120) * .001),
    side: s < 21 ? 0 : Math.min(1.1, .4 + (s - 21) * .004),
    wind: s < 31 ? 0 : Math.min(1.4, .4 + (s - 31) * .004),
    spots: s % 3 === 0, // кидки збоку та здалеку
  };
}

// Позиції на стадіях з далекими та боковими кидками: x — вбік, d — далі від кільця (м)
const SPOTS = [
  { x: -1.25, d: 0,  label: "left" },
  { x: 0,    d: 1.5, label: "far" },
  { x: 1.25,  d: 0,  label: "right" },
  { x: -1.15, d: 1.2, label: "farSide" },
  { x: 1.15,  d: 1.2, label: "farSide" },
];

/* ---------- Профіль і збереження ---------- */
const UID = tgUser ? String(tgUser.id) : "test_local";
const LS_KEY = "bball3d_" + UID;
const DB = ((window.FIREBASE_CONFIG || {}).databaseURL || "").replace(/\/+$/, "");
const DB_URL = DB ? `${DB}/basketball3d/users/${UID}.json` : "";

function sanitize(p) {
  p = p && typeof p === "object" ? p : {};
  const r = p.records || {};
  const n = (v, d = 0) => Number.isFinite(v) && v >= 0 ? Math.floor(v) : d;
  const owned = Object.values(p.balls || {}).filter(id => BALLS.some(b => b.id === id));
  const balls = [...new Set(["basic", ...owned])];
  const run = p.run && n(p.run.hearts) > 0 ? { score: n(p.run.score), hearts: Math.min(3, n(p.run.hearts)) } : null;
  return {
    id: UID,
    first_name: tgUser ? tgUser.first_name || "" : "Тестовий гравець",
    username: tgUser ? tgUser.username || "" : "test",
    stage: clamp(n(p.stage, 1), 1, 500),
    coins: n(p.coins),
    balls,
    ball: balls.includes(p.ball) ? p.ball : "basic",
    location: typeof p.location === "string" ? p.location : LOCS[0].name,
    records: { made: n(r.made), shots: n(r.shots), streak: n(r.streak), swish: n(r.swish), done: n(r.done), earned: n(r.earned), best: n(r.best) },
    run,
    sfx: p.sfx !== false,
    music: p.music !== false,
    lang: Object.prototype.hasOwnProperty.call(LANGS, p.lang) ? p.lang : "uk",
    updatedAt: n(p.updatedAt),
  };
}
function readLocal() { try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch (e) { return null; } }
let P = sanitize(readLocal());
let remoteReady = false, saveTimer = 0, dirty = false, busy = false, syncState = "load";

function setSync(state) {
  syncState = state;
  $("sync").textContent = t({ load: "syncLoad", saving: "syncSaving", ok: "syncOk", off: "syncOff", local: "syncLocal" }[state]);
}
function writeLocal() { try { localStorage.setItem(LS_KEY, JSON.stringify(P)); } catch (e) {} }
function save() {
  P.location = LOCS[locIndex(P.stage)].name;
  P.updatedAt = Date.now();
  writeLocal();
  if (!DB_URL) return setSync("local");
  dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(sync, 700);
}
async function request(opts, url = DB_URL) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(url, { ...opts, signal: ctl.signal });
    if (!res.ok) throw new Error(res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}
// Обираємо копію з більшим прогресом, куплені м'ячі об'єднуємо
function merge(local, remote) {
  const better = remote.records.shots > local.records.shots ||
    (remote.records.shots === local.records.shots && remote.updatedAt > local.updatedAt) ? remote : local;
  better.balls = [...new Set([...local.balls, ...remote.balls])];
  better.records.best = Math.max(local.records.best, remote.records.best);
  return better;
}
async function sync() {
  if (!DB_URL) return setSync("local");
  if (busy) return;
  busy = true;
  try {
    // Спочатку завжди читаємо базу, щоб не затерти прогрес порожнім профілем
    if (!remoteReady) {
      setSync("load");
      const data = await request({});
      if (data) P = merge(P, sanitize(data));
      remoteReady = true; dirty = true;
      writeLocal(); refreshUI();
    }
    while (dirty) {
      dirty = false; setSync("saving");
      await request({ method: "PUT", body: JSON.stringify(P) });
    }
    await submitRecord();
    setSync("ok");
  } catch (e) {
    dirty = true; setSync("off");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(sync, 10000);
  } finally { busy = false; }
}
window.addEventListener("online", sync);

/* ---------- Зал слави ---------- */
const BOARD = DB ? `${DB}/basketball3d/leaderboard` : "";
let sentBest = 0;
const shownName = () => tgUser ? P.first_name : t("testName");
const myName = () => (P.first_name || P.username || t("player")).slice(0, 40);
// у зал слави потрапляють лише гравці з Telegram
async function submitRecord() {
  const score = P.records.best;
  if (!BOARD || !tgUser || score <= sentBest) return;
  try {
    await request({ method: "PUT", body: JSON.stringify({ name: myName(), username: P.username, score, at: Date.now() }) }, `${BOARD}/${UID}.json`);
    sentBest = score;
  } catch (e) {} // спробуємо під час наступного збереження
}
async function renderHall() {
  const list = $("hallList");
  const note = text => `<div class="muted center">${text}</div>`;
  const row = (e, i) => `<div class="place${e.id === UID ? " me" : ""}"><i>${["🥇", "🥈", "🥉"][i] || i + 1}</i>` +
    `<span>${esc(e.name)}${e.username ? ` <small class="muted">@${esc(e.username)}</small>` : ""}</span><b>🏀 ${esc(e.score)}</b></div>`;
  const own = P.records.best ? [{ id: UID, name: myName(), username: P.username, score: P.records.best }] : [];
  const offline = text => list.innerHTML = note(text) + (own.length ? own.map(row).join("") : note(t("noRecord")));
  if (!BOARD) return offline(t("noBoard"));
  list.innerHTML = note(t("syncLoad"));
  try {
    await submitRecord();
    const data = await request({}, `${BOARD}.json`);
    const top = Object.entries(data || {}).map(([id, e]) => ({ ...e, id }))
      .filter(e => e && Number.isFinite(e.score)).sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 50);
    list.innerHTML = top.length ? top.map(row).join("") : note(t("empty"));
  } catch (e) { offline(t("loadFail")); }
}

/* ---------- Звук (Web Audio) ---------- */
let AC = null, noiseBuf = null, musicTimer = 0, nextNote = 0, step = 0;
function audioInit() {
  if (!AC) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    AC = new C();
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (AC.state !== "running") AC.resume();
  Voices.load(AC);
  musicSync();
}
function env(t, vol, att, dur) {
  const g = AC.createGain();
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(.0002, vol), t + att);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  g.connect(AC.destination);
  return g;
}
function tone(freq, dur, vol, type = "sine", t = AC.currentTime, endFreq, att = .005) {
  const o = AC.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  o.connect(env(t, vol, att, dur));
  o.start(t); o.stop(t + dur + .05);
}
function noise(dur, vol, freq, q = 1, t = AC.currentTime, att = .005) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter();
  s.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
  s.connect(f); f.connect(env(t, vol, att, dur));
  s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
const SFX = {
  floor: v => { tone(150, .18, .5 * v, "sine", undefined, 55); noise(.05, .2 * v, 500); },
  rim: v => { tone(620, .35, .22 * v, "triangle"); tone(947, .25, .14 * v, "square"); },
  board: v => { tone(230, .15, .35 * v, "triangle", undefined, 120); noise(.08, .2 * v, 900); },
  throw: () => noise(.22, .18, 700, .7, AC.currentTime, .1),
  swish: () => noise(.3, .5, 3500, .8, AC.currentTime, .04),
  cheer: big => {
    const t = AC.currentTime, len = big ? 2.6 : 1.1;
    noise(len, big ? .35 : .2, 1100, .5, t, .25);
    // вигуки натовпу
    for (let i = 0; i < (big ? 12 : 5); i++) {
      const s = t + Math.random() * (big ? .9 : .25), f = 260 + Math.random() * 380;
      tone(f, .45 + Math.random() * .5, .03, "sawtooth", s, f * 1.35, .1);
    }
    // оплески
    for (let i = 0; i < (big ? 90 : 25); i++) noise(.035, .07 + Math.random() * .1, 1500 + Math.random() * 1500, 2, t + .15 + Math.random() * len);
  },
  crowd: kind => {
    Voices.say(AC, AC.destination, kind);
    const t = AC.currentTime;
    if (kind === "miss") { // звук відчаю
      [330, 294, 247].forEach((f, i) => tone(f, i === 2 ? .7 : .28, .09, "sawtooth", t + .25 + i * .26, f * .9, .03));
      return;
    }
    const big = kind === "bravo"; // оплески
    for (let i = 0; i < (big ? 110 : 55); i++)
      noise(.035, .05 + Math.random() * .09, 1400 + Math.random() * 1700, 2, t + (big ? .7 : .45) + Math.random() * (big ? 2 : 1.1));
  },
  coin: () => { tone(988, .09, .15, "square"); tone(1319, .25, .15, "square", AC.currentTime + .09); },
  buzz: () => tone(160, .6, .25, "sawtooth", AC.currentTime, 110),
};
function play(name, arg) {
  if (AC && AC.state === "running" && P.sfx) SFX[name](arg === undefined ? 1 : arg);
}
const MELODY = [0, 4, 7, 9, 7, 4, 2, 0, -3, 0, 4, 7, 4, 2, 0, 2, 5, 9, 12, 9, 5, 4, 2, 0, -1, 2, 7, 11, 7, 4, 2, -1];
const BASS = [-24, -27, -19, -17];
const hz = n => 261.63 * Math.pow(2, n / 12);
function musicSync() {
  if (!AC) return;
  if (!P.music || document.hidden) { clearInterval(musicTimer); musicTimer = 0; return; }
  if (musicTimer) return;
  nextNote = AC.currentTime + .1;
  musicTimer = setInterval(() => {
    while (nextNote < AC.currentTime + .3) {
      const i = step % MELODY.length;
      if (i % 4 !== 3) tone(hz(MELODY[i]), .38, .045, "triangle", nextNote, null, .02);
      if (i % 4 === 0) tone(hz(BASS[(i / 8 | 0) % 4]), .7, .09, "sine", nextNote, null, .03);
      if (i % 2 === 1) noise(.03, .02, 7000, 2, nextNote);
      nextNote += .27; step++;
    }
  }, 100);
}
document.addEventListener("visibilitychange", () => {
  if (!AC) return;
  if (document.hidden) { AC.suspend(); musicSync(); } else { AC.resume(); musicSync(); }
});
function haptic(type) {
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (type === "success" || type === "error") tg.HapticFeedback.notificationOccurred(type);
    else tg.HapticFeedback.impactOccurred(type);
  } catch (e) {}
}

/* ---------- Фізика ---------- */
const G = 9.8, BR = .13, HOOP_R = .28, TUBE = .016, BALL_Z = 1.6, BALL_Y = 1.45, FLIGHT = 1.1;
let game = null, clock = 0;

function hoopAt(t) {
  const s = game ? game.info : stageInfo(P.stage);
  const moveX = s.spots ? Math.min(s.moveX, .45) : s.moveX;
  return { x: Math.sin(t * s.speed) * moveX, y: 3.05 + Math.sin(t * s.speed * 1.7) * s.moveY, z: (game && game.dist) || s.dist };
}
const idealDrag = dist => .24 + (dist - 4.4) * .045;

// dx, up — переміщення пальця як частки ширини та висоти екрана
function launchVelocity(dx, up, x0, dist, wind, ball, t) {
  const e = (up - idealDrag(dist)) * (1 - ball.assist);
  let aim = x0 + dx * 3.4;
  const target = hoopAt(t + FLIGHT).x;
  if (Math.abs(aim - target) < .6) aim += (target - aim) * ball.assist;
  const vy = (3.05 - BALL_Y + .5 * G * FLIGHT * FLIGHT) / FLIGHT;
  return {
    vx: (aim - x0) / FLIGHT,
    vy: vy * (1 + e * .35),
    vz: (dist - BALL_Z) / FLIGHT * (1 + e * .9),
  };
}
function newBall(x0) {
  return { x: x0, y: BALL_Y, z: BALL_Z, vx: 0, vy: 0, vz: 0, flying: false, t: 0, spin: 0, scored: false, touched: false, after: 0, trail: [] };
}
// Один крок фізики; повертає список подій
function stepBall(b, dt, wind, ball, t) {
  const ev = [], h = hoopAt(t), py = b.y;
  b.t += dt; b.vy -= G * dt; b.vx += wind * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  b.spin += dt * 9;
  // дужка
  const R = HOOP_R + ball.rim, dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz) || 1e-6;
  const qx = h.x + dx / d * R, qz = h.z + dz / d * R;
  let nx = b.x - qx, ny = b.y - h.y, nz = b.z - qz;
  const dist = Math.hypot(nx, ny, nz);
  if (dist < BR + TUBE && dist > 1e-6) {
    nx /= dist; ny /= dist; nz /= dist;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz;
    if (vn < 0) {
      const k = (1 + ball.bounce) * vn;
      b.vx -= k * nx; b.vy -= k * ny; b.vz -= k * nz;
      b.touched = true;
      if (vn < -.6) ev.push(["rim", clamp(-vn / 4, .2, 1)]);
    }
    const push = BR + TUBE - dist;
    b.x += nx * push; b.y += ny * push; b.z += nz * push;
  }
  // щит
  const boardZ = h.z + HOOP_R + .12;
  if (b.vz > 0 && b.z + BR > boardZ && b.z < boardZ && Math.abs(b.x - h.x) < .75 + BR * .5 && b.y > h.y - .15 && b.y < h.y + .85) {
    ev.push(["board", clamp(b.vz / 5, .3, 1)]);
    b.z = boardZ - BR; b.vz *= -ball.bounce; b.touched = true;
  }
  // влучання
  if (!b.scored && py >= h.y && b.y < h.y && Math.hypot(b.x - h.x, b.z - h.z) < R - .05) {
    b.scored = true; b.vx *= .25; b.vz *= .25; b.vy *= .55; ev.push(["score"]);
  }
  // підлога
  if (b.y < BR && b.vy < 0) {
    b.y = BR; ev.push(["floor", clamp(-b.vy / 7, .1, 1)]);
    b.vy *= -.6; b.vx *= .8; b.vz *= .8; b.after = b.after || .01;
  }
  return ev;
}

/* ---------- Гра на рекорд ---------- */
// складність росте разом із рахунком
function recordInfo(score) {
  return {
    record: true, need: Infinity, timed: false, spots: score >= 5, side: 0, moveY: 0,
    dist: 4.5 + Math.min(.8, score * .02),
    moveX: score < 15 ? 0 : Math.min(.45, .2 + (score - 15) * .015),
    speed: .9 + Math.min(.6, score * .01),
    wind: score < 30 ? 0 : Math.min(1, .4 + (score - 30) * .02),
  };
}

/* ---------- Ігровий процес ---------- */
let screen = "menu", toastTimer = 0, drag = null, shake = 0;
function toast(text, ms = 1100) {
  const el = $("toast");
  el.classList.add("hidden"); void el.offsetWidth;
  el.textContent = text; el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), ms);
}
function show(name) {
  screen = name; drag = null;
  if (name !== "game") $("toast").classList.add("hidden");
  for (const id of ["menu", "shop", "profile", "hall", "settings", "modal"]) $(id).classList.toggle("hidden", id !== name);
  $("hud").classList.toggle("hidden", name !== "game" && name !== "modal");
  if (tg && tg.BackButton) { try { name === "menu" ? tg.BackButton.hide() : tg.BackButton.show(); } catch (e) {} }
  refreshUI();
}
function modal(title, html, button, action) {
  $("mTitle").textContent = title; $("mText").innerHTML = html;
  $("mMain").textContent = button; $("mMain").onclick = () => { audioInit(); action(); };
  show("modal");
}
function prepareStage() {
  const s = P.stage, info = stageInfo(s), loc = locName(locIndex(s));
  if (info.spots) info.shots += 2;
  game = { stage: s, info, spot: Math.floor(Math.random() * SPOTS.length), label: "", dist: info.dist, made: 0, left: info.shots, time: info.time, streak: 0, wind: 0, ball: null, running: false };
  nextShot();
  const extra = [info.moveX && t("exMove"), info.side && t("exSide"), info.wind && t("exWind"), info.spots && t("exSpots")].filter(Boolean);
  modal(t("stageTitle", { s }),
    `📍 <b>${loc}</b><br>${t(info.timed ? "goalTime" : "goalShots", { n: info.need, t: info.timed ? info.time : info.shots })}<br>` +
    `${t("reward")}: <b>${info.reward}</b>${extra.length ? `<br><span class="muted">${extra.join(" · ")}</span>` : ""}` +
    `<br><span class="muted">${t("hint")}</span>`,
    t("start"), () => { show("game"); game.running = true; if ((s - 1) % 10 === 0 && s > 1) toast(t("newLoc") + "\n" + loc, 2000); });
}
function startRecord(fresh) {
  if (fresh || !P.run) { P.run = { score: 0, hearts: 3 }; save(); }
  const { score, hearts } = P.run;
  game = { record: true, stage: 1, score, hearts, info: recordInfo(score), made: 0, streak: 0, wind: 0, dist: 4.5, label: "", best: P.records.best, ball: null, running: true };
  nextShot(); show("game");
}
function nextRecordShot() {
  const i = game.info = recordInfo(game.score), k = game.score;
  let x0 = 0;
  game.dist = i.dist; game.label = "";
  if (i.spots && k % 3 === 2) { // кожен третій кидок збоку або здалеку
    const spot = SPOTS[Math.floor(k / 3) % SPOTS.length];
    x0 = spot.x; game.dist = i.dist + spot.d; game.label = spot.label;
  }
  // вітер залежить від рахунку, тож після продовження він той самий
  game.wind = i.wind ? (rnd(k + 5) * 2 - 1) * i.wind : 0;
  game.ball = newBall(x0);
  updateHud();
}
function endRecord() {
  game.running = false;
  const score = game.score, isNew = score > game.best;
  P.run = null; save(); haptic(isNew ? "success" : "error");
  if (isNew) { play("cheer", true); play("coin"); }
  modal(t(isNew ? "newRecord" : "gameOver"),
    `${t("scored")}: <b>${score}</b><br>${t("yourBest")}: <b>${P.records.best}</b>`, t("newGameT"), () => startRecord(true));
}
function nextShot() {
  if (game.record) return nextRecordShot();
  const i = game.info;
  let x0 = i.side ? (Math.random() * 2 - 1) * i.side : 0;
  game.dist = i.dist; game.label = "";
  if (i.spots) {
    const spot = SPOTS[game.spot++ % SPOTS.length];
    x0 = spot.x; game.dist = Math.min(7.2, i.dist + spot.d); game.label = spot.label;
  }
  game.wind = i.wind ? (Math.random() * 2 - 1) * i.wind : 0;
  game.ball = newBall(x0);
  updateHud();
}
function updateHud() {
  if (!game) return;
  const i = game.info, w = game.wind;
  if (game.record) {
    $("hudStage").textContent = t("hudRecord", { b: P.records.best });
    $("hudGoal").textContent = `🏀 ${game.score}  ·  ${"❤️".repeat(game.hearts)}${"🖤".repeat(3 - game.hearts)}`;
  } else {
  $("hudStage").textContent = t("hudStage", { s: game.stage, c: P.coins });
  $("hudGoal").textContent = `🏀 ${game.made}/${i.need}  ·  ${i.timed ? "⏱ " + Math.ceil(game.time) : t("shotsLeft") + ": " + game.left}`;
  }
  $("hudWind").textContent = [game.label && t(game.label), i.wind ? `${t("wind")} ${w < 0 ? "⬅" : "➡"} ${Math.abs(w).toFixed(1)}` : ""].filter(Boolean).join(" · ");
}
function shoot(dx, up) {
  const b = game.ball, ball = ballById(P.ball);
  const v = launchVelocity(dx, up, b.x, game.dist, game.wind, ball, clock);
  Object.assign(b, v, { flying: true });
  b.vx += (Math.random() - .5) * ball.scatter * 2;
  b.vz += (Math.random() - .5) * ball.scatter * 2;
  P.records.shots++;
  if (game.record) { // серце "в заставі", щоб вихід під час польоту не рятував від промаху
    P.run = { score: game.score, hearts: game.hearts - 1 }; save();
  } else if (!game.info.timed) game.left--;
  play("throw"); haptic("light"); updateHud();
}
function onScore() {
  const swish = !game.ball.touched;
  game.made++; game.streak++;
  P.records.made++;
  if (swish) P.records.swish++;
  P.records.streak = Math.max(P.records.streak, game.streak);
  if (game.record) {
    game.score++;
    P.records.best = Math.max(P.records.best, game.score);
    P.run = { score: game.score, hearts: game.hearts }; save();
  }
  const bravo = swish || !!game.label;
  play("swish"); play("crowd", bravo ? "bravo" : "goal"); haptic("success");
  toast(t(bravo ? "bravo" : "goal"), bravo ? 1500 : 1000);
  updateHud();
}
function finish(win) {
  game.running = false;
  const s = game.stage, info = game.info;
  if (win) {
    P.coins += info.reward; P.records.earned += info.reward; P.records.done++;
    if (s < 500) P.stage = s + 1;
    save(); play("cheer", true); play("coin"); haptic("success");
    const fresh = locIndex(s + 1) !== locIndex(s) && s < 500;
    modal(t(s === 500 ? "champion" : "win"),
      `🪙 +<b>${info.reward}</b> (${t("total")} ${P.coins})` + (fresh ? `<br>✨ ${t("newLoc")} <b>${locName(locIndex(s + 1))}</b>` : ""),
      t(s === 500 ? "again" : "next"), prepareStage);
  } else {
    save(); haptic("error");
    modal(t("lose"), t("loseText", { m: game.made, n: info.need }), t("retry"), prepareStage);
  }
}
function update(dt) {
  clock += dt;
  if (screen !== "game" || !game || !game.running) return;
  const i = game.info, b = game.ball, ball = ballById(P.ball);
  if (i.timed) {
    const before = Math.ceil(game.time);
    game.time = Math.max(0, game.time - dt);
    if (Math.ceil(game.time) !== before) updateHud();
    // м'яч, кинутий до сирени, долітає
    if (game.time === 0 && (!b.flying || b.after > 0 || b.t > 2.5)) return finish(game.made >= i.need);
  }
  if (!b.flying) return;
  for (let n = 0, h = dt / 8; n < 8; n++) {
    for (const [type, v] of stepBall(b, h, game.wind, ball, clock - dt + h * n)) {
      if (type === "score") onScore();
      else { play(type, v); if (type === "rim") { shake = v; haptic("medium"); } }
    }
  }
  if (ball.trail) { b.trail.push({ x: b.x, y: b.y, z: b.z }); if (b.trail.length > 14) b.trail.shift(); }
  if (b.after) b.after += dt;
  if (b.scored) b.done = (b.done || 0) + dt;
  if (game.made >= i.need && b.done > .5) return finish(true);
  if (b.done > .55 || b.after > .35 || b.t > 3.2 || b.z > game.dist + 2) {
    if (!b.scored) { game.streak = 0; play("crowd", "miss"); toast(t("miss"), 900); }
    if (game.record) {
      if (!b.scored && --game.hearts <= 0) return endRecord();
      return nextShot();
    }
    if (game.made >= i.need) return finish(true);
    if (!i.timed && game.left <= 0) return finish(false);
    if (i.timed && game.time === 0) return finish(false);
    nextShot();
  }
}

/* ---------- Малювання ---------- */
const cv = $("cv"), ctx = cv.getContext("2d");
let W = 0, H = 0, F = 0, HY = 0, camX = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  F = Math.min(W * 1.5, H * .82); HY = H * .47;
}
const pr = (x, y, z) => ({ x: W / 2 + F * (x - camX) / z, y: HY - F * (y - 2.3) / z, s: F / z });
function poly(pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function disc(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = c; ctx.fill(); }
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
const rnd = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };

function crowd(top, rows, excited) {
  const colors = ["#ef4444", "#3b82f6", "#facc15", "#22c55e", "#e5e7eb", "#a855f7"];
  for (let r = 0; r < rows; r++) {
    const y = top + r * 19;
    rect(0, y + 8, W, 12, r % 2 ? "#2b3150" : "#353c60");
    for (let x = (r % 2) * 9, i = r * 40; x < W + 10; x += 19, i++) {
      const j = excited ? Math.abs(Math.sin(clock * 9 + i)) * 7 : Math.sin(clock * 2 + i) * 1;
      disc(x, y - j, 5, "#e0ac82"); rect(x - 7, y + 4 - j, 14, 10, colors[i % 6]);
    }
  }
}
function buildings(base, color, windows, shift) {
  for (let i = -1; i < 9; i++) {
    const w = W / 6, x = i * w * .9 + shift, h = H * (.08 + rnd(i + 9) * .13);
    rect(x, base - h, w * .82, h, color);
    for (let a = 0; a < 3; a++) for (let c = 0; c < 6; c++)
      if (c * 18 + 14 < h && rnd(i * 31 + a * 7 + c) > .5) rect(x + 7 + a * w * .23, base - h + 8 + c * 18, 6, 8, windows);
  }
}
function scenery(loc, base) {
  const sh = -camX * 25, k = loc.scene;
  const excited = game && game.ball && game.ball.scored;
  if (k === "yard") {
    disc(W * .84, H * .14, 24, "#fef08a");
    for (let i = 0; i < 3; i++) { const x = (rnd(i) * W + clock * 6) % (W + 120) - 60, y = H * (.12 + i * .06); disc(x, y, 18, "#fff"); disc(x + 20, y + 4, 15, "#fff"); disc(x - 20, y + 5, 13, "#fff"); }
    buildings(base, "#c98b6b", "#e8f4ff", sh);
    for (let i = 0; i < 9; i++) disc(i * W / 8 + sh, base - 12, 22 + rnd(i) * 12, i % 2 ? "#3f8f46" : "#4ea853");
    for (let x = 0; x < W; x += 16) rect(x, base - 26, 3, 26, "#4b5563");
    rect(0, base - 28, W, 4, "#4b5563");
  } else if (k === "gym") {
    for (let i = 0; i < 4; i++) { const x = i * W / 4 + 14 + sh; rect(x, H * .1, W / 4 - 28, H * .11, "#bfe3ff"); rect(x + (W / 4 - 28) / 2 - 2, H * .1, 4, H * .11, "#8a7a55"); }
    crowd(base - 62, 3, excited);
  } else if (k === "evening") {
    buildings(base, "#1f1a36", "#fde68a", sh);
    for (const x of [W * .08 + sh, W * .92 + sh]) {
      const g = ctx.createRadialGradient(x, H * .18, 3, x, H * .18, 90);
      g.addColorStop(0, "rgba(255,237,160,.9)"); g.addColorStop(1, "rgba(255,237,160,0)");
      rect(x - 3, H * .18, 6, base - H * .18, "#111827"); disc(x, H * .18, 90, g); disc(x, H * .18, 10, "#fff7cc");
    }
  } else if (k === "arena") {
    for (let i = 0; i < 5; i++) {
      const x = W * (i + .5) / 5;
      poly([{ x: x - 5, y: 0 }, { x: x + 5, y: 0 }, { x: x + 55 + Math.sin(clock + i) * 30, y: base }, { x: x - 55 + Math.sin(clock + i) * 30, y: base }], "rgba(255,255,255,.07)");
      disc(x, H * .06, 7, "#fff");
    }
    crowd(base - 115, 6, excited);
  } else if (k === "beach") {
    disc(W * .2, H * .15, 28, "#fde047");
    rect(0, base - 50, W, 50, "#0ea5e9");
    for (let i = 0; i < 12; i++) rect((i * 47 + clock * 15) % W, base - 42 + (i % 4) * 10, 24, 2, "#bae6fd");
    for (const x of [W * .07 + sh, W * .9 + sh]) {
      poly([{ x, y: base }, { x: x + 9, y: base - 120 }], null, "#92400e", 8);
      for (let a = 0; a < 6; a++) { ctx.beginPath(); ctx.ellipse(x + 9 + Math.cos(a) * 22, base - 122 + Math.sin(a) * 12, 27, 7, a * .55, 0, 7); ctx.fillStyle = "#15803d"; ctx.fill(); }
    }
  } else if (k === "roof") {
    disc(W * .75, base - 120, 34, "#fdba74");
    buildings(base, "#4c3f77", "#fbcfe8", sh);
    buildings(base + 20, "#2a2450", "#fde68a", sh + 30);
    rect(0, base - 8, W, 8, "#94a3b8");
  } else if (k === "winter") {
    for (let i = 0; i < 9; i++) { const x = i * W / 8 + sh, h = 60 + rnd(i) * 60; poly([{ x: x - 25, y: base }, { x, y: base - h }, { x: x + 25, y: base }], "#2f6b57"); poly([{ x: x - 9, y: base - h * .64 }, { x, y: base - h }, { x: x + 9, y: base - h * .64 }], "#fff"); }
    for (let i = 0; i < 50; i++) disc((rnd(i) * W + Math.sin(clock + i) * 12 + W) % W, (rnd(i + 50) * H + clock * (20 + rnd(i) * 30)) % H, 2, "#fff");
  } else if (k === "neon") {
    for (let i = 0; i < 6; i++) { ctx.strokeStyle = i % 2 ? "#e879f9" : "#22d3ee"; ctx.lineWidth = 3; ctx.globalAlpha = .4 + .4 * Math.abs(Math.sin(clock * 2 + i)); ctx.strokeRect(W / 2 - 40 - i * 34, base - 190 - i * 22, 80 + i * 68, 190 + i * 22); }
    ctx.globalAlpha = 1;
    crowd(base - 42, 2, excited);
  } else if (k === "desert") {
    disc(W / 2 + sh, base - 90, 45, "#fff1b8");
    for (let i = 0; i < 4; i++) { const x = i * W / 3 + sh; poly([{ x: x - 90, y: base }, { x, y: base - 70 - rnd(i) * 50 }, { x: x + 90, y: base }], i % 2 ? "#b45f3a" : "#9a4a2c"); }
    for (const x of [W * .1 + sh, W * .88 + sh]) { rect(x, base - 65, 11, 65, "#166534"); rect(x - 17, base - 48, 17, 9, "#166534"); rect(x - 17, base - 62, 9, 20, "#166534"); rect(x + 11, base - 36, 17, 9, "#166534"); rect(x + 19, base - 52, 9, 22, "#166534"); }
  } else {
    for (let i = 0; i < 70; i++) disc(rnd(i) * W, rnd(i + 70) * base, rnd(i + 3) * 1.6 + .4, "#fff");
    disc(W * .78, H * .17, 38, "#2563eb"); disc(W * .76, H * .16, 15, "#22c55e");
    for (let i = 0; i < 6; i++) rect(i * W / 5 + sh, base - 60, 8, 60, "#64748b");
    rect(0, base - 62, W, 8, "#94a3b8");
  }
}
function drawCourt(loc) {
  const base = pr(0, 0, 12).y;
  const sky = ctx.createLinearGradient(0, 0, 0, base);
  sky.addColorStop(0, loc.sky[0]); sky.addColorStop(1, loc.sky[1]);
  rect(0, 0, W, base + 1, sky);
  scenery(loc, base);
  const fl = ctx.createLinearGradient(0, base, 0, H);
  fl.addColorStop(0, loc.floor[1]); fl.addColorStop(1, loc.floor[0]);
  rect(0, base, W, H - base, fl);
  if (loc.wood) for (let x = -8; x <= 8; x += .6) poly([pr(x, 0, 2), pr(x, 0, 12)], null, "rgba(60,30,5,.25)");
  const d = game ? game.dist : 4.6, f = (x, z) => pr(x, 0, z);
  poly([f(-1.3, d + .8), f(-1.3, d - 2), f(1.3, d - 2), f(1.3, d + .8)], "rgba(234,88,12,.22)");
  poly([f(-1.3, d + .8), f(-1.3, d - 2), f(1.3, d - 2), f(1.3, d + .8)], null, loc.line, 2);
  poly([f(-6, d + .8), f(6, d + .8)], null, loc.line, 2);
  const arc = [];
  for (let a = 0; a <= 32; a++) { const t = a / 32 * Math.PI * 2; arc.push(f(Math.cos(t) * .9, Math.max(1.7, d - 2 + Math.sin(t) * .9))); }
  poly(arc, null, loc.line, 2);
}
function drawBoard(h) {
  const z = h.z + HOOP_R + .12, q = (x, y, zz = z) => pr(h.x + x, h.y + y, zz);
  poly([pr(h.x, 0, z + .5), pr(h.x, h.y + .1, z + .5), q(0, .1)], null, "#374151", Math.max(5, F / z * .1));
  poly([q(-.75, -.15), q(.75, -.15), q(.75, .85), q(-.75, .85)], "rgba(235,245,255,.88)");
  poly([q(-.75, -.15), q(.75, -.15), q(.75, .85), q(-.75, .85), q(-.75, -.15)], null, "#dc2626", 4);
  poly([q(-.25, .03), q(.25, .03), q(.25, .42), q(-.25, .42), q(-.25, .03)], null, "#dc2626", 3);
}
function rimPoint(h, a, r, y) { return pr(h.x + Math.cos(a) * r, h.y + y, h.z + Math.sin(a) * r); }
// front = ближня до камери половина кільця
function drawHoop(h, front) {
  const R = HOOP_R + ballById(P.ball).rim, from = front ? Math.PI : 0, n = 7;
  const swing = game && game.ball && game.ball.scored ? Math.sin(clock * 30) * .025 : Math.sin(clock * 25) * shake * .02;
  ctx.globalAlpha = .9;
  for (let i = 0; i <= n; i++) {
    const a = from + i / n * Math.PI;
    for (const dir of [1, -1]) {
      const b = clamp(a + dir * Math.PI / n, from, from + Math.PI);
      poly([rimPoint(h, a, R, 0), rimPoint({ ...h, x: h.x + swing }, b, R * .78, -.18), rimPoint({ ...h, x: h.x + swing * 2 }, a, R * .6, -.4)], null, "#f8fafc", 1.5);
    }
  }
  ctx.globalAlpha = 1;
  const pts = [];
  for (let i = 0; i <= 24; i++) pts.push(rimPoint(h, from + i / 24 * Math.PI, R, 0));
  ctx.lineCap = "round";
  poly(pts, null, "#ea580c", Math.max(3, F / h.z * .04));
}
function drawBall(c, x, y, r, ball, spin) {
  const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, ball.c1); g.addColorStop(1, ball.c2);
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = g; c.fill(); c.clip();
  c.translate(x, y); c.rotate(-.25);
  c.strokeStyle = ball.seam; c.lineWidth = Math.max(1, r * .055);
  const off = Math.sin(spin) * r * .45;
  c.beginPath(); c.moveTo(-r, off); c.quadraticCurveTo(0, off + Math.cos(spin) * r * .35, r, off); c.stroke();
  c.beginPath(); c.moveTo(0, -r); c.lineTo(0, r); c.stroke();
  for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 1.25, 0, r * .9, 0, 7); c.stroke(); }
  if (ball.id === "galaxy") for (let i = 0; i < 12; i++) { c.fillStyle = "#fff"; c.fillRect((rnd(i) - .5) * r * 1.7, (rnd(i + 12) - .5) * r * 1.7, 2, 2); }
  c.restore();
}
function drawPreview() {
  const ball = ballById(P.ball), dx = drag.dx / W, up = -drag.dy / H;
  if (up < .04) return;
  const b = newBall(game.ball.x);
  Object.assign(b, launchVelocity(dx, up, b.x, game.dist, game.wind, ball, clock));
  // підказка коротшає на високих стадіях
  const time = FLIGHT * ball.preview * (1 - Math.min(.25, game.stage / 1600));
  for (let t = .07; t < time; t += .055) {
    const p = pr(b.x + b.vx * t + game.wind * t * t / 2, b.y + b.vy * t - G * t * t / 2, b.z + b.vz * t);
    ctx.globalAlpha = 1 - t / time * .7;
    disc(p.x, p.y, Math.max(2.5, p.s * .025), "#fff");
  }
  ctx.globalAlpha = 1;
  const power = clamp(up / .5, 0, 1);
  rect(W - 20, H * .55, 8, H * .3, "rgba(0,0,0,.45)");
  rect(W - 20, H * .85 - H * .3 * power, 8, H * .3 * power, "#fb923c");
  rect(W - 25, H * .85 - H * .3 * idealDrag(game.dist) / .5 - 1, 18, 3, "#4ade80");
}
function draw() {
  const s = game ? game.stage : P.stage;
  const b = game && screen !== "menu" ? game.ball : null;
  camX = b ? (b.flying ? camX : b.x * .75) : 0;
  const h = hoopAt(clock);
  drawCourt(LOCS[locIndex(s)]);
  drawBoard(h);
  drawHoop(h, false);
  const inFront = b && (b.z < h.z - HOOP_R * .7 || (b.y > h.y + BR && b.z < h.z));
  const paintBall = () => {
    if (!b) return;
    const ball = ballById(P.ball);
    const sh = pr(b.x, 0, b.z);
    ctx.beginPath(); ctx.ellipse(sh.x, sh.y, sh.s * BR, sh.s * BR * .3, 0, 0, 7); ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fill();
    b.trail.forEach((t, i) => { const p = pr(t.x, t.y, t.z); ctx.globalAlpha = i / 30; disc(p.x, p.y, p.s * BR * i / b.trail.length, ball.trail); });
    ctx.globalAlpha = 1;
    const p = pr(b.x, b.y, b.z);
    drawBall(ctx, p.x, p.y, p.s * BR, ball, b.spin);
  };
  if (!inFront) paintBall();
  drawHoop(h, true);
  if (inFront) paintBall();
  if (drag && b && !b.flying) drawPreview();
}

/* ---------- Керування ---------- */
function canShoot() { return screen === "game" && game && game.running && !game.ball.flying && !(game.info.timed && game.time === 0); }
cv.addEventListener("pointerdown", e => {
  audioInit();
  if (!canShoot()) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener("pointermove", e => {
  if (drag && e.pointerId === drag.id) { drag.dx = e.clientX - drag.x; drag.dy = e.clientY - drag.y; }
});
cv.addEventListener("pointerup", e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = (e.clientX - drag.x) / W, up = (drag.y - e.clientY) / H;
  drag = null;
  if (canShoot() && up > .08) shoot(dx, up);
});
cv.addEventListener("pointercancel", () => drag = null);

/* ---------- Екрани ---------- */
function applyLang() {
  document.documentElement.lang = P.lang;
  document.title = t("title") + " 3D";
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  $("langList").replaceChildren(...Object.entries(LANGS).map(([code, name]) => {
    const b = document.createElement("button");
    b.className = "btn" + (code === P.lang ? " on" : ""); b.textContent = name;
    b.onclick = () => { P.lang = code; save(); refreshUI(); };
    return b;
  }));
  setSync(syncState);
}
function refreshUI() {
  applyLang();
  $("menuName").innerHTML = `<b>${esc(shownName())}</b>${P.username ? " · @" + esc(P.username) : ""}`;
  $("menuInfo").textContent = t("menuInfo", { s: P.stage, c: P.coins, l: locName(locIndex(P.stage)) });
  $("sfxBtn").textContent = t(P.sfx ? "sfxOn" : "sfxOff");
  $("musicBtn").textContent = t(P.music ? "musicOn" : "musicOff");
  $("muteBtn").textContent = P.sfx || P.music ? "🔊" : "🔇";
  $("recBtn").textContent = P.run ? `${t("continueBtn")}\n🏀 ${P.run.score} · ❤️ ${P.run.hearts}` : t("recordBtn");
  $("newBtn").classList.toggle("hidden", !P.run);
  updateHud();
  if (screen === "shop") renderShop();
  if (screen === "profile") renderProfile();
}
function ballRow(ball, button) {
  const el = document.createElement("div");
  el.className = "item" + (P.ball === ball.id ? " active" : "");
  el.innerHTML = `<canvas width="124" height="124"></canvas><div class="info"><b>${ballText(ball.id)[0]}</b>${ballText(ball.id)[1]}<br>` +
    `${t("aim")} +${Math.round(ball.assist * 100)}% · ${t("guide")} ${Math.round(ball.preview * 100)}%</div>`;
  drawBall(el.querySelector("canvas").getContext("2d"), 62, 62, 58, ball, .4);
  const btn = document.createElement("button");
  btn.className = "btn";
  const owned = P.balls.includes(ball.id);
  btn.textContent = P.ball === ball.id ? t("active") : owned ? t("choose") : `🪙 ${ball.price}`;
  btn.disabled = P.ball === ball.id || (!owned && P.coins < ball.price);
  btn.onclick = () => {
    audioInit();
    if (!P.balls.includes(ball.id)) {
      if (P.coins < ball.price) return;
      P.coins -= ball.price; P.balls.push(ball.id); play("coin"); haptic("success");
    }
    P.ball = ball.id; save(); button();
  };
  el.appendChild(btn);
  return el;
}
function renderShop() {
  $("shopCoins").textContent = "🪙 " + P.coins;
  $("shopList").replaceChildren(...BALLS.map(b => ballRow(b, renderShop)));
}
function renderProfile() {
  const r = P.records, acc = r.shots ? Math.round(r.made / r.shots * 100) : 0;
  const rows = [["Telegram ID", P.id], [t("stage"), P.stage + " / 500"], [t("location"), locName(locIndex(P.stage))], [t("coins"), P.coins],
    [t("done"), r.done], [t("madeShots"), `${r.made} / ${r.shots}`], [t("accuracy"), acc + "%"], [t("streak"), r.streak],
    [t("swish"), r.swish], [t("best"), r.best], [t("earned"), r.earned]];
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<b>${esc(shownName())}</b>` + rows.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${esc(v)}</b></div>`).join("");
  const title = document.createElement("h2");
  title.textContent = t("myBalls");
  $("profileBody").replaceChildren(card, title, ...BALLS.filter(b => P.balls.includes(b.id)).map(b => ballRow(b, renderProfile)));
}
function toMenu() { game = null; show("menu"); }
const ACTIONS = {
  play: prepareStage,
  record: () => startRecord(false),
  newrec: () => modal(t("newGameQ"), t("erase", { n: P.run ? P.run.score : 0 }), t("startOver"), () => startRecord(true)),
  hall: () => { show("hall"); renderHall(); },
  settings: () => show("settings"),
  shop: () => show("shop"),
  profile: () => show("profile"),
  menu: toMenu,
  quit: toMenu,
  sfx: () => { P.sfx = !P.sfx; save(); refreshUI(); },
  music: () => { P.music = !P.music; save(); musicSync(); refreshUI(); },
  mute: () => { const on = !(P.sfx || P.music); P.sfx = P.music = on; save(); musicSync(); refreshUI(); },
};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (el) { audioInit(); ACTIONS[el.dataset.act](); }
});

/* ---------- Старт ---------- */
if (tg) {
  try {
    tg.ready(); tg.expand();
    if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
    tg.BackButton.onClick(toMenu);
    const inset = () => document.documentElement.style.setProperty("--top",
      (((tg.safeAreaInset || {}).top || 0) + ((tg.contentSafeAreaInset || {}).top || 0)) + "px");
    inset(); tg.onEvent("safeAreaChanged", inset); tg.onEvent("contentSafeAreaChanged", inset);
  } catch (e) {}
}
window.addEventListener("resize", resize);
resize();
show("menu");
sync();
let last = performance.now();
function loop(now) {
  const dt = Math.min(.033, Math.max(0, (now - last) / 1000));
  last = now;
  shake = Math.max(0, shake - dt * 2);
  update(dt); draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
