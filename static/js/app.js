"use strict";

/* =====================================================================
   Focal - Smart Learning System Using Eye Tracking
   Read -> Struggle -> Detect -> Assist -> Learn

   Gaze acquisition: WebGazer.js if available (real webcam eye tracking,
   click-based online calibration), else the mouse cursor stands in for
   gaze so the whole pipeline still works without a webcam.
   ===================================================================== */

const CONFIG = {
  FIXATION_RADIUS_PX: 45,
  FIXATION_MIN_MS: 150,
  STRUGGLE_DWELL_MS: 6000, // overridden live by the settings slider
  STRUGGLE_REVISIT_COUNT: 3,
  STRUGGLE_REGRESSION_RATIO: 0.35,
  ASSISTANCE_COOLDOWN_MS: 20000,
  TICK_MS: 60,
  QUICK_CALIBRATION_MS: 1800, // brief, dot-free calibration: assume center-screen gaze
  QUICK_CALIBRATION_SAMPLE_INTERVAL_MS: 120,
  GAZE_LAG: 0.18, // how quickly the trailing halo catches up to the instant dot (0-1)
};

const state = {
  user: null, // {userId, role, name, externalId} - set by login, see bottom of file
  doc: null,
  sessionId: null,
  page: 0,
  gazeMode: "none", // none | mouse | calibrating | webcam
  latestGaze: null, // {x, y} in viewport coordinates
  currentFocusKey: null,
  ttsEnabled: false, // opt-in: only speaks when the reader turns it on or clicks Listen
  voiceGender: "female",
  studentView: "dashboard", // dashboard | reading | progress
  teacherStudents: [],
};

// arrival fade-in — mirrors the marketing site's "Try Focal" hand-off fade
// so the transition reads as one continuous motion, not a hard page cut.
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("pre-load")));

// ---------------------------------------------------------------------
// Fixation tracker (JS port of analysis/fixation_tracker.py)
// ---------------------------------------------------------------------

class FixationTracker {
  constructor() {
    this.stats = new Map(); // key -> {dwellMs, visitCount, fixationCount, regressionHits, lastAssistedTs}
    this.maxIndexReached = new Map(); // page -> furthest paragraph index
    this.fixAnchor = null;
    this.fixStartTs = null;
    this.fixLastTs = null;
    this.currentKey = null;
  }

  _statsFor(key) {
    if (!this.stats.has(key)) {
      this.stats.set(key, {
        dwellMs: 0, visitCount: 0, fixationCount: 0, regressionHits: 0, lastAssistedTs: null,
      });
    }
    return this.stats.get(key);
  }

  feed(ts, x, y, key) {
    this._updateFixationBuffer(ts, x, y, key);

    if (key === null) {
      this.currentKey = null;
      return null;
    }
    if (key !== this.currentKey) {
      this._onEnter(key, ts);
      this.currentKey = key;
    }
    return this._maybeStruggle(key, ts);
  }

  _updateFixationBuffer(ts, x, y, key) {
    if (!this.fixAnchor) {
      this.fixAnchor = [x, y];
      this.fixStartTs = ts;
      this.fixLastTs = ts;
      return;
    }
    const dist = Math.hypot(x - this.fixAnchor[0], y - this.fixAnchor[1]);
    if (dist <= CONFIG.FIXATION_RADIUS_PX) {
      const duration = ts - this.fixStartTs;
      const gap = ts - this.fixLastTs;
      this.fixLastTs = ts;
      if (duration >= CONFIG.FIXATION_MIN_MS && key !== null && gap < 500) {
        const s = this._statsFor(key);
        s.dwellMs += Math.max(gap, 0);
      }
    } else {
      this.fixAnchor = [x, y];
      this.fixStartTs = ts;
      this.fixLastTs = ts;
    }
  }

  _onEnter(key, ts) {
    const [page, idx] = key.split("-").map(Number);
    const s = this._statsFor(key);
    s.visitCount += 1;
    s.fixationCount += 1;
    const maxIdx = this.maxIndexReached.has(page) ? this.maxIndexReached.get(page) : -1;
    if (idx < maxIdx) s.regressionHits += 1;
    else this.maxIndexReached.set(page, idx);
  }

  _maybeStruggle(key, ts) {
    const s = this._statsFor(key);
    if (s.lastAssistedTs !== null && (ts - s.lastAssistedTs) < CONFIG.ASSISTANCE_COOLDOWN_MS) {
      return null;
    }
    let reason = null;
    if (s.dwellMs >= CONFIG.STRUGGLE_DWELL_MS) reason = "dwell";
    else if (s.visitCount >= CONFIG.STRUGGLE_REVISIT_COUNT) reason = "revisit";
    else if (s.fixationCount >= 4 && (s.regressionHits / s.fixationCount) >= CONFIG.STRUGGLE_REGRESSION_RATIO) reason = "regression";

    if (!reason) return null;
    s.lastAssistedTs = ts;
    return { key, reason, dwellMs: s.dwellMs, visitCount: s.visitCount };
  }
}

const tracker = new FixationTracker();

// ---------------------------------------------------------------------
// DOM refs
// ---------------------------------------------------------------------

const el = (id) => document.getElementById(id);
const uploadScreen = el("uploadScreen");
const readingScreen = el("readingScreen");
const dashboardScreen = el("dashboardScreen");
const dropzone = el("dropzone");
const fileInput = el("fileInput");
const sampleBtn = el("sampleBtn");
const uploadError = el("uploadError");
const paragraphContainer = el("paragraphContainer");
const pageLabel = el("pageLabel");
const statusLabel = el("statusLabel");
const docNameLabel = el("docNameLabel");
const assistCard = el("assistCard");
const assistReason = el("assistReason");
const assistBody = el("assistBody");
const assistCloseBtn = el("assistCloseBtn");
const gazeModeBadge = el("gazeModeBadge");
const calibrateBtn = el("calibrateBtn");
const calibrationToast = el("calibrationToast");
const settingsDrawer = el("settingsDrawer");
const dwellSlider = el("dwellSlider");
const dwellSliderValue = el("dwellSliderValue");
const ttsToggle = el("ttsToggle");

// -- login / role selection --
const loginScreen = el("loginScreen");
const loginPrompt = el("loginPrompt");
const roleCards = el("roleCards");
const loginForm = el("loginForm");
const loginRoleBadge = el("loginRoleBadge");
const loginName = el("loginName");
const loginId = el("loginId");
const loginError = el("loginError");
const loginBackBtn = el("loginBackBtn");

// -- student shell --
const studentApp = el("studentApp");
const studentDashboardHome = el("studentDashboardHome");
const studentUserChip = el("studentUserChip");
const homeStats = el("homeStats");
const homeDifficulty = el("homeDifficulty");
const homeContinueBtn = el("homeContinueBtn");
const homeUploadBtn = el("homeUploadBtn");
const progressOverviewGrid = el("progressOverviewGrid");

// -- teacher shell --
const teacherApp = el("teacherApp");
const teacherUserChip = el("teacherUserChip");
const teacherStudentList = el("teacherStudentList");
const teacherStudentReport = el("teacherStudentReport");
const studentListGrid = el("studentListGrid");
const reportStudentName = el("reportStudentName");
const reportStudentId = el("reportStudentId");
const teacherOverviewGrid = el("teacherOverviewGrid");
const difficultyAreas = el("difficultyAreas");
const teacherSessionsBody = el("teacherSessionsBody");
const subjectBreakdown = el("subjectBreakdown");

// ---------------------------------------------------------------------
// Gaze visualization: near-invisible until it matters
// ---------------------------------------------------------------------

function makeGazeEl(className) {
  const d = document.createElement("div");
  d.className = className;
  d.style.display = "none";
  document.body.appendChild(d);
  return d;
}
const gazeDotEl = makeGazeEl("gaze-dot");
const gazeHaloEl = makeGazeEl("gaze-halo");
const gazeTrailEl = makeGazeEl("gaze-trail");
let lagX = null, lagY = null;

function updateGazeVisualization(x, y, warm) {
  if (lagX === null) { lagX = x; lagY = y; }
  lagX += (x - lagX) * CONFIG.GAZE_LAG;
  lagY += (y - lagY) * CONFIG.GAZE_LAG;

  gazeDotEl.style.display = "block";
  gazeHaloEl.style.display = "block";
  gazeDotEl.style.left = x + "px";
  gazeDotEl.style.top = y + "px";
  gazeHaloEl.style.left = lagX + "px";
  gazeHaloEl.style.top = lagY + "px";
  gazeDotEl.classList.toggle("warm", warm);
  gazeHaloEl.classList.toggle("warm", warm);

  const dx = x - lagX, dy = y - lagY;
  const dist = Math.hypot(dx, dy);
  if (dist > 5) {
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    gazeTrailEl.style.display = "block";
    gazeTrailEl.style.left = lagX + "px";
    gazeTrailEl.style.top = lagY + "px";
    gazeTrailEl.style.width = dist + "px";
    gazeTrailEl.style.transform = `rotate(${angle}deg)`;
  } else {
    gazeTrailEl.style.display = "none";
  }
}

function hideGazeVisualization() {
  gazeDotEl.style.display = "none";
  gazeHaloEl.style.display = "none";
  gazeTrailEl.style.display = "none";
}

function flagStruggle(paraEl) {
  let flag = paraEl.querySelector(".struggle-flag");
  if (!flag) {
    flag = document.createElement("span");
    flag.className = "struggle-flag";
    flag.textContent = "Struggle detected";
    paraEl.appendChild(flag);
  }
  flag.classList.remove("visible");
  void flag.offsetWidth; // restart the fade if it's already mid-animation
  flag.classList.add("visible");
  clearTimeout(flag._timer);
  flag._timer = setTimeout(() => flag.classList.remove("visible"), 3200);
}

// ---------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------

dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  if (e.dataTransfer.files.length) uploadFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener("change", () => {
  if (fileInput.files.length) uploadFile(fileInput.files[0]);
});
sampleBtn.addEventListener("click", loadSample);

function onDocumentReady(data) {
  state.doc = data;
  state.sessionId = data.session_id;
  state.page = 0;
  tracker.stats.clear();
  tracker.maxIndexReached.clear();

  docNameLabel.textContent = data.filename;
  docNameLabel.classList.remove("hidden");

  calibrateBtn.disabled = false;
  showStudentView("reading");
  renderPage();
}

async function uploadFile(file) {
  uploadError.textContent = "";
  const form = new FormData();
  form.append("file", file);
  if (state.user) form.append("student_id", state.user.userId);
  try {
    const resp = await fetch("/api/upload", { method: "POST", body: form });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ detail: resp.statusText }));
      throw new Error(err.detail || "Upload failed");
    }
    onDocumentReady(await resp.json());
  } catch (err) {
    uploadError.textContent = err.message;
  }
}

async function loadSample() {
  uploadError.textContent = "";
  try {
    const qs = state.user ? `?student_id=${encodeURIComponent(state.user.userId)}` : "";
    const resp = await fetch(`/api/sample${qs}`, { method: "POST" });
    if (!resp.ok) throw new Error("Couldn't load the sample document");
    onDocumentReady(await resp.json());
  } catch (err) {
    uploadError.textContent = err.message;
  }
}

// ---------------------------------------------------------------------
// Reading view
// ---------------------------------------------------------------------

function paragraphKey(page, index) { return `${page}-${index}`; }

function looksLikeHeading(text) {
  return text.length < 70 && !/[.!?]\s*$/.test(text.trim());
}

function renderPage() {
  const page = state.doc.pages[state.page];
  pageLabel.textContent = `Page ${state.page + 1} / ${state.doc.page_count}`;
  paragraphContainer.innerHTML = "";

  page.paragraphs.forEach((p) => {
    const div = document.createElement("div");
    div.className = "paragraph";
    div.dataset.page = state.page;
    div.dataset.index = p.index;
    if (looksLikeHeading(p.text)) div.innerHTML = `<span class="heading-text">${escapeHtml(p.text)}</span>`;
    else div.textContent = p.text;

    const actions = document.createElement("div");
    actions.className = "para-actions";
    const helpBtn = document.createElement("button");
    helpBtn.textContent = "I'm stuck";
    helpBtn.onclick = (e) => {
      e.stopPropagation();
      triggerAssist(paragraphKey(state.page, p.index), "manual", 0, 1);
    };
    const speakBtn = document.createElement("button");
    speakBtn.textContent = "\u{1F50A} Listen";
    speakBtn.onclick = (e) => { e.stopPropagation(); speak(p.text); };
    actions.append(helpBtn, speakBtn);
    div.appendChild(actions);

    paragraphContainer.appendChild(div);
  });

  document.getElementById("prevPageBtn").disabled = state.page === 0;
  document.getElementById("nextPageBtn").disabled = state.page >= state.doc.page_count - 1;
}

document.getElementById("prevPageBtn").onclick = () => { if (state.page > 0) { state.page--; renderPage(); } };
document.getElementById("nextPageBtn").onclick = () => {
  if (state.page < state.doc.page_count - 1) { state.page++; renderPage(); }
};

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

// ---------------------------------------------------------------------
// Gaze acquisition
// ---------------------------------------------------------------------

function updateBadge(text, mood) {
  // mood: null | "tracking" | "attention"
  gazeModeBadge.innerHTML = '<span class="gaze-dot-indicator"></span>' + escapeHtml(text);
  gazeModeBadge.className = "gaze-status" + (mood ? " " + mood : "");
}

function fallbackToMouse(reason) {
  console.warn("Falling back to mouse-as-gaze:", reason);
  state.gazeMode = "mouse";
  updateBadge("mouse-guided", "tracking");
  calibrationToast.classList.add("hidden");
  document.addEventListener("mousemove", (e) => {
    state.latestGaze = { x: e.clientX, y: e.clientY };
  });
  startTickLoop();
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let calibrationRunToken = 0; // bumped on every (re)calibration to cancel a stale in-flight run

calibrateBtn.onclick = async () => {
  if (typeof webgazer === "undefined") {
    alert("WebGazer failed to load (no internet, or the CDN is blocked). Using your mouse as gaze instead.");
    fallbackToMouse("webgazer undefined");
    return;
  }
  try {
    state.gazeMode = "calibrating";
    calibrateBtn.disabled = true;
    updateBadge("calibrating…", null);
    // This WebGazer build's only face tracker (TFFacemesh) fetches Google
    // MediaPipe model/WASM files from "/mediapipe/face_mesh/*" relative to
    // this page - served locally via the /mediapipe/face_mesh mount in
    // backend/app.py. If those files aren't present yet (see
    // mediapipe_assets/README.md), begin() throws "t is not a function"
    // and we fall through to the mouse-fallback catch block below.
    await webgazer.begin();
    webgazer.showVideoPreview(true).showPredictionPoints(false)
      .showFaceOverlay(false).showFaceFeedbackBox(false).applyKalmanFilter(true);
    // We drive calibration ourselves via recordScreenPosition() below rather
    // than relying on WebGazer's built-in click listener, so there's no
    // reason to let it keep training off of stray clicks/mousemoves at all.
    webgazer.removeMouseEventListeners();
    webgazer.setGazeListener((data) => {
      if (data) state.latestGaze = { x: data.x, y: data.y };
    });
    await quickCalibration();
    finishCalibration();
  } catch (err) {
    alert("Couldn't access your webcam (" + err.message + "). Using your mouse as gaze instead.");
    fallbackToMouse("camera error");
  } finally {
    calibrateBtn.disabled = false;
  }
};

// No dot grid, no click-through ritual: clicking Calibrate goes straight
// into a couple of quiet seconds where we assume you're looking at the
// middle of your screen (the natural resting point right after clicking a
// button near the top of it) and feed WebGazer a burst of samples there.
// It's a real accuracy trade-off vs. multi-point dot calibration - gaze
// estimation is inherently a function of camera/lighting/head position, so
// less training data means a coarser mapping - but it removes the
// full-screen exercise entirely, which is the point.
async function quickCalibration() {
  const myToken = ++calibrationRunToken;
  calibrationToast.textContent = "Calibrating — look at the middle of your screen…";
  calibrationToast.classList.remove("hidden");

  const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
  let elapsed = 0;
  while (elapsed < CONFIG.QUICK_CALIBRATION_MS) {
    if (myToken !== calibrationRunToken) return; // superseded by a newer calibration run
    if (typeof webgazer !== "undefined") webgazer.recordScreenPosition(cx, cy, "click");
    await sleep(CONFIG.QUICK_CALIBRATION_SAMPLE_INTERVAL_MS);
    elapsed += CONFIG.QUICK_CALIBRATION_SAMPLE_INTERVAL_MS;
  }
  if (myToken !== calibrationRunToken) return;
  calibrationToast.classList.add("hidden");
}

function finishCalibration() {
  calibrationToast.classList.add("hidden");
  state.gazeMode = "webcam";
  updateBadge("tracking", "tracking");
  startTickLoop();
}

// ---------------------------------------------------------------------
// Main polling loop: gaze -> paragraph -> fixation tracker -> assist
// ---------------------------------------------------------------------

let tickTimer = null;

function startTickLoop() {
  if (tickTimer) return;
  tickTimer = setInterval(tick, CONFIG.TICK_MS);
}

function tick() {
  if (readingScreen.classList.contains("hidden")) return;
  const gaze = state.latestGaze;
  if (!gaze) {
    hideGazeVisualization();
    statusLabel.textContent = "No gaze detected yet";
    return;
  }

  const target = document.elementFromPoint(gaze.x, gaze.y);
  const paraEl = target ? target.closest(".paragraph") : null;
  const key = paraEl ? paragraphKey(Number(paraEl.dataset.page), Number(paraEl.dataset.index)) : null;

  if (key !== state.currentFocusKey) {
    document.querySelectorAll(".paragraph.focused").forEach((p) => p.classList.remove("focused"));
    if (paraEl) paraEl.classList.add("focused");
    state.currentFocusKey = key;
  }

  let dwellRatio = 0;
  if (key) {
    const s = tracker._statsFor(key);
    dwellRatio = s.dwellMs / CONFIG.STRUGGLE_DWELL_MS;
    statusLabel.textContent = `Reading paragraph ${key.split("-")[1]} - ${(s.dwellMs / 1000).toFixed(1)}s`;
  } else {
    statusLabel.textContent = "Between paragraphs";
  }

  // Keep the mouse-fallback vs. real-webcam distinction visible at all
  // times instead of both collapsing into the same generic "tracking"
  // label - otherwise a silent fallback is invisible to the user.
  const modePrefix = state.gazeMode === "mouse" ? "mouse" : "webcam";
  const attention = dwellRatio > 0.5;
  updateBadge(`${modePrefix} - ${attention ? "focused attention" : "tracking"}`, attention ? "attention" : "tracking");

  updateGazeVisualization(gaze.x, gaze.y, dwellRatio > 0.5);

  const event = tracker.feed(performance.now(), gaze.x, gaze.y, key);
  if (event) triggerAssist(event.key, event.reason, event.dwellMs, event.visitCount);
}

// ---------------------------------------------------------------------
// Assistance
// ---------------------------------------------------------------------

async function triggerAssist(key, reason, dwellMs, visitCount) {
  const [page, index] = key.split("-").map(Number);
  const paraEl = paragraphContainer.querySelector(`.paragraph[data-page="${page}"][data-index="${index}"]`);
  if (paraEl) {
    paraEl.classList.add("struggled");
    flagStruggle(paraEl);
  }

  assistReason.textContent = {
    dwell: "Looks like you've been on this paragraph for a while.",
    revisit: "You've come back to this paragraph a few times.",
    regression: "Looks like you're re-reading earlier text.",
    manual: "Here's a hand with this paragraph.",
  }[reason] || "You seem to be struggling here.";

  assistBody.innerHTML = '<p class="muted">Thinking…</p>';
  assistCard.classList.remove("hidden");
  assistCard.classList.remove("enter");
  void assistCard.offsetWidth;
  assistCard.classList.add("enter");

  try {
    const resp = await fetch("/api/assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: state.sessionId, doc_id: state.doc.doc_id,
        page, paragraph_index: index, reason, dwell_ms: dwellMs, visit_count: visitCount,
      }),
    });
    if (!resp.ok) throw new Error("Assist request failed");
    const data = await resp.json();
    renderAssist(data);
    if (state.ttsEnabled) speak(data.summary);
  } catch (err) {
    assistBody.innerHTML = `<p class="error-text">${escapeHtml(err.message)}</p>`;
  }
}

assistCloseBtn.onclick = () => assistCard.classList.add("hidden");

function renderAssist(data) {
  const termsHtml = data.key_terms.length
    ? data.key_terms.map((t) => `<div class="term-def"><b>${escapeHtml(t)}</b> - ${escapeHtml(data.definitions[t] || "")}</div>`).join("")
    : '<p class="muted">No standout key terms.</p>';

  const videosHtml = data.videos.map((v) =>
    `<a class="video-link" href="${v.url}" target="_blank" rel="noopener">▶ ${escapeHtml(v.title)}</a>`
  ).join("");

  const quizHtml = data.quiz.length
    ? data.quiz.map((q, i) => `
        <div class="quiz-item" data-answer="${escapeHtml(q.answer.toLowerCase())}">
          <div>${escapeHtml(q.question)}</div>
          <input type="text" placeholder="your answer" />
          <div class="quiz-feedback"></div>
        </div>`).join("")
    : '<p class="muted">No quiz questions for this paragraph.</p>';

  assistBody.innerHTML = `
    <h4>Explain simply</h4>
    <p>${escapeHtml(data.summary)} <button class="speak-btn" id="speakSummaryBtn">\u{1F50A}</button></p>
    <h4>Key terms</h4>
    ${termsHtml}
    <h4>Watch a short explanation</h4>
    ${videosHtml}
    <h4>Ask Focal a quick check</h4>
    ${quizHtml}
    <h4>Original text</h4>
    <div class="original-text">${escapeHtml(data.original_text)}</div>
  `;

  el("speakSummaryBtn").onclick = () => speak(data.summary);
  assistBody.querySelectorAll(".video-link").forEach((link) => {
    link.addEventListener("click", () => {
      logLearningEvent("video_opened", { title: link.textContent.replace("▶ ", "") });
    });
  });
  assistBody.querySelectorAll(".quiz-item").forEach((item) => {
    const input = item.querySelector("input");
    const feedback = item.querySelector(".quiz-feedback");
    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const correct = input.value.trim().toLowerCase() === item.dataset.answer;
      feedback.textContent = correct ? "Correct!" : `Not quite - answer: ${item.dataset.answer}`;
      feedback.className = "quiz-feedback " + (correct ? "correct" : "incorrect");
      logLearningEvent("quiz_answered", { correct, answer: item.dataset.answer });
    });
  });
}

function logLearningEvent(eventType, payload) {
  if (!state.sessionId) return;
  fetch("/api/learning-events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ session_id: state.sessionId, event_type: eventType, payload }),
  }).catch(() => {}); // best-effort; never block the reading experience on this
}

// ---------------------------------------------------------------------
// Text-to-speech + voice selection
//
// The Web Speech API has no standardized "gender" field on voices, so this
// is a best-effort name-based heuristic (works well on the common
// Chrome/Safari/macOS/Windows default voice sets, less reliably elsewhere).
// Falls back to whatever's available if nothing matches.
// ---------------------------------------------------------------------

const FEMALE_VOICE_HINTS = ["female", "samantha", "victoria", "karen", "moira", "tessa", "fiona", "zira", "susan", "allison", "ava", "zoe", "kate", "serena", "aria"];
const MALE_VOICE_HINTS = ["male", "alex", "daniel", "fred", "thomas", "david", "mark", "george", "james", "oliver", "aaron", "gordon", "guy", "eric"];

let cachedVoices = [];
function refreshVoices() {
  if ("speechSynthesis" in window) cachedVoices = window.speechSynthesis.getVoices();
}
refreshVoices();
if ("speechSynthesis" in window && "onvoiceschanged" in window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

function pickVoice(gender) {
  const hints = gender === "male" ? MALE_VOICE_HINTS : FEMALE_VOICE_HINTS;
  const englishVoices = cachedVoices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = englishVoices.length ? englishVoices : cachedVoices;
  return pool.find((v) => hints.some((h) => v.name.toLowerCase().includes(h))) || pool[0] || cachedVoices[0] || null;
}

function speak(text) {
  if (!("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(state.voiceGender);
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

// ---------------------------------------------------------------------
// Student nav (Dashboard / Reading / Progress / Settings tabs)
// ---------------------------------------------------------------------

function showStudentView(view) {
  if (view === "settings-tab") {
    settingsDrawer.classList.toggle("hidden");
    return;
  }
  state.studentView = view;
  hideGazeVisualization();
  studentDashboardHome.classList.add("hidden");
  uploadScreen.classList.add("hidden");
  readingScreen.classList.add("hidden");
  dashboardScreen.classList.add("hidden");
  assistCard.classList.add("hidden");

  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));

  if (view === "dashboard") {
    studentDashboardHome.classList.remove("hidden");
    loadStudentDashboardHome();
  } else if (view === "reading") {
    (state.doc ? readingScreen : uploadScreen).classList.remove("hidden");
  } else if (view === "progress") {
    dashboardScreen.classList.remove("hidden");
    openProgress();
  }
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => showStudentView(btn.dataset.view));
});

homeContinueBtn.onclick = () => showStudentView("reading");
homeUploadBtn.onclick = () => showStudentView("reading");

function statBlock(value, label) {
  return `<div class="stat-card"><div class="stat-value">${escapeHtml(String(value))}</div><div class="stat-label">${escapeHtml(label)}</div></div>`;
}

function difficultyItemHtml(area) {
  return `
    <div class="difficulty-item difficulty-${area.difficulty.toLowerCase()}">
      <div class="difficulty-item-header">
        <span class="difficulty-label">${escapeHtml(area.label)}</span>
        <span class="difficulty-badge">${escapeHtml(area.difficulty)}</span>
      </div>
      <ul class="difficulty-evidence">
        ${area.evidence.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}
      </ul>
    </div>`;
}

async function loadStudentDashboardHome() {
  if (!state.user) return;
  el("studentGreeting").textContent = `Welcome back, ${state.user.name}.`;
  homeStats.innerHTML = '<p class="muted">Loading…</p>';
  homeDifficulty.innerHTML = "";
  try {
    const resp = await fetch(`/api/students/${state.user.userId}/overview`);
    if (!resp.ok) throw new Error();
    const data = await resp.json();
    homeStats.innerHTML = [
      statBlock(data.session_count, "reading sessions"),
      statBlock(data.documents_completed, "documents completed"),
      statBlock(`${Math.round(data.total_reading_seconds / 60)} min`, "total reading time"),
      statBlock(`${data.performance_pct}%`, "estimated performance"),
    ].join("");
    homeDifficulty.innerHTML = data.top_struggle_terms.length
      ? data.top_struggle_terms.map((t) => `<span class="term-def"><b>${escapeHtml(t)}</b></span>`).join(" ")
      : '<p class="muted">Nothing flagged yet - keep reading.</p>';
  } catch {
    homeStats.innerHTML = '<p class="muted">Start reading to see your progress here.</p>';
  }
}

async function openProgress() {
  if (state.user) {
    progressOverviewGrid.innerHTML = '<p class="muted">Loading…</p>';
    try {
      const resp = await fetch(`/api/students/${state.user.userId}/overview`);
      if (resp.ok) {
        const d = await resp.json();
        progressOverviewGrid.innerHTML = [
          statBlock(`${d.performance_pct}%`, "estimated performance"),
          statBlock(d.session_count, "reading sessions"),
          statBlock(d.documents_completed, "documents completed"),
          statBlock(d.explanations_requested, "explanations requested"),
        ].join("");
      }
    } catch {
      progressOverviewGrid.innerHTML = "";
    }
  }
  if (!state.sessionId) return;
  const resp = await fetch(`/api/sessions/${state.sessionId}/report`);
  if (!resp.ok) return;
  renderDashboard(await resp.json());
}

el("backToReadingBtn").onclick = () => showStudentView("reading");

function renderDashboard(data) {
  el("statTotal").textContent = data.total_struggles;
  const totalDwellSec = data.struggles.reduce((sum, s) => sum + s.dwell_ms, 0) / 1000;
  el("statDwell").textContent = totalDwellSec.toFixed(1) + "s";
  const topReason = Object.entries(data.by_reason).sort((a, b) => b[1] - a[1])[0];
  el("statTopReason").textContent = topReason ? topReason[0] : "-";

  const chart = el("dwellChart");
  chart.innerHTML = "";
  const maxDwell = Math.max(1, ...data.most_struggled.map((s) => s.dwell_ms));
  data.most_struggled.forEach((s) => {
    const row = document.createElement("div");
    row.className = "bar-row";
    row.innerHTML = `
      <div class="bar-label">Page ${s.page + 1}, para ${s.paragraph}</div>
      <div class="bar-track"><div class="bar-fill" style="width:${(s.dwell_ms / maxDwell) * 100}%"></div></div>
      <div>${(s.dwell_ms / 1000).toFixed(1)}s</div>`;
    chart.appendChild(row);
  });

  const tbody = el("reportTableBody");
  tbody.innerHTML = "";
  data.struggles.forEach((s) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${s.page + 1}</td><td>${s.paragraph}</td><td>${s.reason}</td>
      <td>${(s.dwell_ms / 1000).toFixed(1)}s</td><td>${s.visit_count}</td>`;
    tbody.appendChild(tr);
  });
}

// ---------------------------------------------------------------------
// Settings + theme
// ---------------------------------------------------------------------

el("closeSettingsBtn").onclick = () => settingsDrawer.classList.add("hidden");

dwellSlider.addEventListener("input", () => {
  CONFIG.STRUGGLE_DWELL_MS = Number(dwellSlider.value);
  dwellSliderValue.textContent = (CONFIG.STRUGGLE_DWELL_MS / 1000).toFixed(1) + "s";
});
dwellSliderValue.textContent = (CONFIG.STRUGGLE_DWELL_MS / 1000).toFixed(1) + "s";

ttsToggle.addEventListener("change", () => { state.ttsEnabled = ttsToggle.checked; });

el("voiceOptions").querySelectorAll(".voice-option").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.voiceGender = btn.dataset.gender;
    el("voiceOptions").querySelectorAll(".voice-option").forEach((b) => b.classList.toggle("active", b === btn));
    speak("This is what I sound like."); // immediate feedback so the choice is felt, not just saved
  });
});

// Two theme toggles exist (student shell + teacher shell, since they're
// separate top-level trees) - both drive the same body[data-theme].
const themeToggle = el("themeToggle");
const teacherThemeToggle = el("teacherThemeToggle");
function applyTheme(theme) {
  document.body.dataset.theme = theme;
  const icon = theme === "dark" ? "☀️" : "\u{1F319}";
  if (themeToggle) themeToggle.textContent = icon;
  if (teacherThemeToggle) teacherThemeToggle.textContent = icon;
  localStorage.setItem("sls-theme", theme);
}
function toggleTheme() { applyTheme(document.body.dataset.theme === "dark" ? "light" : "dark"); }
if (themeToggle) themeToggle.onclick = toggleTheme;
if (teacherThemeToggle) teacherThemeToggle.onclick = toggleTheme;
applyTheme(localStorage.getItem("sls-theme") || "light");

// end the analytics session when the tab closes, best-effort
window.addEventListener("beforeunload", () => {
  if (state.sessionId) {
    navigator.sendBeacon(`/api/sessions/${state.sessionId}/end`);
  }
});

// =======================================================================
// Login / role selection + auth
// =======================================================================

const AUTH_STORAGE_KEY = "focal-user";
let selectedRole = null;

roleCards.querySelectorAll(".role-card").forEach((card) => {
  card.addEventListener("click", () => {
    selectedRole = card.dataset.role;
    roleCards.classList.add("hidden");
    loginPrompt.classList.add("hidden");
    loginForm.classList.remove("hidden");
    loginRoleBadge.textContent = selectedRole === "teacher" ? "TEACHER" : "STUDENT";
    loginRoleBadge.className = "login-role-badge " + selectedRole;
    loginName.value = "";
    loginId.value = "";
    loginError.textContent = "";
    loginName.focus();
  });
});

loginBackBtn.onclick = () => {
  loginForm.classList.add("hidden");
  roleCards.classList.remove("hidden");
  loginPrompt.classList.remove("hidden");
  selectedRole = null;
};

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";
  const name = loginName.value.trim();
  const externalId = loginId.value.trim();
  if (!name || !externalId) return;
  try {
    const resp = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: selectedRole, name, external_id: externalId }),
    });
    if (!resp.ok) throw new Error("Couldn't log in - try again");
    const data = await resp.json();
    const user = {
      userId: data.user.user_id, role: data.user.role,
      name: data.user.name, externalId: data.user.external_id,
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    enterApp(user, data.assigned_students);
  } catch (err) {
    loginError.textContent = err.message;
  }
});

function enterApp(user, assignedStudents) {
  state.user = user;
  loginScreen.classList.add("hidden");
  if (user.role === "teacher") {
    teacherApp.classList.remove("hidden");
    studentApp.classList.add("hidden");
    teacherUserChip.textContent = `${user.name} · ID ${user.externalId}`;
    state.teacherStudents = assignedStudents || [];
    showTeacherStudentList();
  } else {
    studentApp.classList.remove("hidden");
    teacherApp.classList.add("hidden");
    studentUserChip.textContent = `${user.name} · ID ${user.externalId}`;
    showStudentView("dashboard");
  }
}

function logout() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
  state.user = null;
  state.doc = null;
  state.sessionId = null;
  studentApp.classList.add("hidden");
  teacherApp.classList.add("hidden");
  loginScreen.classList.remove("hidden");
  roleCards.classList.remove("hidden");
  loginPrompt.classList.remove("hidden");
  loginForm.classList.add("hidden");
  hideGazeVisualization();
}
el("logoutBtn").onclick = logout;
el("teacherLogoutBtn").onclick = logout;

// =======================================================================
// Teacher dashboard
// =======================================================================

function showTeacherStudentList() {
  teacherStudentReport.classList.add("hidden");
  teacherStudentList.classList.remove("hidden");
  studentListGrid.innerHTML = state.teacherStudents.length
    ? state.teacherStudents.map((s) => `
        <div class="student-card" data-student-id="${s.user_id}" tabindex="0" role="button">
          <button class="student-card-remove" data-student-id="${s.user_id}" title="Remove from your list" aria-label="Remove ${escapeHtml(s.name)} from your list">&times;</button>
          <span class="student-card-name">${escapeHtml(s.name)}</span>
          <span class="student-card-id">ID ${escapeHtml(s.external_id)}</span>
        </div>`).join("")
    : '<p class="muted">No students assigned yet.</p>';

  studentListGrid.querySelectorAll(".student-card").forEach((card) => {
    const open = () => openStudentReport(Number(card.dataset.studentId));
    card.addEventListener("click", open);
    card.addEventListener("keydown", (e) => { if (e.key === "Enter") open(); });
  });

  studentListGrid.querySelectorAll(".student-card-remove").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      removeStudent(Number(btn.dataset.studentId));
    });
  });
}

async function removeStudent(studentId) {
  const student = state.teacherStudents.find((s) => s.user_id === studentId);
  const name = student ? student.name : "this student";
  const confirmed = confirm(
    `Remove ${name} from your student list?\n\nThis only removes them from your list - their reading history is kept, and you can re-add them later.`,
  );
  if (!confirmed) return;
  try {
    const resp = await fetch(`/api/teacher/${state.user.userId}/students/${studentId}`, { method: "DELETE" });
    if (!resp.ok) throw new Error();
    state.teacherStudents = state.teacherStudents.filter((s) => s.user_id !== studentId);
    showTeacherStudentList();
  } catch {
    alert("Couldn't remove this student - please try again.");
  }
}

el("backToStudentListBtn").onclick = showTeacherStudentList;

// Clearly-labeled sample data, per the spec: Focal has no subject/topic
// classifier yet, so this illustrates the intended view without
// pretending these numbers are derived from real documents.
const DEMO_SUBJECTS = [
  { subject: "Mathematics", topics: [
    { topic: "Calculus", level: "High difficulty" },
    { topic: "Probability", level: "Moderate difficulty" },
    { topic: "Linear Algebra", level: "Good" },
  ]},
  { subject: "Computer Science", topics: [
    { topic: "Data Structures", level: "Good" },
    { topic: "Operating Systems", level: "Moderate difficulty" },
    { topic: "Machine Learning", level: "High difficulty" },
  ]},
];

async function openStudentReport(studentId) {
  teacherStudentList.classList.add("hidden");
  teacherStudentReport.classList.remove("hidden");
  const student = state.teacherStudents.find((s) => s.user_id === studentId);
  reportStudentName.textContent = student ? student.name : "Student";
  reportStudentId.textContent = student ? `Student ID ${student.external_id}` : "";
  teacherOverviewGrid.innerHTML = '<p class="muted">Loading…</p>';
  difficultyAreas.innerHTML = "";
  teacherSessionsBody.innerHTML = "";

  try {
    const resp = await fetch(`/api/teacher/students/${studentId}/report`);
    if (!resp.ok) throw new Error();
    const d = await resp.json();

    teacherOverviewGrid.innerHTML = [
      statBlock(`${d.performance_pct}%`, "overall learning performance"),
      statBlock(d.session_count, "reading sessions"),
      statBlock(d.documents_completed, "documents completed"),
      statBlock(d.struggle_events, "struggle events"),
    ].join("");

    difficultyAreas.innerHTML = d.areas_of_difficulty.length
      ? d.areas_of_difficulty.map(difficultyItemHtml).join("")
      : '<p class="muted">No difficulty patterns detected yet - this student hasn\'t triggered any struggle events.</p>';

    teacherSessionsBody.innerHTML = d.recent_sessions.length
      ? d.recent_sessions.map((s) => `
          <tr>
            <td>${escapeHtml(s.document)}</td>
            <td>${new Date(s.started_at * 1000).toLocaleDateString()}</td>
            <td>${Math.round(s.duration_seconds / 60)} min</td>
          </tr>`).join("")
      : '<tr><td colspan="3" class="muted">No sessions recorded yet.</td></tr>';
  } catch {
    teacherOverviewGrid.innerHTML = '<p class="error-text">Couldn\'t load this student\'s report.</p>';
  }

  subjectBreakdown.innerHTML = DEMO_SUBJECTS.map((group) => `
    <div class="subject-card">
      <div class="subject-name">${escapeHtml(group.subject)}</div>
      ${group.topics.map((t) => `
        <div class="topic-row">
          <span>${escapeHtml(t.topic)}</span>
          <span class="topic-level topic-level-${t.level.toLowerCase().includes("high") ? "high" : t.level.toLowerCase().includes("moderate") ? "moderate" : "good"}">${escapeHtml(t.level)}</span>
        </div>`).join("")}
    </div>`).join("");
}

// =======================================================================
// Boot: resume a saved login, or show the role-selection screen
// =======================================================================

(function boot() {
  const saved = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!saved) return;
  try {
    const user = JSON.parse(saved);
    if (user.role === "teacher") {
      fetch(`/api/teacher/${user.userId}/students`)
        .then((r) => (r.ok ? r.json() : []))
        .then((students) => enterApp(user, students))
        .catch(() => enterApp(user, []));
    } else {
      enterApp(user, []);
    }
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  }
})();
