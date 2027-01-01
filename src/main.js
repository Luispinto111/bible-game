import "./styles.css";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { BUILTIN_QUESTIONS, CATEGORIES } from "./questions.js";
import { QUESTIONS_PT } from "./questions-pt.js";
import { QUESTIONS_ES } from "./questions-es.js";
import { QUESTIONS_FR } from "./questions-fr.js";
import { LANGUAGES, UI_STRINGS } from "./i18n.js";

// ==================== LOCAL BUNDLED NATURE & CLOUD SCENES (8) ====================
const NATURE_SCENES = [
  { name: "Sunrise Clouds",  src: "./images/sunrise-clouds.webp" },
  { name: "Golden Dusk",     src: "./images/golden-dusk.webp" },
  { name: "Alpine Meadow",   src: "./images/alpine-meadow.webp" },
  { name: "Misty Peaks",     src: "./images/misty-peaks.webp" },
  { name: "Mirror Lake",     src: "./images/mirror-lake.webp" },
  { name: "Coastal Horizon", src: "./images/coastal-horizon.webp" },
  { name: "Morning Shore",   src: "./images/morning-shore.webp" },
  { name: "Rainbow Valley",  src: "./images/rainbow-valley.webp" }
];

const QUESTION_BANKS = {
  en: BUILTIN_QUESTIONS,
  pt: QUESTIONS_PT,
  es: QUESTIONS_ES,
  fr: QUESTIONS_FR
};

const DIFF_POINTS = { easy: 10, medium: 15, hard: 20 };

// ==================== STORAGE KEYS ====================
const STORAGE_LANG = "bible_game_language_v1";
const STORAGE_CUSTOM = "bible_game_custom_questions_v1";
const STORAGE_SAVED = "bible_game_saved_ids_v1";
const STORAGE_BEST = "bible_game_solo_best_streak_v1";
const STORAGE_DAILY = "bible_game_daily_state_v1";
const STORAGE_SOUND = "bible_game_sound_enabled_v1";
const STORAGE_HAPTICS = "bible_game_haptics_enabled_v1";
const STORAGE_AUTO_SCENE = "bible_game_auto_scene_v1";

// ==================== STATE ====================
const state = {
  lang: "en",
  mode: "shuffle", // 'shuffle' | 'tf' | 'mix' | 'daily' | 'saved'
  daily: { lastDate: "", streak: 0 },
  selectedTopics: new Set(CATEGORIES.map(c => c.id)),
  diff: "all",
  styleOverride: "all",
  timerOn: false,
  soundEnabled: true,
  hapticsEnabled: true,
  autoScene: true,
  sceneIndex: -1,
  activeLayer: "a",

  customQuestions: [],
  savedIds: new Set(),
  deck: [],
  deckIdx: 0,
  answered: false,
  cluesShown: 1,

  score: 0,
  streak: 0,
  bestStreak: 0,
  correctCount: 0,
  attemptCount: 0,
  history: [],

  timerRemaining: 15,
  timerInterval: null
};

const $ = id => document.getElementById(id);
const t = () => UI_STRINGS[state.lang] || UI_STRINGS.en;

function currentBank() {
  return QUESTION_BANKS[state.lang] || BUILTIN_QUESTIONS;
}

function allCardsAcrossLanguages() {
  return [
    ...BUILTIN_QUESTIONS,
    ...QUESTIONS_PT,
    ...QUESTIONS_ES,
    ...QUESTIONS_FR,
    ...state.customQuestions
  ];
}

function detectDefaultLanguage() {
  const nav = (navigator.language || "en").slice(0, 2).toLowerCase();
  return QUESTION_BANKS[nav] ? nav : "en";
}

// ==================== NATIVE CAPACITOR HELPERS ====================
const isNative = Capacitor.isNativePlatform();

async function initNativeChrome() {
  if (!isNative) return;
  try {
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: prefersDark ? Style.Dark : Style.Light });
    window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener("change", e => {
      StatusBar.setStyle({ style: e.matches ? Style.Dark : Style.Light }).catch(() => {});
    });
  } catch {}
  try {
    setTimeout(() => { SplashScreen.hide({ fadeOutDuration: 350 }).catch(() => {}); }, 250);
  } catch {}
}

function haptic(kind) {
  if (!state.hapticsEnabled || !isNative) return;
  try {
    if (kind === "light") Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    else if (kind === "medium") Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    else if (kind === "success") Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    else if (kind === "error") Haptics.notification({ type: NotificationType.Error }).catch(() => {});
  } catch {}
}

// ==================== PERSISTENCE ====================
function loadStorage() {
  try {
    const savedLang = localStorage.getItem(STORAGE_LANG);
    state.lang = savedLang && QUESTION_BANKS[savedLang] ? savedLang : detectDefaultLanguage();
  } catch {
    state.lang = "en";
  }
  try {
    const rawC = localStorage.getItem(STORAGE_CUSTOM) || localStorage.getItem("selah_custom_questions_v1");
    if (rawC) state.customQuestions = JSON.parse(rawC) || [];
  } catch {}
  try {
    const rawS = localStorage.getItem(STORAGE_SAVED);
    if (rawS) state.savedIds = new Set(JSON.parse(rawS) || []);
  } catch {}
  try {
    const b = localStorage.getItem(STORAGE_BEST);
    if (b) state.bestStreak = Number(b) || 0;
  } catch {}
  try {
    const d = localStorage.getItem(STORAGE_DAILY);
    if (d) state.daily = JSON.parse(d) || { lastDate: "", streak: 0 };
  } catch {}
  try {
    const s = localStorage.getItem(STORAGE_SOUND);
    if (s !== null) state.soundEnabled = s === "true";
  } catch {}
  try {
    const h = localStorage.getItem(STORAGE_HAPTICS);
    if (h !== null) state.hapticsEnabled = h === "true";
  } catch {}
  try {
    const a = localStorage.getItem(STORAGE_AUTO_SCENE);
    if (a !== null) state.autoScene = a === "true";
  } catch {}
}

function saveLang() {
  try { localStorage.setItem(STORAGE_LANG, state.lang); } catch {}
}
function saveCustom() {
  try { localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(state.customQuestions)); } catch {}
  updateCustomBadge();
}
function saveBookmarks() {
  try { localStorage.setItem(STORAGE_SAVED, JSON.stringify([...state.savedIds])); } catch {}
  updateSavedBadge();
}
function saveBest() {
  try { localStorage.setItem(STORAGE_BEST, String(state.bestStreak)); } catch {}
}
function saveDaily() {
  try { localStorage.setItem(STORAGE_DAILY, JSON.stringify(state.daily)); } catch {}
  updateDailyUI();
}
function saveSound() {
  try { localStorage.setItem(STORAGE_SOUND, String(state.soundEnabled)); } catch {}
}
function saveHaptics() {
  try { localStorage.setItem(STORAGE_HAPTICS, String(state.hapticsEnabled)); } catch {}
}
function saveAutoScene() {
  try { localStorage.setItem(STORAGE_AUTO_SCENE, String(state.autoScene)); } catch {}
}

function dateKey(offsetDays = 0) {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDailyCard() {
  const bank = currentBank();
  const key = dateKey(0);
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash << 5) - hash) + key.charCodeAt(i);
    hash |= 0;
  }
  return bank[Math.abs(hash) % bank.length];
}

function updateDailyUI() {
  const str = t();
  const doneToday = state.daily.lastDate === dateKey(0);
  const dot = $("daily-done-dot");
  if (dot) dot.classList.toggle("hidden", !doneToday);
  const badge = $("daily-streak-badge");
  if (badge) {
    const show = state.mode === "daily" || state.daily.streak > 0;
    badge.classList.toggle("hidden", !show);
    badge.textContent = str.dailyBadge(state.daily.streak, doneToday);
  }
}

// ==================== WEB AUDIO SFX ====================
let audioCtx = null;
function getAudioCtx() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playTone(freq, duration = 0.14, type = "sine", delay = 0, vol = 0.075) {
  if (!state.soundEnabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + delay + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay);
  osc.stop(ctx.currentTime + delay + duration + 0.02);
}

const sfx = {
  correct() { playTone(523.25, 0.12, "triangle", 0, 0.085); playTone(659.25, 0.14, "triangle", 0.08, 0.085); playTone(783.99, 0.2, "triangle", 0.16, 0.085); },
  wrong()   { playTone(260, 0.16, "sawtooth", 0, 0.036); playTone(215, 0.22, "sawtooth", 0.1, 0.036); },
  shuffle() { playTone(380, 0.05, "sine", 0, 0.03); playTone(460, 0.05, "sine", 0.06, 0.03); playTone(560, 0.06, "sine", 0.12, 0.035); },
  click()   { playTone(460, 0.05, "sine", 0, 0.03); },
  tick()    { playTone(880, 0.04, "sine", 0, 0.02); },
  fanfare() {
    playTone(523.25, 0.15, "triangle", 0, 0.085);
    playTone(659.25, 0.15, "triangle", 0.11, 0.085);
    playTone(783.99, 0.18, "triangle", 0.22, 0.085);
    playTone(1046.5, 0.36, "triangle", 0.33, 0.1);
  }
};

// ==================== CONFETTI ====================
function launchConfetti() {
  const canvas = $("confetti-canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const styles = getComputedStyle(document.documentElement);
  const colors = [1, 2, 3, 4, 5, 6].map(i => styles.getPropertyValue(`--chart-${i}`).trim() || "#d97706");
  const pieces = Array.from({ length: 70 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * 120,
    w: 6 + Math.random() * 5,
    h: 4 + Math.random() * 5,
    vx: (Math.random() - 0.5) * 3.4,
    vy: 2.5 + Math.random() * 3.2,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.2,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));
  let frames = 0;
  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.rot += p.vrot;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, 1 - frames / 150);
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    frames++;
    if (frames < 160) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  requestAnimationFrame(frame);
}

// ==================== NATURE & CLOUD BACKDROPS ====================
function preloadScenes() {
  NATURE_SCENES.forEach(s => {
    const img = new Image();
    img.src = s.src;
  });
}

function pickRandomSceneIndex(exclude = -1) {
  if (NATURE_SCENES.length <= 1) return 0;
  let n = Math.floor(Math.random() * NATURE_SCENES.length);
  if (n === exclude) n = (n + 1 + Math.floor(Math.random() * (NATURE_SCENES.length - 1))) % NATURE_SCENES.length;
  return n;
}

function applyScene(idx, instant = false) {
  state.sceneIndex = idx;
  const scene = NATURE_SCENES[idx];
  const nextId = state.activeLayer === "a" ? "bg-layer-b" : "bg-layer-a";
  const prevId = state.activeLayer === "a" ? "bg-layer-a" : "bg-layer-b";
  const nextEl = $(nextId), prevEl = $(prevId);
  nextEl.style.backgroundImage = `url("${scene.src}")`;
  if (instant) {
    nextEl.style.transition = "none";
    nextEl.classList.add("visible");
    prevEl.classList.remove("visible");
    void nextEl.offsetWidth;
    nextEl.style.transition = "";
  } else {
    requestAnimationFrame(() => {
      nextEl.classList.add("visible");
      prevEl.classList.remove("visible");
    });
  }
  state.activeLayer = nextId === "bg-layer-a" ? "a" : "b";
  $("scene-caption").textContent = t().scenes[scene.name] || scene.name;
}

function switchRandomScene(force = false) {
  if (!force && !state.autoScene) return;
  applyScene(pickRandomSceneIndex(state.sceneIndex), false);
}

function updateAutoSceneUI() {
  $("auto-scene-dot").style.background = state.autoScene ? "var(--success)" : "var(--muted-foreground)";
}

// ==================== HELPERS ====================
function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let toastTimer = null;
function showToast(msg, colorVar = "var(--success)") {
  const el = $("toast");
  $("toast-text").textContent = msg;
  $("toast-dot").style.backgroundColor = colorVar;
  el.style.opacity = "1";
  el.style.transform = "translate(-50%, 0)";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translate(-50%, 6px)";
  }, 2000);
}

function diffStyle(diff) {
  if (diff === "easy") return "background: color-mix(in srgb, var(--success) 16%, transparent); color: var(--success);";
  if (diff === "medium") return "background: color-mix(in srgb, var(--warning) 18%, transparent); color: var(--warning);";
  return "background: color-mix(in srgb, var(--error) 16%, transparent); color: var(--error);";
}

function diffLabel(diff) {
  const str = t();
  if (diff === "easy") return str.diffEasy;
  if (diff === "medium") return str.diffMedium;
  return str.diffHard;
}

function updateSoundIcon() {
  $("icon-sound-on").classList.toggle("hidden", !state.soundEnabled);
  $("icon-sound-off").classList.toggle("hidden", state.soundEnabled);
}

function updateCustomBadge() {
  const n = state.customQuestions.length;
  $("custom-count-badge").textContent = String(n);
  $("custom-count-badge").classList.toggle("hidden", n === 0);
}

function updateSavedBadge() {
  const n = state.savedIds.size;
  $("saved-count-badge").textContent = `(${n})`;
  $("saved-count-badge").classList.toggle("hidden", n === 0);
}

function updateBookmarkIcon(cardId) {
  const icon = $("icon-bookmark");
  const isSaved = cardId && state.savedIds.has(cardId);
  icon.setAttribute("fill", isSaved ? "currentColor" : "none");
  $("btn-card-save").style.color = isSaved ? "var(--primary)" : "";
}

function updateStatsUI() {
  $("stat-score").textContent = String(state.score);
  $("stat-streak").textContent = String(state.streak);
  $("stat-best").textContent = String(state.bestStreak);
  $("stat-accuracy").textContent = state.attemptCount > 0 ? `${Math.round((state.correctCount / state.attemptCount) * 100)}%` : "—";
}

// ==================== LANGUAGE PICKER & LIVE TRANSLATION ====================
function setText(el, val) {
  if (el) el.textContent = val;
}

function applyLanguageUI() {
  const str = t();
  const langObj = LANGUAGES.find(l => l.code === state.lang) || LANGUAGES[0];
  document.documentElement.lang = state.lang;

  // Header
  setText($("lang-code-label"), langObj.short);
  setText($("btn-home").querySelector(".font-serif-display"), str.appName);
  setText($("btn-home").querySelector(".text-xs"), str.appTagline);
  setText($("btn-open-filters").querySelector("span"), str.topics);
  setText($("btn-open-custom").querySelector("span"), str.myCards);

  // Mode Tabs
  const tabMap = { shuffle: str.tabShuffle, tf: str.tabTF, mix: str.tabAll, daily: str.tabDaily, saved: str.tabSaved };
  document.querySelectorAll("button[data-mode]").forEach(btn => {
    const mode = btn.dataset.mode;
    const span = btn.querySelector("span");
    if (span) span.textContent = tabMap[mode];
    else {
      // Preserve svg icon, replace trailing text node
      const svg = btn.querySelector("svg");
      btn.textContent = "";
      if (svg) btn.appendChild(svg);
      btn.appendChild(document.createTextNode(" " + tabMap[mode]));
    }
  });

  // Stats Bar labels
  const statLabels = [str.statScore, str.statStreak, str.statBest, str.statAccuracy];
  ["stat-score", "stat-streak", "stat-best", "stat-accuracy"].forEach((id, i) => {
    const lbl = $(id)?.nextElementSibling;
    if (lbl) lbl.textContent = statLabels[i];
  });

  // Filters drawer labels
  const drawer = $("filters-drawer");
  if (drawer) {
    const headers = drawer.querySelectorAll(".uppercase");
    if (headers[0]) headers[0].textContent = str.topics;
    if (headers[1]) headers[1].textContent = str.difficulty;
    if (headers[2]) headers[2].textContent = str.cardMix;
    setText($("btn-all-topics"), str.selectAll);
    setText($("btn-reset-stats"), str.resetScore);
    setText($("btn-close-filters"), str.done);
    const diffBtns = $("filter-diff").querySelectorAll("button");
    const dLabels = { all: str.diffAll, easy: str.diffEasy, medium: str.diffMedium, hard: str.diffHard };
    diffBtns.forEach(b => { b.textContent = dLabels[b.dataset.value]; });
    const styleBtns = $("filter-style").querySelectorAll("button");
    const sLabels = { tf: str.types.tf, mcq: str.types.mcq, whoami: str.types.whoami, all: str.mixMixed };
    styleBtns.forEach(b => { b.textContent = sLabels[b.dataset.value]; });
    const timerSpan = $("toggle-timer")?.nextElementSibling;
    const hapticsSpan = $("toggle-haptics")?.nextElementSibling;
    if (timerSpan) timerSpan.textContent = str.timerLabel;
    if (hapticsSpan) hapticsSpan.textContent = str.hapticsLabel;
  }

  // Play controls
  const shufBtn = $("btn-shuffle-deck");
  if (shufBtn) {
    const svg = shufBtn.querySelector("svg");
    shufBtn.textContent = "";
    if (svg) shufBtn.appendChild(svg);
    shufBtn.appendChild(document.createTextNode(" " + str.shuffleDeck));
  }
  setText($("btn-hint"), str.hint);
  setText($("btn-flip"), str.flipAnswer);
  setText($("btn-finish-session"), str.home);
  setText($("btn-summary-mobile"), str.home);
  setText($("btn-next-card").querySelector("span"), str.nextCard);
  setText($("btn-prev-card"), str.previous);
  setText($("btn-draw-random"), str.randomCard);
  setText($("btn-next-clue"), str.revealNextClue);

  // Scene pill
  if (state.sceneIndex >= 0 && NATURE_SCENES[state.sceneIndex]) {
    setText($("scene-caption"), str.scenes[NATURE_SCENES[state.sceneIndex].name] || NATURE_SCENES[state.sceneIndex].name);
  }
  const autoLbl = $("btn-auto-scene")?.querySelector("span:last-child");
  if (autoLbl) autoLbl.textContent = str.autoLabel;

  // Summary / Home view
  const sumSec = $("view-summary");
  if (sumSec) {
    setText(sumSec.querySelector(".uppercase"), str.home);
    const sLbls = [str.summaryPoints, str.summaryCorrect, str.summaryBest, str.summaryAcc];
    ["sum-score", "sum-correct", "sum-best", "sum-acc"].forEach((id, i) => {
      const next = $(id)?.nextElementSibling;
      if (next) next.textContent = sLbls[i];
    });
    setText($("btn-sum-reshuffle"), str.summaryReshuffle);
    setText($("btn-sum-continue"), str.summaryBack);
    const revHeader = $("sum-review-wrap")?.querySelector(".font-semibold");
    if (revHeader) revHeader.textContent = str.cardsPlayed;
  }

  // Custom modal
  const cm = $("modal-custom");
  if (cm) {
    setText(cm.querySelector("h2"), str.customTitle);
    setText(cm.querySelector("p"), str.customSubtitle);
    $("cf-prompt").placeholder = str.customPlaceholder;
    $("cf-scripture").placeholder = str.customRefPlaceholder;
    $("cf-explanation").placeholder = str.customExpPlaceholder;
    const cfType = $("cf-type");
    if (cfType.options.length >= 2) {
      cfType.options[0].textContent = str.types.tf;
      cfType.options[1].textContent = str.types.mcq;
    }
    const cfCat = $("cf-cat");
    CATEGORIES.forEach((c, i) => { if (cfCat.options[i]) cfCat.options[i].textContent = str.cats[c.id]; });
    const cfDiff = $("cf-diff");
    if (cfDiff.options.length >= 3) {
      cfDiff.options[0].textContent = str.diffEasy;
      cfDiff.options[1].textContent = str.diffMedium;
      cfDiff.options[2].textContent = str.diffHard;
    }
    const tfWrap = $("cf-tf-wrap");
    const spans = tfWrap.querySelectorAll("span");
    if (spans[0]) spans[0].textContent = str.customCorrectAnswer;
    const labels = tfWrap.querySelectorAll("label");
    if (labels[0]) { const inp = labels[0].querySelector("input"); labels[0].textContent = ""; labels[0].appendChild(inp); labels[0].appendChild(document.createTextNode(" " + str.trueLabel)); }
    if (labels[1]) { const inp = labels[1].querySelector("input"); labels[1].textContent = ""; labels[1].appendChild(inp); labels[1].appendChild(document.createTextNode(" " + str.falseLabel)); }
    setText(cm.querySelector('button[type="submit"]'), str.customAdd);
    setText($("btn-export-custom"), str.exportJson);
    const impLbl = $("input-import-custom")?.parentElement;
    if (impLbl) {
      const inp = $("input-import-custom");
      impLbl.textContent = str.importJson + " ";
      impLbl.appendChild(inp);
    }
  }

  // Language modal header
  setText($("lang-modal-title"), str.chooseLanguageTitle);
  setText($("lang-modal-subtitle"), str.chooseLanguageSubtitle);

  updateDailyUI();
  renderTopicChips();
}

function renderLanguageModal() {
  const list = $("lang-options-list");
  list.innerHTML = LANGUAGES.map(l => {
    const active = state.lang === l.code;
    return `
      <button type="button" data-pick-lang="${l.code}"
        class="w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl text-left cursor-pointer transition-all ${active ? "ring-2 ring-[var(--primary)]" : ""}"
        style="background: ${active ? "color-mix(in srgb, var(--primary) 11%, var(--card))" : "color-mix(in srgb, var(--card) 72%, color-mix(in srgb, var(--foreground) 4%, transparent))"}; border: 1px solid color-mix(in srgb, var(--foreground) 11%, var(--border));">
        <div class="flex items-center gap-3 min-w-0">
          <span class="text-2xl shrink-0" aria-hidden="true">${l.flag}</span>
          <div class="min-w-0">
            <div class="font-semibold text-sm text-[var(--foreground)]">${escapeHtml(l.nativeName)}</div>
            <div class="text-xs text-[var(--muted-foreground)]">${escapeHtml(l.subtitle)}</div>
          </div>
        </div>
        ${active
          ? `<span class="text-xs font-bold px-2 py-0.5 rounded-full" style="background: var(--primary); color: var(--primary-foreground);">✓</span>`
          : `<span class="text-xs font-semibold pill-muted px-2 py-0.5 rounded-full">${l.short}</span>`
        }
      </button>
    `;
  }).join("");

  list.querySelectorAll("button[data-pick-lang]").forEach(btn => {
    btn.addEventListener("click", () => {
      const code = btn.dataset.pickLang;
      if (code === state.lang) {
        $("modal-lang").classList.add("hidden");
        return;
      }
      state.lang = code;
      saveLang();
      haptic("light");
      sfx.click();
      applyLanguageUI();
      rebuildDeck(true);
      $("modal-lang").classList.add("hidden");
      const obj = LANGUAGES.find(l => l.code === code);
      showToast(t().langChanged(obj ? obj.nativeName : code));
    });
  });
}

// ==================== POOL & DECK ====================
function buildPool() {
  if (state.mode === "daily") {
    return [getDailyCard()];
  }
  if (state.mode === "saved") {
    return allCardsAcrossLanguages().filter(q => state.savedIds.has(q.id));
  }
  const all = [...currentBank(), ...state.customQuestions];
  return all.filter(q => {
    if (!state.selectedTopics.has(q.cat)) return false;
    if (state.diff !== "all" && q.diff !== state.diff) return false;
    if (state.mode === "tf") return q.type === "tf";
    if (state.styleOverride !== "all" && q.type !== state.styleOverride) return false;
    return true;
  });
}

function buildShuffledDeck() {
  const pool = buildPool();
  if (state.mode === "shuffle" && state.styleOverride === "all") {
    const tf = shuffle(pool.filter(q => q.type === "tf"));
    const other = shuffle(pool.filter(q => q.type !== "tf"));
    const out = [];
    let i = 0, j = 0;
    while (i < tf.length || j < other.length) {
      if (i < tf.length) out.push(tf[i++]);
      if (i < tf.length && Math.random() < 0.35) out.push(tf[i++]);
      if (j < other.length) out.push(other[j++]);
    }
    return out;
  }
  return shuffle(pool);
}

function rebuildDeck(animateShuffle = false) {
  state.deck = buildShuffledDeck();
  state.deckIdx = 0;
  if (animateShuffle) triggerShuffleAnimation();
  renderCard(false);
}

function triggerShuffleAnimation() {
  sfx.shuffle();
  haptic("medium");
  const stack = $("card-stack");
  const card = $("active-card");
  stack.classList.remove("shuffling");
  card.classList.remove("shuffling");
  void card.offsetWidth;
  stack.classList.add("shuffling");
  card.classList.add("shuffling");
  setTimeout(() => {
    stack.classList.remove("shuffling");
    card.classList.remove("shuffling");
  }, 480);
}

// ==================== TIMER ====================
function clearTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function startTimerIfEnabled() {
  clearTimer();
  const pill = $("timer-pill");
  const wrap = $("timer-bar-wrap");
  if (!state.timerOn || state.answered || !state.deck.length) {
    pill.classList.add("hidden");
    wrap.classList.add("hidden");
    return;
  }
  state.timerRemaining = 15;
  pill.classList.remove("hidden");
  wrap.classList.remove("hidden");
  renderTimer();
  state.timerInterval = setInterval(() => {
    if (state.answered) { clearTimer(); return; }
    state.timerRemaining = Math.max(0, state.timerRemaining - 0.2);
    renderTimer();
    if (state.timerRemaining > 0 && state.timerRemaining <= 5 && Math.abs(state.timerRemaining - Math.round(state.timerRemaining)) < 0.11) {
      sfx.tick();
    }
    if (state.timerRemaining <= 0) {
      clearTimer();
      handleAnswer(-1, t().timesUp);
    }
  }, 200);
}

function renderTimer() {
  const pct = Math.max(0, (state.timerRemaining / 15) * 100);
  $("timer-pill").textContent = `${Math.ceil(state.timerRemaining)}s`;
  const bar = $("timer-bar");
  bar.style.width = `${pct}%`;
  bar.style.backgroundColor = pct > 45 ? "var(--success)" : pct > 20 ? "var(--warning)" : "var(--error)";
}

// ==================== CARD RENDERER ====================
function showView(view) {
  clearTimer();
  $("view-play").classList.toggle("hidden", view !== "play");
  $("view-summary").classList.toggle("hidden", view !== "summary");
}

function renderCard(rotateScene = true) {
  const str = t();
  showView("play");
  clearTimer();
  state.answered = false;
  state.cluesShown = 1;

  if (!state.deck.length) {
    $("card-counter").textContent = str.noCards;
    $("c-category").textContent = state.mode === "saved" ? str.tabSaved : str.topics;
    $("c-type").textContent = "—";
    $("c-diff").textContent = "—";
    $("c-prompt").textContent = state.mode === "saved" ? str.savedEmpty : str.filterEmpty;
    $("c-answers").innerHTML = "";
    $("c-clues-wrap").classList.add("hidden");
    $("c-hint-box").classList.add("hidden");
    $("c-feedback").classList.add("hidden");
    $("btn-hint").classList.add("hidden");
    $("btn-flip").classList.add("hidden");
    $("deck-progress-wrap")?.classList.add("hidden");
    updateBookmarkIcon(null);
    return;
  }

  if (rotateScene) switchRandomScene(false);

  const q = state.deck[state.deckIdx];
  $("card-counter").textContent = state.mode === "daily"
    ? str.dailyCardHeader(dateKey(0))
    : str.cardOf(state.deckIdx + 1, state.deck.length);

  const pbar = $("deck-progress-bar");
  const pwrap = $("deck-progress-wrap");
  if (pbar && pwrap) {
    pwrap.classList.toggle("hidden", state.mode === "daily");
    pbar.style.width = `${Math.max(2, ((state.deckIdx + 1) / state.deck.length) * 100)}%`;
  }
  updateDailyUI();

  $("c-category").textContent = str.cats[q.cat] || q.cat;
  $("c-type").textContent = str.types[q.type] || q.type;
  const diffEl = $("c-diff");
  diffEl.textContent = diffLabel(q.diff);
  diffEl.setAttribute("style", diffStyle(q.diff));
  updateBookmarkIcon(q.id);

  const card = $("active-card");
  card.classList.remove("animate-draw");
  void card.offsetWidth;
  card.classList.add("animate-draw");

  $("c-prompt").textContent = q.prompt;
  $("c-hint-box").classList.add("hidden");
  $("c-feedback").classList.add("hidden");
  $("btn-hint").classList.remove("hidden");
  $("btn-flip").classList.remove("hidden");

  const cluesWrap = $("c-clues-wrap");
  if (q.type === "whoami" && q.clues && q.clues.length) {
    cluesWrap.classList.remove("hidden");
    renderClues(q);
  } else {
    cluesWrap.classList.add("hidden");
  }

  const ans = $("c-answers");
  if (q.type === "tf") {
    ans.className = "grid grid-cols-2 gap-3 sm:gap-4 max-w-md mx-auto";
    ans.innerHTML = `
      <button type="button" data-ans-idx="0" class="tf-btn tf-btn-true rounded-2xl py-5 px-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--success);"><polyline points="20 6 9 17 4 12"/></svg>
        <span class="font-serif-display text-xl font-bold">${escapeHtml(q.options[0] || str.trueLabel)}</span>
      </button>
      <button type="button" data-ans-idx="1" class="tf-btn tf-btn-false rounded-2xl py-5 px-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color: var(--error);"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        <span class="font-serif-display text-xl font-bold">${escapeHtml(q.options[1] || str.falseLabel)}</span>
      </button>
    `;
  } else {
    const letters = ["A", "B", "C", "D"];
    ans.className = "grid grid-cols-1 sm:grid-cols-2 gap-2.5";
    ans.innerHTML = q.options.map((opt, idx) => `
      <button type="button" data-ans-idx="${idx}" class="option-btn rounded-xl p-3.5 sm:p-4 text-left flex items-center gap-3 cursor-pointer">
        <span class="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-xs font-bold pill-muted">${letters[idx]}</span>
        <span class="text-sm sm:text-base font-medium leading-snug">${escapeHtml(opt)}</span>
      </button>
    `).join("");
  }

  ans.querySelectorAll("button[data-ans-idx]").forEach(btn => {
    btn.addEventListener("click", () => handleAnswer(Number(btn.dataset.ansIdx)));
  });

  startTimerIfEnabled();
}

function renderClues(q) {
  const str = t();
  $("c-clues-list").innerHTML = q.clues.slice(0, state.cluesShown).map((cl, i) => `
    <li class="px-3.5 py-2.5 rounded-xl subtle-surface flex items-start gap-2.5 text-left">
      <span class="text-xs font-bold px-1.5 py-0.5 rounded pill-muted shrink-0">${str.cluePrefix} ${i + 1}</span>
      <span>${escapeHtml(cl)}</span>
    </li>
  `).join("");
  $("btn-next-clue").classList.toggle("hidden", state.cluesShown >= q.clues.length || state.answered);
}

function handleAnswer(chosenIdx, customHeading = null) {
  if (state.answered || !state.deck.length) return;
  const str = t();
  state.answered = true;
  clearTimer();

  const q = state.deck[state.deckIdx];
  const isFlipped = chosenIdx === -2;
  const isCorrect = chosenIdx === q.answer;
  const pts = DIFF_POINTS[q.diff] || 10;

  if (!isFlipped) {
    if (state.mode === "daily") {
      const today = dateKey(0);
      const yesterday = dateKey(-1);
      if (state.daily.lastDate !== today) {
        state.daily.streak = state.daily.lastDate === yesterday ? state.daily.streak + 1 : 1;
        state.daily.lastDate = today;
        saveDaily();
        if (isCorrect) launchConfetti();
        showToast(str.dailyComplete(state.daily.streak));
      }
    }
    state.attemptCount += 1;
    if (isCorrect) {
      state.score += pts;
      state.correctCount += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) {
        state.bestStreak = state.streak;
        saveBest();
      }
      sfx.correct();
      haptic("success");
      if (state.streak > 0 && state.streak % 5 === 0) launchConfetti();
    } else {
      state.streak = 0;
      sfx.wrong();
      haptic("error");
    }
    state.history.push({ q, isCorrect, skipped: false });
  } else {
    sfx.click();
    haptic("light");
    state.history.push({ q, isCorrect: false, skipped: true });
  }

  updateStatsUI();

  $("btn-hint").classList.add("hidden");
  $("btn-flip").classList.add("hidden");
  $("btn-next-clue").classList.add("hidden");
  $("timer-pill").classList.add("hidden");
  $("timer-bar-wrap").classList.add("hidden");

  const btns = $("c-answers").querySelectorAll("button[data-ans-idx]");
  btns.forEach((btn, i) => {
    btn.disabled = true;
    if (i === q.answer) btn.classList.add("state-correct");
    else if (i === chosenIdx) btn.classList.add("state-wrong");
    else btn.classList.add("state-dimmed");
  });

  const fb = $("c-feedback");
  fb.classList.remove("hidden");
  const accent = isFlipped ? "var(--primary)" : isCorrect ? "var(--success)" : "var(--error)";
  fb.style.borderColor = `color-mix(in srgb, ${accent} 45%, var(--border))`;
  fb.style.backgroundColor = `color-mix(in srgb, ${accent} 13%, var(--card))`;
  $("c-feedback-title").style.color = accent;
  $("c-feedback-title").textContent = customHeading || (
    isFlipped
      ? str.answerPrefix(q.options[q.answer])
      : isCorrect
        ? str.correctMsg(pts, state.streak)
        : str.wrongMsg(q.options[q.answer])
  );
  $("c-scripture").textContent = q.scripture;
  $("c-explanation").textContent = q.explanation || str.answerPrefix(q.options[q.answer]);
}

function nextCard() {
  if (!state.deck.length) return;
  haptic("light");
  if (state.mode === "daily") {
    state.mode = "shuffle";
    state.styleOverride = "all";
    document.querySelectorAll("button[data-mode]").forEach(b => b.classList.toggle("active", b.dataset.mode === "shuffle"));
    $("filter-style").querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.value === "all"));
    rebuildDeck(true);
    switchRandomScene(true);
    return;
  }
  if (state.deckIdx + 1 >= state.deck.length) {
    state.deck = buildShuffledDeck();
    state.deckIdx = 0;
    triggerShuffleAnimation();
    showToast(t().deckReshuffled);
    renderCard(true);
  } else {
    state.deckIdx += 1;
    renderCard(true);
  }
}

function prevCard() {
  if (!state.deck.length) return;
  haptic("light");
  state.deckIdx = (state.deckIdx - 1 + state.deck.length) % state.deck.length;
  renderCard(true);
}

function drawRandomCard() {
  if (state.deck.length <= 1) return;
  let idx = Math.floor(Math.random() * state.deck.length);
  if (idx === state.deckIdx) idx = (idx + 1) % state.deck.length;
  state.deckIdx = idx;
  triggerShuffleAnimation();
  renderCard(true);
}

// ==================== HOME / SUMMARY ====================
function showSummary() {
  const str = t();
  clearTimer();
  switchRandomScene(false);
  if (state.correctCount >= 3) {
    sfx.fanfare();
    launchConfetti();
  }
  const acc = state.attemptCount > 0 ? Math.round((state.correctCount / state.attemptCount) * 100) : 0;
  $("sum-headline").textContent = acc >= 80 && state.attemptCount >= 3 ? str.summaryHeadlineHigh : state.correctCount > 0 ? str.summaryHeadlineMid : str.summaryHeadlineStart;
  $("sum-subtitle").textContent = str.summarySubtitle(state.history.length);
  $("sum-score").textContent = String(state.score);
  $("sum-correct").textContent = `${state.correctCount}/${state.attemptCount}`;
  $("sum-best").textContent = String(state.bestStreak);
  $("sum-acc").textContent = state.attemptCount > 0 ? `${acc}%` : "—";

  const wrap = $("sum-review-wrap");
  if (state.history.length) {
    wrap.classList.remove("hidden");
    $("sum-review-count").textContent = str.cardOf(state.history.length, state.history.length).split(" ").slice(-2).join(" ");
    $("sum-review-list").innerHTML = state.history.slice().reverse().map(h => `
      <div class="card-surface rounded-2xl p-4 space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold" style="color: var(--primary);">${escapeHtml(h.q.scripture)}</span>
          <span class="px-2 py-0.5 rounded-full font-semibold" style="${h.skipped ? "background: color-mix(in srgb, var(--foreground) 8%, transparent); color: var(--muted-foreground);" : h.isCorrect ? "background: color-mix(in srgb, var(--success) 16%, transparent); color: var(--success);" : "background: color-mix(in srgb, var(--error) 16%, transparent); color: var(--error);"}">${h.skipped ? str.badgeFlipped : h.isCorrect ? str.badgeRight : str.badgeMissed}</span>
        </div>
        <div class="text-sm font-medium text-[var(--foreground)] leading-snug">${escapeHtml(h.q.prompt)}</div>
        <div class="text-xs font-semibold" style="color: var(--success);">${escapeHtml(str.answerPrefix(h.q.options[h.q.answer]))}</div>
      </div>
    `).join("");
  } else {
    wrap.classList.add("hidden");
  }
  showView("summary");
}

// ==================== FILTERS & CUSTOM CARDS ====================
function renderTopicChips() {
  const str = t();
  const wrap = $("filter-topics");
  wrap.innerHTML = CATEGORIES.map(c => `
    <button type="button" data-topic="${c.id}" class="chip ${state.selectedTopics.has(c.id) ? "active" : ""} px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer">${escapeHtml(str.cats[c.id])}</button>
  `).join("");
  wrap.querySelectorAll("button[data-topic]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.topic;
      if (state.selectedTopics.has(id)) {
        if (state.selectedTopics.size > 1) state.selectedTopics.delete(id);
        else showToast(t().keepOneTopic, "var(--warning)");
      } else state.selectedTopics.add(id);
      renderTopicChips();
      rebuildDeck(false);
    });
  });
}

function renderCustomList() {
  const str = t();
  const list = $("custom-list");
  $("custom-list-title").textContent = str.customSaved(state.customQuestions.length);
  if (!state.customQuestions.length) {
    list.innerHTML = `<div class="text-xs text-[var(--muted-foreground)] py-4 text-center">${escapeHtml(str.customEmpty)}</div>`;
    return;
  }
  list.innerHTML = state.customQuestions.map((q, i) => `
    <div class="rounded-xl p-3 subtle-surface flex items-start justify-between gap-3">
      <div class="min-w-0 space-y-0.5">
        <div class="text-xs text-[var(--muted-foreground)]">${escapeHtml(str.types[q.type] || q.type)} · ${escapeHtml(str.cats[q.cat] || q.cat)} · ${escapeHtml(q.scripture)}</div>
        <div class="text-sm font-medium text-[var(--foreground)]">${escapeHtml(q.prompt)}</div>
        <div class="text-xs" style="color: var(--success);">${escapeHtml(str.answerPrefix(q.options[q.answer]))}</div>
      </div>
      <button type="button" data-del-custom="${i}" class="btn-ghost p-1.5 rounded-lg shrink-0 cursor-pointer" title="Delete card">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
      </button>
    </div>
  `).join("");
  list.querySelectorAll("button[data-del-custom]").forEach(btn => {
    btn.addEventListener("click", () => {
      const removed = state.customQuestions.splice(Number(btn.dataset.delCustom), 1)[0];
      if (removed && state.savedIds.has(removed.id)) {
        state.savedIds.delete(removed.id);
        saveBookmarks();
      }
      saveCustom();
      renderCustomList();
      rebuildDeck(false);
    });
  });
}

// ==================== EVENTS ====================
function wireEvents() {
  $("btn-home").addEventListener("click", () => showView("play"));

  // Language Picker Modal
  $("btn-lang").addEventListener("click", () => {
    haptic("light");
    renderLanguageModal();
    $("modal-lang").classList.remove("hidden");
  });
  $("lang-close").addEventListener("click", () => $("modal-lang").classList.add("hidden"));
  $("modal-lang").addEventListener("click", e => { if (e.target === $("modal-lang")) $("modal-lang").classList.add("hidden"); });

  $("btn-next-scene").addEventListener("click", () => {
    switchRandomScene(true);
    sfx.click();
    haptic("light");
  });
  $("btn-auto-scene").addEventListener("click", () => {
    state.autoScene = !state.autoScene;
    saveAutoScene();
    updateAutoSceneUI();
    showToast(state.autoScene ? t().autoOn : t().autoOff);
  });

  $("btn-sound").addEventListener("click", () => {
    state.soundEnabled = !state.soundEnabled;
    saveSound();
    updateSoundIcon();
    if (state.soundEnabled) sfx.click();
  });

  $("btn-card-save").addEventListener("click", () => {
    const q = state.deck[state.deckIdx];
    if (!q) return;
    haptic("light");
    if (state.savedIds.has(q.id)) {
      state.savedIds.delete(q.id);
      showToast(t().savedRemoved);
      if (state.mode === "saved") {
        saveBookmarks();
        rebuildDeck(false);
        return;
      }
    } else {
      state.savedIds.add(q.id);
      showToast(t().savedAdded);
    }
    saveBookmarks();
    updateBookmarkIcon(q.id);
  });

  document.querySelectorAll("button[data-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      haptic("light");
      document.querySelectorAll("button[data-mode]").forEach(b => b.classList.toggle("active", b === btn));
      if (state.mode === "tf") {
        state.styleOverride = "tf";
      } else if (state.styleOverride === "tf") {
        state.styleOverride = "all";
      }
      $("filter-style").querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.value === state.styleOverride));
      rebuildDeck(state.mode !== "saved");
    });
  });

  $("btn-open-filters").addEventListener("click", () => $("filters-drawer").classList.toggle("hidden"));
  $("btn-close-filters").addEventListener("click", () => $("filters-drawer").classList.add("hidden"));
  $("btn-all-topics").addEventListener("click", () => {
    state.selectedTopics = new Set(CATEGORIES.map(c => c.id));
    renderTopicChips();
    rebuildDeck(false);
  });
  $("filter-diff").querySelectorAll("button[data-value]").forEach(btn => {
    btn.addEventListener("click", () => {
      $("filter-diff").querySelectorAll("button").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.diff = btn.dataset.value;
      rebuildDeck(false);
    });
  });
  $("filter-style").querySelectorAll("button[data-value]").forEach(btn => {
    btn.addEventListener("click", () => {
      $("filter-style").querySelectorAll("button").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      state.styleOverride = btn.dataset.value;
      if (state.styleOverride === "tf") {
        state.mode = "tf";
        document.querySelectorAll("button[data-mode]").forEach(b => b.classList.toggle("active", b.dataset.mode === "tf"));
      } else if (state.mode === "tf") {
        state.mode = "shuffle";
        document.querySelectorAll("button[data-mode]").forEach(b => b.classList.toggle("active", b.dataset.mode === "shuffle"));
      }
      rebuildDeck(true);
    });
  });
  $("toggle-timer").addEventListener("change", e => {
    state.timerOn = e.target.checked;
    startTimerIfEnabled();
  });
  $("toggle-haptics").addEventListener("change", e => {
    state.hapticsEnabled = e.target.checked;
    saveHaptics();
  });
  $("btn-reset-stats").addEventListener("click", () => {
    state.score = 0; state.streak = 0; state.correctCount = 0; state.attemptCount = 0; state.history = [];
    updateStatsUI();
    showToast(t().scoreReset);
  });

  $("btn-shuffle-deck").addEventListener("click", () => {
    getAudioCtx();
    rebuildDeck(true);
    switchRandomScene(false);
    showToast(t().deckReshuffled);
  });
  $("btn-next-card").addEventListener("click", nextCard);
  $("btn-prev-card").addEventListener("click", prevCard);
  $("btn-draw-random").addEventListener("click", drawRandomCard);
  $("btn-next-clue").addEventListener("click", () => {
    const q = state.deck[state.deckIdx];
    if (!q || !q.clues) return;
    state.cluesShown = Math.min(q.clues.length, state.cluesShown + 1);
    renderClues(q);
  });
  $("btn-hint").addEventListener("click", () => {
    const q = state.deck[state.deckIdx];
    if (!q) return;
    const str = t();
    $("c-hint-box").textContent = q.hint ? str.hintBook(q.hint) : str.hintTopic(str.cats[q.cat] || q.cat);
    $("c-hint-box").classList.remove("hidden");
  });
  $("btn-flip").addEventListener("click", () => {
    if (!state.answered) handleAnswer(-2);
  });
  $("btn-card-copy").addEventListener("click", () => {
    const q = state.deck[state.deckIdx];
    if (!q) return;
    const str = t();
    const lines = [q.prompt];
    if (q.clues) q.clues.forEach((c, i) => lines.push(`${str.cluePrefix} ${i + 1}: ${c}`));
    lines.push(`${str.answerPrefix(q.options[q.answer])} (${q.scripture})`);
    navigator.clipboard?.writeText(lines.join("\n")).then(() => showToast(str.copied)).catch(() => showToast(str.copyFailed, "var(--warning)"));
  });

  $("btn-finish-session").addEventListener("click", showSummary);
  $("btn-summary-mobile").addEventListener("click", showSummary);
  $("btn-sum-continue").addEventListener("click", () => showView("play"));
  $("btn-sum-reshuffle").addEventListener("click", () => {
    state.score = 0; state.streak = 0; state.correctCount = 0; state.attemptCount = 0; state.history = [];
    updateStatsUI();
    rebuildDeck(true);
    switchRandomScene(true);
  });

  // Touch swipe left/right
  let touchX = null;
  const activeCard = $("active-card");
  activeCard.addEventListener("touchstart", e => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  activeCard.addEventListener("touchend", e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > 65) {
      if (dx < 0) nextCard();
      else prevCard();
    }
  }, { passive: true });

  // Custom Cards Modal
  $("btn-open-custom").addEventListener("click", () => {
    renderCustomList();
    $("modal-custom").classList.remove("hidden");
  });
  $("custom-close").addEventListener("click", () => $("modal-custom").classList.add("hidden"));
  $("modal-custom").addEventListener("click", e => { if (e.target === $("modal-custom")) $("modal-custom").classList.add("hidden"); });
  $("cf-type").addEventListener("change", e => {
    const isTF = e.target.value === "tf";
    $("cf-tf-wrap").classList.toggle("hidden", !isTF);
    $("cf-mcq-wrap").classList.toggle("hidden", isTF);
  });
  $("custom-form").addEventListener("submit", e => {
    e.preventDefault();
    const str = t();
    const type = $("cf-type").value;
    const prompt = $("cf-prompt").value.trim();
    const scripture = $("cf-scripture").value.trim();
    if (!prompt || !scripture) return;
    let options, answer = 0;
    if (type === "tf") {
      options = [str.trueLabel, str.falseLabel];
      answer = Number(document.querySelector('input[name="cf-tf-ans"]:checked').value);
    } else {
      const vals = [0, 1, 2, 3].map(i => $(`cf-opt-${i}`).value.trim()).filter(Boolean);
      if (vals.length < 2) { showToast(str.customNeedOptions, "var(--warning)"); return; }
      const correctText = vals[0];
      options = shuffle(vals);
      answer = options.indexOf(correctText);
    }
    state.customQuestions.unshift({
      id: `custom_${Date.now()}`,
      cat: $("cf-cat").value,
      diff: $("cf-diff").value,
      type,
      prompt,
      options,
      answer,
      scripture,
      hint: scripture.split(" ")[0] || "",
      explanation: $("cf-explanation").value.trim()
    });
    saveCustom();
    $("custom-form").reset();
    $("cf-tf-wrap").classList.remove("hidden");
    $("cf-mcq-wrap").classList.add("hidden");
    renderCustomList();
    rebuildDeck(false);
    showToast(str.customAdded);
  });

  $("btn-export-custom").addEventListener("click", () => {
    if (!state.customQuestions.length) { showToast(t().customEmpty, "var(--warning)"); return; }
    const blob = new Blob([JSON.stringify(state.customQuestions, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "bible-game-custom-cards.json"; a.click();
    URL.revokeObjectURL(url);
  });

  $("input-import-custom").addEventListener("change", e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!Array.isArray(data)) throw new Error("Invalid format");
        const valid = data.filter(q => q && q.prompt && Array.isArray(q.options) && typeof q.answer === "number" && q.scripture);
        state.customQuestions = [...valid.map((q, i) => ({
          ...q,
          id: q.id || `imp_${Date.now()}_${i}`,
          cat: CATEGORIES.some(c => c.id === q.cat) ? q.cat : "old_testament",
          diff: DIFF_POINTS[q.diff] ? q.diff : "medium",
          type: q.type === "tf" ? "tf" : "mcq"
        })), ...state.customQuestions];
        saveCustom();
        renderCustomList();
        rebuildDeck(false);
        showToast(`+${valid.length}`);
      } catch {
        showToast(t().copyFailed, "var(--error)");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  window.addEventListener("keydown", e => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT") return;
    if ($("view-play").classList.contains("hidden")) return;
    const k = e.key.toLowerCase();
    const q = state.deck[state.deckIdx];
    if (k === "s") $("btn-shuffle-deck").click();
    else if (k === "arrowright") nextCard();
    else if (k === "arrowleft") prevCard();
    else if (k === " " || k === "enter") {
      e.preventDefault();
      if (state.answered) nextCard();
      else handleAnswer(-2);
    } else if (!state.answered && q) {
      if (q.type === "tf" && (k === "t" || k === "1")) handleAnswer(0);
      else if (q.type === "tf" && (k === "f" || k === "2")) handleAnswer(1);
      else if (q.type !== "tf" && ["1", "2", "3", "4"].includes(k)) {
        const idx = Number(k) - 1;
        if (idx < q.options.length) handleAnswer(idx);
      } else if (k === "h") $("btn-hint").click();
    }
  });
}

// ==================== INIT ====================
loadStorage();
$("toggle-haptics").checked = state.hapticsEnabled;
preloadScenes();
applyScene(pickRandomSceneIndex(), true);
updateAutoSceneUI();
updateSoundIcon();
updateCustomBadge();
updateSavedBadge();
updateDailyUI();
updateStatsUI();
applyLanguageUI();
wireEvents();
rebuildDeck(false);
initNativeChrome();
