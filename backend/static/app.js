// Front-end logic for the login / register screen.
//
// Milestone 1 goal: prove the browser can create an account and log in against
// the FastAPI backend, then call a *protected* endpoint (/api/auth/me) with the
// returned token.

// The API is served by the same server as this page, so we can use a relative
// path and never deal with CORS.
const API = "/api/auth";

// --- Token storage -------------------------------------------------------
// For this first milestone we keep tokens in localStorage so a page refresh
// stays logged in. NOTE: any JavaScript on the page can read localStorage, so
// before this app is ever exposed beyond your private Tailscale network we may
// move the refresh token into an httpOnly cookie. Fine for now.
const store = {
  get access() { return localStorage.getItem("access_token"); },
  get refresh() { return localStorage.getItem("refresh_token"); },
  set({ access_token, refresh_token }) {
    localStorage.setItem("access_token", access_token);
    localStorage.setItem("refresh_token", refresh_token);
  },
  clear() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
  },
};

// --- Theme (System / Light / Dark) -------------------------------------
// A saved "light"/"dark" is applied before first paint by an inline <head>
// script; this keeps it in sync and updates the iOS PWA chrome colour. The
// account's preferences.theme wins once the profile loads (multi-device sync).
const THEME_META = { light: "#f5f6f8", dark: "#0b0b0d" };
const darkMedia = window.matchMedia("(prefers-color-scheme: dark)");

function applyTheme(theme) {
  const t = theme === "light" || theme === "dark" ? theme : "system";
  const root = document.documentElement;
  if (t === "system") delete root.dataset.theme;
  else root.dataset.theme = t;
  try { localStorage.setItem("theme", t); } catch (e) { /* private mode */ }

  const resolved = t === "system" ? (darkMedia.matches ? "dark" : "light") : t;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = THEME_META[resolved];
}

applyTheme((() => {
  try { return localStorage.getItem("theme") || "system"; } catch (e) { return "system"; }
})());

// While on "system", follow OS appearance changes live.
darkMedia.addEventListener("change", () => {
  let saved = "system";
  try { saved = localStorage.getItem("theme") || "system"; } catch (e) { /* ignore */ }
  if (saved === "system") applyTheme("system");
});

// --- Elements ------------------------------------------------------------
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const tabsEl = document.querySelector(".tabs");
const nameField = document.getElementById("name-field");
const form = document.getElementById("auth-form");
const submitBtn = document.getElementById("submit");
const messageEl = document.getElementById("message");
const home = document.getElementById("home");
const whoEl = document.getElementById("who");
const menuBtn = document.getElementById("menu-btn");
const sideMenu = document.getElementById("side-menu");
const menuCloseBtn = document.getElementById("menu-close");
const menuSettingsBtn = document.getElementById("menu-settings");
const logoutBtn = document.getElementById("menu-logout");
const passwordInput = document.getElementById("password");
const routineList = document.getElementById("routine-list");
const routineEmpty = document.getElementById("routine-empty");
const newFolderBtn = document.getElementById("new-folder-btn");
const editRoutinesBtn = document.getElementById("edit-routines-btn");
const routineFolderSelect = document.getElementById("routine-folder");
const importRoutineBtn = document.getElementById("import-routine-btn");
const importRoutineFile = document.getElementById("import-routine-file");

// Exercises sub-view
const exercisesBtn = document.getElementById("exercises");
const exercisesView = document.getElementById("exercises-view");
const exercisesBack = document.getElementById("exercises-back");
const exerciseSearch = document.getElementById("exercise-search");
const filterEquipmentSel = document.getElementById("filter-equipment");
const filterMuscleSel = document.getElementById("filter-muscle");
const exerciseStatus = document.getElementById("exercise-status");
const exerciseListEl = document.getElementById("exercise-list");
const exerciseAddBtn = document.getElementById("exercise-add-btn");
const exercisePickBar = document.getElementById("exercise-pick-bar");
const exercisePickAddBtn = document.getElementById("exercise-pick-add");
const exerciseCreateView = document.getElementById("exercise-create-view");
const exerciseCreateBackBtn = document.getElementById("exercise-create-back");
const addExerciseForm = document.getElementById("add-exercise-form");
const addExerciseMessage = document.getElementById("add-exercise-message");
const addExerciseSubmit = document.getElementById("add-exercise-submit");

// Active workout sub-view
const startEmptyBtn = document.getElementById("start-empty");
const startEmptyLabelEl = document.getElementById("start-empty-label");
const startEmptyTimeEl = document.getElementById("start-empty-time");
const workoutView = document.getElementById("workout-view");
const workoutBack = document.getElementById("workout-back");
const workoutDurationEl = document.getElementById("workout-duration");
const workoutVolumeEl = document.getElementById("workout-volume");
const workoutSetsEl = document.getElementById("workout-sets");
const workoutExercisesEl = document.getElementById("workout-exercises");
const workoutEmptyEl = document.getElementById("workout-empty");
const workoutAddExerciseBtn = document.getElementById("workout-add-exercise");
const workoutDetailsEl = document.getElementById("workout-details");
const workoutDetailsBtn = document.getElementById("workout-details-btn");
const workoutFinishBtn = document.getElementById("workout-finish");
const workoutDiscardBtn = document.getElementById("workout-discard");
const toastEl = document.getElementById("toast");

// Rest countdown bar
const restTimerEl = document.getElementById("rest-timer");
const restProgressEl = document.getElementById("rest-progress");
const restTimeEl = document.getElementById("rest-time");
const restMinusBtn = document.getElementById("rest-minus");
const restPlusBtn = document.getElementById("rest-plus");
const restSkipBtn = document.getElementById("rest-skip");

// Rest-length editor modal
const restEditorEl = document.getElementById("rest-editor");
const restEditorValueEl = document.getElementById("rest-editor-value");
const restEditorPlusBtn = document.getElementById("rest-editor-plus");
const restEditorMinusBtn = document.getElementById("rest-editor-minus");
const restEditorSaveBtn = document.getElementById("rest-editor-save");
const restEditorCancelBtn = document.getElementById("rest-editor-cancel");
const restEditorDefaultBtn = document.getElementById("rest-editor-default");

// Set-type editor modal (normal/warm-up/drop/failure)
const setTypeEditorEl = document.getElementById("set-type-editor");
const setTypeOptionBtns = setTypeEditorEl
  ? Array.from(setTypeEditorEl.querySelectorAll(".set-type-option"))
  : [];
const setTypeCancelBtn = document.getElementById("set-type-cancel");
const setRemoveBtn = document.getElementById("set-remove");

// Live-workout exercise ⋮ menu + the reorder popup it opens.
const exerciseMenuEl = document.getElementById("exercise-menu");
const exerciseMenuInfoBtn = document.getElementById("exercise-menu-info");
const exerciseMenuReorderBtn = document.getElementById("exercise-menu-reorder");
const exerciseMenuReplaceBtn = document.getElementById("exercise-menu-replace");
const exerciseMenuRemoveBtn = document.getElementById("exercise-menu-remove");
const exerciseMenuCancelBtn = document.getElementById("exercise-menu-cancel");
const reorderEditorEl = document.getElementById("reorder-editor");
const reorderListEl = document.getElementById("reorder-list");
const reorderDoneBtn = document.getElementById("reorder-done");
const exerciseHistoryEl = document.getElementById("exercise-history");
const exerciseHistoryTitleEl = document.getElementById("exercise-history-title");
const exerciseHistoryBodyEl = document.getElementById("exercise-history-body");
const exerciseHistoryCloseBtn = document.getElementById("exercise-history-close");
const reorderCancelBtn = document.getElementById("reorder-cancel");

// Routine editor sub-view
const newRoutineBtn = document.getElementById("new-routine");
const routineView = document.getElementById("routine-view");
const routineTitleEl = document.getElementById("routine-title");
const routineBackBtn = document.getElementById("routine-back");
const routineNameInput = document.getElementById("routine-name");
const routineRestInput = document.getElementById("routine-rest");
const routineExercisesEl = document.getElementById("routine-exercises");
const routineEmptyMsg = document.getElementById("routine-empty-msg");
const routineAddExerciseBtn = document.getElementById("routine-add-exercise");
const routineSaveBtn = document.getElementById("routine-save");
const routineShareBtn = document.getElementById("routine-share");
const routineDeleteBtn = document.getElementById("routine-delete");

// Import dialog (shared routine/workout -> name + destination folder)
const importDialogEl = document.getElementById("import-dialog");
const importNameInput = document.getElementById("import-name");
const importFolderSelect = document.getElementById("import-folder");
const importMsgEl = document.getElementById("import-msg");
const importCancelBtn = document.getElementById("import-cancel");
const importConfirmBtn = document.getElementById("import-confirm");

// History: a 3-row preview on the home screen + the full sub-view
const homeHistoryEl = document.getElementById("home-history");
const homeHistoryListEl = document.getElementById("home-history-list");
const homeHistoryMoreBtn = document.getElementById("home-history-more");
const homeCalendarEl = document.getElementById("home-calendar");
const homeCalendarGridEl = document.getElementById("home-calendar-grid");
const homeCalendarTitleEl = document.getElementById("home-calendar-title");
const historyView = document.getElementById("history-view");
const historyBackBtn = document.getElementById("history-back");
const historyStatusEl = document.getElementById("history-status");
const historyListEl = document.getElementById("history-list");
const historyDetailView = document.getElementById("history-detail-view");
const historyDetailBackBtn = document.getElementById("history-detail-back");
const historyDetailTitleEl = document.getElementById("history-detail-title");
const historyDetailMetaEl = document.getElementById("history-detail-meta");
const historyDetailDetailsEl = document.getElementById("history-detail-details");
const historyDetailExercisesEl = document.getElementById("history-detail-exercises");
const historyDetailShareBtn = document.getElementById("history-detail-share");
const historyDetailDeleteBtn = document.getElementById("history-detail-delete");
const historyDetailEditBtn = document.getElementById("history-detail-edit");
const historyDetailEditActionsEl = document.getElementById("history-detail-edit-actions");
const historyDetailAddExerciseBtn = document.getElementById("history-detail-add-exercise");
const historyDetailSaveBtn = document.getElementById("history-detail-save");
const historyDetailCancelBtn = document.getElementById("history-detail-cancel");

// Calendar sub-view (opened from the ☰ menu)
const menuCalendarBtn = document.getElementById("menu-calendar");
const calendarView = document.getElementById("calendar-view");
const calendarBackBtn = document.getElementById("calendar-back");
const calendarStatusEl = document.getElementById("calendar-status");
const calendarScrollEl = document.getElementById("calendar-scroll");
const dayPickerEl = document.getElementById("day-picker");
const dayPickerTitleEl = document.getElementById("day-picker-title");
const dayPickerListEl = document.getElementById("day-picker-list");
const dayPickerCancelBtn = document.getElementById("day-picker-cancel");
const historyLogPastBtn = document.getElementById("history-log-past");
const pastWorkoutEl = document.getElementById("past-workout-dialog");
const pastWorkoutDateInput = document.getElementById("past-workout-date");
const pastWorkoutTimeInput = document.getElementById("past-workout-time");
const pastWorkoutDurationInput = document.getElementById("past-workout-duration");
const pastWorkoutRoutineSelect = document.getElementById("past-workout-routine");
const pastWorkoutErrorEl = document.getElementById("past-workout-error");
const pastWorkoutCancelBtn = document.getElementById("past-workout-cancel");
const pastWorkoutCreateBtn = document.getElementById("past-workout-create");

// Measurements sub-view (opened from the ☰ menu)
const menuMeasurementsBtn = document.getElementById("menu-measurements");
const measurementsView = document.getElementById("measurements-view");
const measurementsBackBtn = document.getElementById("measurements-back");
const measurementsAddBtn = document.getElementById("measurements-add-btn");
const measurementsChartEl = document.getElementById("measurements-chart");
const measurementsFilterEl = document.getElementById("measurements-filter");
const measurementsStatusEl = document.getElementById("measurements-status");
const measurementsListEl = document.getElementById("measurements-list");
const measurementsListPanelEl = document.getElementById("measurements-list-panel");
const measurementsTabsEl = document.getElementById("measurements-tabs");
const measurementsTabExercisesBtn = document.getElementById("measurements-tab-exercises");
const measurementsTabListBtn = document.getElementById("measurements-tab-list");
const measurementsTabPhotosBtn = document.getElementById("measurements-tab-photos");
const progressExercisesEl = document.getElementById("progress-exercises");
const progressExerciseSearchEl = document.getElementById("progress-exercise-search");
const progressExerciseListEl = document.getElementById("progress-exercise-list");
const measurementsCompareBtn = document.getElementById("measurements-compare-btn");
const measurementsPhotosEl = document.getElementById("measurements-photos");
const measurementsCompareEl = document.getElementById("measurements-compare");
const measurementEditorView = document.getElementById("measurement-editor-view");
const measurementEditorBackBtn = document.getElementById("measurement-editor-back");
const measurementEditBtn = document.getElementById("measurement-editor-edit-btn");
const measurementEditorTitleEl = document.getElementById("measurement-editor-title");
const measurementForm = document.getElementById("measurement-form");
const measurementDateInput = document.getElementById("measurement-date");
const measurementFieldsEl = document.getElementById("measurement-fields");
const measurementPhotoInput = document.getElementById("measurement-photo");
const measurementPhotosEl = document.getElementById("measurement-photos");
const measurementMsgEl = document.getElementById("measurement-msg");
const measurementSaveBtn = document.getElementById("measurement-save");
const measurementDeleteBtn = document.getElementById("measurement-delete");
const measurementPhotoViewerEl = document.getElementById("measurement-photo-viewer");
const measurementPhotoViewerImg = document.getElementById("measurement-photo-viewer-img");
const measurementPhotoViewerPrev = document.getElementById("measurement-photo-viewer-prev");
const measurementPhotoViewerNext = document.getElementById("measurement-photo-viewer-next");
const measurementPhotoViewerClose = document.getElementById("measurement-photo-viewer-close");
const measurementPhotoViewerCount = document.getElementById("measurement-photo-viewer-count");

// Settings: a navigation list whose rows each open their own page.
const settingsView = document.getElementById("settings-view");
const settingsBackBtn = document.getElementById("settings-back");
const settingsNavRows = document.querySelectorAll("#settings-view .settings-nav-row[data-settings-nav]");
const settingsSubBackBtns = document.querySelectorAll(".settings-sub-back");

const settingsProfileView = document.getElementById("settings-profile-view");
const settingsProfileForm = document.getElementById("settings-profile-form");
const settingsProfileMsg = document.getElementById("settings-profile-msg");
const setNameInput = document.getElementById("set-name");
const setEmailInput = document.getElementById("set-email");

const settingsAccountView = document.getElementById("settings-account-view");
const settingsChangePwBtn = document.getElementById("settings-change-password-btn");
const settingsDeleteAcctBtn = document.getElementById("settings-delete-account-btn");

const settingsNotificationsView = document.getElementById("settings-notifications-view");
const setNotifyInput = document.getElementById("set-notify");
const settingsNotifyMsg = document.getElementById("settings-notify-msg");

const settingsWorkoutsView = document.getElementById("settings-workouts-view");
const setRestInput = document.getElementById("set-rest");
const settingsWorkoutsMsg = document.getElementById("settings-workouts-msg");

const settingsAppearanceView = document.getElementById("settings-appearance-view");
const setThemeSelect = document.getElementById("set-theme");
const setUnitsSelect = document.getElementById("set-units");
const settingsAppearanceMsg = document.getElementById("settings-appearance-msg");

const settingsDataView = document.getElementById("settings-data-view");
const settingsExportBtn = document.getElementById("settings-export");

const passwordView = document.getElementById("password-view");
const passwordBackBtn = document.getElementById("password-back");
const settingsPasswordForm = document.getElementById("settings-password-form");
const settingsPasswordMsg = document.getElementById("settings-password-msg");
const setCurPwInput = document.getElementById("set-cur-pw");
const setNewPwInput = document.getElementById("set-new-pw");

const deleteView = document.getElementById("delete-view");
const deleteBackBtn = document.getElementById("delete-back");
const setDeleteEmailInput = document.getElementById("set-delete-email");
const settingsDeleteMsg = document.getElementById("settings-delete-msg");
const settingsDeleteBtn = document.getElementById("settings-delete");

// Progress-photo lock: the Settings sub-view and the unlock prompt.
const settingsPhotoPinBtn = document.getElementById("settings-photo-pin-btn");
const photoPinView = document.getElementById("photo-pin-view");
const photoPinBackBtn = document.getElementById("photo-pin-back");
const photoPinTitleEl = document.getElementById("photo-pin-title");
const photoPinForm = document.getElementById("photo-pin-form");
const photoPinCurrentField = document.getElementById("photo-pin-current-field");
const photoPinCurrentInput = document.getElementById("photo-pin-current");
const photoPinNewInput = document.getElementById("photo-pin-new");
const photoPinConfirmInput = document.getElementById("photo-pin-confirm");
const photoPinMsg = document.getElementById("photo-pin-msg");
const photoPinSaveBtn = document.getElementById("photo-pin-save");
const photoPinRemoveBtn = document.getElementById("photo-pin-remove");
const photoPinDialogEl = document.getElementById("photo-pin-dialog");
const photoPinInput = document.getElementById("photo-pin-input");
const photoPinDialogErr = document.getElementById("photo-pin-dialog-err");
const photoPinOkBtn = document.getElementById("photo-pin-ok");
const photoPinCancelBtn = document.getElementById("photo-pin-cancel");
const photoPinForgotBtn = document.getElementById("photo-pin-forgot");

// Full JSON backup export / import (Settings)
const settingsExportJsonBtn = document.getElementById("settings-export-json");
const settingsImportBtn = document.getElementById("settings-import-btn");
const settingsImportFile = document.getElementById("settings-import-file");
const settingsDataMsg = document.getElementById("settings-data-msg");

// Trash sub-view (opened from the ☰ menu)
const menuTrashBtn = document.getElementById("menu-trash");
const trashView = document.getElementById("trash-view");
const trashBackBtn = document.getElementById("trash-back");
const trashStatusEl = document.getElementById("trash-status");
const trashListEl = document.getElementById("trash-list");

// Active-workout save status line
const workoutSaveStateEl = document.getElementById("workout-save-state");

// The logged-in user's profile (from /api/auth/me), kept for the Settings screen.
let currentUser = null;

// The user's routines + folders, loaded from the backend after login.
let routines = [];
let folders = [];
let editMode = false;   // home-screen "Edit" toggle: shows reorder / rename / delete

// Current mode: "login" or "register".
let mode = "login";

function setMode(next) {
  mode = next;
  const registering = mode === "register";

  tabLogin.classList.toggle("is-active", !registering);
  tabRegister.classList.toggle("is-active", registering);
  nameField.hidden = !registering;                       // name is only needed to register
  submitBtn.textContent = registering ? "Create account" : "Log in";
  passwordInput.autocomplete = registering ? "new-password" : "current-password";
  showMessage("");                                       // clear any old error
}

// Show an error (red) or an "ok" message (green).
function showMessage(text, kind = "error") {
  messageEl.textContent = text;
  messageEl.dataset.kind = kind;
}

tabLogin.addEventListener("click", () => setMode("login"));
tabRegister.addEventListener("click", () => setMode("register"));

// --- Submit (register or login) -----------------------------------------
form.addEventListener("submit", async (event) => {
  event.preventDefault();                                // don't reload the page
  submitBtn.disabled = true;

  const email = document.getElementById("email").value.trim();
  const password = passwordInput.value;
  const displayName = document.getElementById("display_name").value.trim();

  const path = mode === "register" ? "/register" : "/login";
  const payload = mode === "register"
    ? { email, display_name: displayName, password }
    : { email, password };

  try {
    const res = await fetch(API + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    // Try to read the JSON body even on errors (FastAPI puts errors in "detail").
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      showMessage(detailToText(data.detail) || "Something went wrong. Please try again.");
      return;
    }

    store.set(data);          // save the access + refresh tokens
    await loadProfile();      // prove the access token actually works
  } catch (err) {
    showMessage("Could not reach the server.");
  } finally {
    submitBtn.disabled = false;
  }
});

// FastAPI validation errors put "detail" as a list of objects; simple errors
// use a plain string. This turns either into readable text.
function detailToText(detail) {
  if (!detail) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(" ");
  return "";
}

// --- Share: download a routine/workout as a .json file someone else imports ---
function slugify(name) {
  return (
    (name || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") ||
    "workout"
  );
}

// Fetches a GET .../share endpoint and saves the result as a downloaded file,
// the same way the Settings JSON backup does it (see settingsExportJsonBtn).
async function downloadShare(url, fallbackName) {
  try {
    const res = await authFetch(url);
    if (!res.ok) {
      showToast("Could not export.");
      return;
    }
    const doc = await res.json();
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = `${slugify(doc.name || fallbackName)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch (err) {
    showToast(err.message || "Could not reach the server.");
  }
}

// --- Protected call: who am I? ------------------------------------------
let profileRetries = 0;
async function loadProfile() {
  try {
    const res = await authFetch(API + "/me");   // authFetch refreshes a stale token
    if (!res.ok) {
      store.clear();
      showLoggedOut();
      return;
    }
    profileRetries = 0;
    showLoggedIn(await res.json());
  } catch (err) {
    if (err instanceof TransientNetworkError && profileRetries < 5) {
      // Server unreachable, but the tokens may be perfectly valid -- don't log
      // the user out. Back off and try again.
      profileRetries += 1;
      setTimeout(loadProfile, 3000);
      return;
    }
    if (err instanceof TransientNetworkError) {
      // Gave up retrying -- show the login form so the screen isn't stuck blank,
      // but KEEP the tokens so a refresh reconnects without re-entering a password.
      form.hidden = false;
      tabsEl.hidden = false;
      showMessage("Can't reach the server. Check your connection and reload.");
      return;
    }
    // authFetch already cleared tokens + showed the login form on a hard 401.
    showLoggedOut();
  }
}

// The mutually-exclusive top-level screens. Every navigation goes through
// showView() so exactly one is ever visible.
const ALL_VIEWS = [
  home, exercisesView, exerciseCreateView, workoutView, routineView,
  historyView, historyDetailView, calendarView, measurementsView,
  measurementEditorView, settingsView, settingsProfileView, settingsAccountView,
  settingsNotificationsView, settingsWorkoutsView, settingsAppearanceView,
  settingsDataView, passwordView, photoPinView, deleteView, trashView,
];

function showView(el) {
  for (const v of ALL_VIEWS) v.hidden = v !== el;
  // The ☰ menu button lives in the shared header but only makes sense on home.
  menuBtn.hidden = el !== home;
  // Leaving the workout screen only detaches the bar -- the countdown keeps
  // running and re-appears when you come back.
  if (el !== workoutView) hideRestTimer();

  // Play a short enter animation on the screen we just revealed. Removing then
  // re-adding the class (with a forced reflow between) restarts it on rapid nav.
  el.classList.remove("view-enter");
  void el.offsetWidth;
  el.classList.add("view-enter");
}

// Fixed-overlay show/hide with an enter + exit animation. The element must be
// hidden via the `hidden` attribute; CSS animates `.overlay-in` / `.overlay-out`.
// A per-element token makes a reopen safely cancel an in-flight close.
function openOverlay(el) {
  el._ovToken = (el._ovToken || 0) + 1;
  if (el._ovTimer) { clearTimeout(el._ovTimer); el._ovTimer = null; }
  el.classList.remove("overlay-out");
  el.hidden = false;
  void el.offsetWidth;
  el.classList.add("overlay-in");
}
function closeOverlay(el) {
  if (el.hidden) return;
  const token = el._ovToken = (el._ovToken || 0) + 1;
  el.classList.remove("overlay-in");
  el.classList.add("overlay-out");
  const finish = () => {
    if (el._ovToken !== token) return;   // a reopen superseded this close
    el.removeEventListener("animationend", onEnd);
    if (el._ovTimer) { clearTimeout(el._ovTimer); el._ovTimer = null; }
    el.hidden = true;
    el.classList.remove("overlay-out");
  };
  const onEnd = (e) => { if (e.target === el) finish(); };
  el.addEventListener("animationend", onEnd);
  el._ovTimer = setTimeout(finish, 280);   // fallback: reduced motion / missed event
}

// --- App-styled confirm / prompt (replaces window.confirm / window.prompt) ---
const confirmDialogEl = document.getElementById("confirm-dialog");
const confirmTitleEl = document.getElementById("confirm-title");
const confirmBodyEl = document.getElementById("confirm-body");
const confirmInputEl = document.getElementById("confirm-input");
const confirmOkBtn = document.getElementById("confirm-ok");
const confirmCancelBtn = document.getElementById("confirm-cancel");
let confirmResolve = null;

// appConfirm({title, body, confirmLabel, cancelLabel, danger, prompt})
//   -> Promise. Without `prompt`: resolves true / false.
//      With `prompt: {value, placeholder}`: resolves the trimmed string, or null.
function appConfirm({
  title,
  body = "",
  confirmLabel = "OK",
  cancelLabel = "Cancel",
  danger = false,
  prompt = null,
} = {}) {
  return new Promise((resolve) => {
    confirmResolve = resolve;
    confirmTitleEl.textContent = title || "";
    confirmBodyEl.textContent = body;
    confirmOkBtn.textContent = confirmLabel;
    confirmCancelBtn.textContent = cancelLabel;
    confirmOkBtn.classList.toggle("btn-danger", danger);
    confirmOkBtn.classList.toggle("submit", !danger);

    if (prompt) {
      confirmInputEl.hidden = false;
      confirmInputEl.value = prompt.value || "";
      confirmInputEl.placeholder = prompt.placeholder || "";
    } else {
      confirmInputEl.hidden = true;
      confirmInputEl.value = "";
    }

    openOverlay(confirmDialogEl);
    setTimeout(() => (prompt ? confirmInputEl : confirmOkBtn).focus(), 50);
  });
}

function resolveConfirm(value) {
  if (!confirmResolve) return;
  const done = confirmResolve;
  confirmResolve = null;
  closeOverlay(confirmDialogEl);
  done(value);
}

confirmOkBtn.addEventListener("click", () => {
  resolveConfirm(confirmInputEl.hidden ? true : confirmInputEl.value.trim());
});
confirmCancelBtn.addEventListener("click", () => {
  resolveConfirm(confirmInputEl.hidden ? false : null);
});
confirmDialogEl.addEventListener("click", (e) => {
  if (e.target === confirmDialogEl) resolveConfirm(confirmInputEl.hidden ? false : null);
});
document.addEventListener("keydown", (e) => {
  if (confirmDialogEl.hidden) return;
  if (e.key === "Escape") resolveConfirm(confirmInputEl.hidden ? false : null);
  else if (e.key === "Enter" && !confirmInputEl.hidden) {
    resolveConfirm(confirmInputEl.value.trim());
  }
});

// --- Progress-photo lock ------------------------------------------------
// A low-friction privacy gate for the Progress > Photos timeline. The PIN is
// checked server-side (POST /api/auth/photo-pin/verify); `photoUnlocked` is a
// per-document flag that re-locks on reload, on backgrounding the app, on
// logout, and after PHOTO_LOCK_MS of being unlocked. This only hides the photos
// in the UI -- the blobs are still reachable through the API and a data export.
let photoUnlocked = false;
let photoLockTimer = null;
const PHOTO_LOCK_MS = 5 * 60 * 1000;

function pinRequired() {
  return !!currentUser?.photo_pin_set;
}

function lockPhotos() {
  photoUnlocked = false;
  clearTimeout(photoLockTimer);
  photoLockTimer = null;
  photoFeed = [];
  photoFeedLoaded = false;
  if (photoThumbObserver) photoThumbObserver.disconnect();
  if (measurementPhotoViewerEl && !measurementPhotoViewerEl.hidden) closePhotoViewer();
}

function armPhotoLockTimer() {
  clearTimeout(photoLockTimer);
  photoLockTimer = setTimeout(lockPhotos, PHOTO_LOCK_MS);
}

// Resolves true once the photos are unlocked (or no PIN is set), false if the
// user dismissed the prompt.
async function ensurePhotoUnlock() {
  if (!pinRequired() || photoUnlocked) return true;
  const ok = await openPhotoPinDialog();
  if (ok) {
    photoUnlocked = true;
    armPhotoLockTimer();
  }
  return ok;
}

let photoPinDialogResolve = null;

function openPhotoPinDialog() {
  return new Promise((resolve) => {
    photoPinDialogResolve = resolve;
    photoPinInput.value = "";
    photoPinDialogErr.textContent = "";
    openOverlay(photoPinDialogEl);
    setTimeout(() => photoPinInput.focus(), 50);
  });
}

function closePhotoPinDialog(result) {
  if (!photoPinDialogResolve) return;
  const done = photoPinDialogResolve;
  photoPinDialogResolve = null;
  closeOverlay(photoPinDialogEl);
  done(result);
}

async function submitPhotoPinDialog() {
  const pin = photoPinInput.value.trim();
  if (!pin) return;
  photoPinOkBtn.disabled = true;
  try {
    const res = await authFetch(API + "/photo-pin/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (res.status === 204) {
      closePhotoPinDialog(true);
      return;
    }
    photoPinDialogErr.textContent = "Incorrect PIN.";
    photoPinInput.value = "";
    photoPinInput.focus();
  } catch (err) {
    photoPinDialogErr.textContent = err.message || "Could not reach the server.";
  } finally {
    photoPinOkBtn.disabled = false;
  }
}

photoPinOkBtn.addEventListener("click", submitPhotoPinDialog);
photoPinCancelBtn.addEventListener("click", () => closePhotoPinDialog(false));
photoPinDialogEl.addEventListener("click", (e) => {
  if (e.target === photoPinDialogEl) closePhotoPinDialog(false);
});
photoPinInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); submitPhotoPinDialog(); }
});
document.addEventListener("keydown", (e) => {
  if (!photoPinDialogEl.hidden && e.key === "Escape") closePhotoPinDialog(false);
});

// "Forgot PIN?" -> confirm with the account password -> clear the lock. Anyone
// with the password already has full access, so this grants nothing new.
photoPinForgotBtn.addEventListener("click", async () => {
  const pw = await appConfirm({
    title: "Remove photo lock?",
    body: "Enter your account password to turn off the progress-photo PIN.",
    confirmLabel: "Remove lock",
    prompt: { placeholder: "Account password" },
  });
  if (!pw) return;
  try {
    const res = await authFetch(API + "/photo-pin", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    if (res.status === 204) {
      if (currentUser) currentUser.photo_pin_set = false;
      showToast("Photo lock removed");
      closePhotoPinDialog(true);
    } else {
      photoPinDialogErr.textContent = "That password didn't match.";
    }
  } catch (err) {
    photoPinDialogErr.textContent = err.message || "Could not reach the server.";
  }
});

// Re-lock whenever the app is hidden (task switch, screen off, tab change).
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") lockPhotos();
});

// A placeholder shown in place of the timeline / compare view while locked.
function renderPhotoLockedState(container) {
  container.replaceChildren();
  const box = document.createElement("div");
  box.className = "photo-locked";
  const glyph = document.createElement("div");
  glyph.className = "photo-locked-glyph";
  glyph.textContent = "🔒";
  const text = document.createElement("p");
  text.textContent = "Your progress photos are locked.";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "submit";
  btn.textContent = "Unlock";
  btn.addEventListener("click", async () => {
    if (await ensurePhotoUnlock()) renderMeasurements();
  });
  box.append(glyph, text, btn);
  container.append(box);
}

function showLoggedIn(user) {
  currentUser = user;
  editMode = false;
  applyTheme(user.preferences?.theme || "system");   // account choice wins
  form.hidden = true;
  tabsEl.hidden = true;
  showView(home);
  whoEl.textContent = user.display_name;
  loadRoutines();
  loadActiveWorkout();
  loadHomeHistory();
}

function showLoggedOut() {
  form.hidden = false;
  tabsEl.hidden = false;
  for (const v of ALL_VIEWS) v.hidden = true;
  menuBtn.hidden = true;
  closeSideMenu();
  lockPhotos();
  stopDurationTimer();
  endRestTimer();
  activeWorkout = null;
  resetWorkoutSaveState();   // stop retries; keep any WAL entry for next login
  refreshStartButton();
}

function moveBtn(dir, disabled, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "routine-move";
  b.textContent = dir < 0 ? "▲" : "▼";
  b.setAttribute("aria-label", dir < 0 ? "Move up" : "Move down");
  b.disabled = disabled;
  b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return b;
}

// ✕ in the same boxed style as moveBtn, for removing an exercise.
function removeBtn(onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "routine-move exercise-remove";
  b.textContent = "✕";
  b.setAttribute("aria-label", "Remove exercise");
  b.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  return b;
}

// Folders, each holding its routine rows. "Edit" mode reveals reorder / rename /
// delete controls; otherwise it's just tappable folder headers + routine names.
function renderFolders() {
  routineList.replaceChildren();
  routineEmpty.hidden = true;   // each folder shows its own empty state now
  editRoutinesBtn.textContent = editMode ? "Done" : "Edit";
  newFolderBtn.hidden = !editMode;
  importRoutineBtn.hidden = !editMode;

  const nonDefault = folders.filter((f) => !f.is_default);

  folders.forEach((folder) => {
    const section = document.createElement("div");
    section.className = "folder" + (folder.collapsed ? " folder--collapsed" : "");

    const mine = routines.filter((r) => r.folder_id === folder.id);

    // A div (not a button) so the edit-mode buttons can nest inside it.
    const head = document.createElement("div");
    head.className = "folder-head";
    head.setAttribute("role", "button");
    head.tabIndex = 0;
    head.addEventListener("click", () => toggleFolder(folder));
    head.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleFolder(folder); }
    });

    const chevron = document.createElement("span");
    chevron.className = "folder-chevron";
    chevron.textContent = "▾";
    const nameEl = document.createElement("span");
    nameEl.className = "folder-name";
    nameEl.textContent = folder.name;
    const countEl = document.createElement("span");
    countEl.className = "folder-count";
    countEl.textContent = `(${mine.length})`;
    head.append(chevron, nameEl, countEl);

    if (editMode) {
      const di = nonDefault.indexOf(folder);
      if (!folder.is_default) {
        head.append(
          moveBtn(-1, di === 0, () => reorderFolder(di, -1)),
          moveBtn(1, di === nonDefault.length - 1, () => reorderFolder(di, 1)),
        );
      }
      const ren = document.createElement("button");
      ren.type = "button";
      ren.className = "folder-edit-btn";
      ren.textContent = "✎";
      ren.setAttribute("aria-label", "Rename folder");
      ren.addEventListener("click", (e) => { e.stopPropagation(); renameFolder(folder); });
      head.append(ren);
      if (!folder.is_default) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "folder-edit-btn";
        del.textContent = "🗑";
        del.setAttribute("aria-label", "Delete folder");
        del.addEventListener("click", (e) => { e.stopPropagation(); deleteFolder(folder); });
        head.append(del);
      }
    }

    section.append(head);

    if (!folder.collapsed) {
      const body = document.createElement("div");
      body.className = "folder-body";
      if (mine.length === 0) {
        const empty = document.createElement("p");
        empty.className = "folder-empty";
        empty.textContent = "No routines here yet.";
        body.append(empty);
      }
      mine.forEach((routine, i) => {
        const row = document.createElement("div");
        row.className = "routine-row";

        const nameBtn = document.createElement("button");
        nameBtn.type = "button";
        nameBtn.className = "routine-name-btn";

        const rTitle = document.createElement("span");
        rTitle.className = "routine-name-title";
        rTitle.textContent = routine.name;

        const rSub = document.createElement("span");
        rSub.className = "routine-name-sub";
        const exNames = ((routine.content && routine.content.exercises) || [])
          .map((e) => e.name)
          .filter(Boolean);
        rSub.textContent = exNames.length
          ? exNames.slice(0, 6).join(" · ") +
            (exNames.length > 6 ? `  +${exNames.length - 6}` : "")
          : "No exercises yet";

        nameBtn.append(rTitle, rSub);
        nameBtn.addEventListener("click", () => startRoutine(routine));
        row.append(nameBtn);

        if (editMode) {
          row.append(
            moveBtn(-1, i === 0, () => moveRoutineInFolder(folder, mine, i, -1)),
            moveBtn(1, i === mine.length - 1, () => moveRoutineInFolder(folder, mine, i, 1)),
          );
          const menu = document.createElement("button");
          menu.type = "button";
          menu.className = "routine-menu";
          menu.textContent = "⋮";
          menu.setAttribute("aria-label", "Edit routine");
          menu.addEventListener("click", () => openRoutineEditor(routine));
          row.append(menu);
        }

        body.append(row);
      });
      section.append(body);
    }

    routineList.append(section);
  });
}

logoutBtn.addEventListener("click", () => {
  closeSideMenu();
  store.clear();
  showLoggedOut();
  showMessage("");
});

// --- Exercises --------------------------------------------------------------
const EXERCISES_API = "/api/exercises";

// Where seeded exercise demo images live (bundled under backend/static/exercises/
// as "<slug>/0.jpg"). Custom exercises carry `data:` URLs instead. To serve the
// files from a CDN instead, point this at
// "https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/".
const EXERCISE_IMG_BASE = "/exercises/";

function exerciseImageSrc(ref) {
  return /^(data:|https?:)/.test(ref) ? ref : EXERCISE_IMG_BASE + ref;
}

// Alternate an <img> between its frames (~1.2s each) for a GIF-like demo. The
// loop stops on its own once the element leaves the DOM (details collapsed /
// view changed) -- renderExerciseDetail's replaceChildren() drops the node.
function animateExerciseFrames(img, urls) {
  if (!urls || urls.length < 2) return;
  let i = 0;
  const tick = () => {
    if (!img.isConnected) return;
    i = (i + 1) % urls.length;
    img.src = urls[i];
    img._frameTimer = setTimeout(tick, 1200);
  };
  img._frameTimer = setTimeout(tick, 1200);
}

// Thrown when a request can't be completed for a reason that is NOT "the session
// is dead" -- offline, a 5xx, a refresh that timed out. Callers that hold unsaved
// data (saveWorkout) catch this, keep their local copy, and retry later. It must
// never bounce the user to the login screen.
class TransientNetworkError extends Error {}

// Swap the refresh token for a fresh access + refresh pair. Deduped so a burst of
// parallel 401s only triggers one refresh request. Resolves to:
//   "ok"        -- new tokens stored
//   "dead"      -- the refresh token was rejected (401/403); the session is over
//   "transient" -- couldn't tell (offline / 5xx); tokens left untouched
let refreshInFlight = null;
function refreshSession() {
  if (!store.refresh) return Promise.resolve("dead");
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      // One retry on a transient failure before giving up as "transient".
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const res = await fetch(API + "/refresh", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: store.refresh }),
          });
          if (res.ok) {
            store.set(await res.json());
            return "ok";
          }
          if (res.status === 401 || res.status === 403) return "dead";
          // 5xx / anything else -> transient; wait a moment and retry once.
        } catch (err) {
          // network error -> transient
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
      return "transient";
    })().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

// fetch() with the access token attached. On a 401 we try to refresh the session
// once and retry. A *rejected* refresh drops back to the login form; a refresh
// that merely couldn't be reached raises TransientNetworkError instead, so a
// server blip or lost connection never logs the user out mid-workout.
async function authFetch(path, options = {}, retried = false) {
  let res;
  try {
    res = await fetch(path, {
      ...options,
      headers: { ...(options.headers || {}), Authorization: "Bearer " + store.access },
    });
  } catch (err) {
    throw new TransientNetworkError("Could not reach the server.");
  }

  if (res.status !== 401) return res;

  if (!retried) {
    const outcome = await refreshSession();
    if (outcome === "ok") return authFetch(path, options, true);
    if (outcome === "transient") {
      throw new TransientNetworkError("Could not reach the server.");
    }
  }

  store.clear();
  showLoggedOut();
  throw new Error("Session expired. Please log in again.");
}

// When set, the Exercises view acts as a picker: tapping a row calls this with
// the chosen exercise instead of expanding its details. exercisesReturnTo is the
// view to show again when the picker closes.
let exercisePickHandler = null;
let exercisesReturnTo = home;
// While picking: the chosen exercise ids, in tap order. Committed all at once.
let pickSelectedIds = [];
// Single-pick mode (Replace exercise): a tap selects just that one row.
let pickSingle = false;

// Show/refresh the "Add N exercises" bar (visible only in picker mode).
function updatePickBar() {
  const picking = !!exercisePickHandler;
  exercisePickBar.hidden = !picking;
  const n = pickSelectedIds.length;
  if (pickSingle) {
    exercisePickAddBtn.textContent = n ? "Replace exercise" : "Select a replacement";
  } else {
    exercisePickAddBtn.textContent = n
      ? `Add ${n} exercise${n === 1 ? "" : "s"}`
      : "Select exercises to add";
  }
  exercisePickAddBtn.disabled = !n;
}

// openExercises()                      -> browse the library from the home screen
// openExercises({ onPick, returnTo })  -> pick exercises for another view.
//   onPick is called ONCE with an array of the chosen exercise objects.
//   single: only one exercise can be selected (used by Replace exercise).
function openExercises({ onPick = null, returnTo = home, single = false } = {}) {
  exercisePickHandler = onPick;
  pickSingle = single;
  exercisesReturnTo = returnTo;
  pickSelectedIds = [];
  exerciseSearch.value = "";        // always start a fresh search
  filterEquipmentSel.value = "";
  filterMuscleSel.value = "";
  filterEquipmentSel.classList.remove("is-active");
  filterMuscleSel.classList.remove("is-active");
  updatePickBar();
  showView(exercisesView);
  loadExercises();
}

function closeExercises() {
  const back = exercisesReturnTo;
  exercisePickHandler = null;
  exercisesReturnTo = home;
  pickSelectedIds = [];
  pickSingle = false;
  updatePickBar();
  showView(back);
}

exercisePickAddBtn.addEventListener("click", () => {
  if (!exercisePickHandler || !pickSelectedIds.length) return;
  const byId = new Map(allExercises.map((e) => [e.id, e]));
  const chosen = pickSelectedIds.map((id) => byId.get(id)).filter(Boolean);
  exercisePickHandler(chosen);   // handler does the appends + closeExercises + render
});

exercisesBtn.addEventListener("click", () => openExercises());
exercisesBack.addEventListener("click", closeExercises);

// null = creating a new exercise; a uuid = editing that custom exercise.
let editingExerciseId = null;

// Up to 2 `data:` URLs for a custom exercise's example photos, edited in the form.
let editorExerciseImages = [];
const EXERCISE_MAX_IMAGES = 2;
const exImagesInput = document.getElementById("ex-images");
const exImagesListEl = document.getElementById("ex-images-list");

function renderEditorExerciseImages() {
  exImagesListEl.replaceChildren();
  editorExerciseImages.forEach((src, i) => {
    const thumb = document.createElement("div");
    thumb.className = "measurement-photo-thumb";
    const img = document.createElement("img");
    img.src = src;
    img.alt = `Example photo ${i + 1}`;
    thumb.append(img);
    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "measurement-photo-remove";
    rm.textContent = "✕";
    rm.setAttribute("aria-label", "Remove photo");
    rm.addEventListener("click", () => {
      editorExerciseImages.splice(i, 1);
      renderEditorExerciseImages();
    });
    thumb.append(rm);
    exImagesListEl.append(thumb);
  });
  exImagesInput.hidden = editorExerciseImages.length >= EXERCISE_MAX_IMAGES;
}

exImagesInput.addEventListener("change", async () => {
  const files = [...(exImagesInput.files || [])];
  exImagesInput.value = "";
  const room = EXERCISE_MAX_IMAGES - editorExerciseImages.length;
  if (room <= 0 || files.length === 0) return;
  for (const file of files.slice(0, room)) {
    try {
      editorExerciseImages.push(await downscaleImage(file, 1024, 0.7));
    } catch (err) {
      addExerciseMessage.textContent = err.message || "Could not read that image.";
    }
  }
  renderEditorExerciseImages();
});

// Open the shared create/edit form. Pass an exercise to edit it, or nothing to
// add a new one.
function openExerciseEditor(ex = null) {
  addExerciseForm.reset();
  addExerciseMessage.textContent = "";
  editingExerciseId = ex ? ex.id : null;
  editorExerciseImages = ex && Array.isArray(ex.images)
    ? ex.images.filter((s) => typeof s === "string" && s.startsWith("data:")).slice(0, EXERCISE_MAX_IMAGES)
    : [];
  renderEditorExerciseImages();

  const title = document.getElementById("exercise-create-title");
  if (ex) {
    document.getElementById("ex-name").value = ex.name || "";
    document.getElementById("ex-tracking").value =
      TRACKING[ex.tracking_type] ? ex.tracking_type : "weight_reps";
    document.getElementById("ex-category").value = ex.category || "";
    document.getElementById("ex-equipment").value = ex.equipment || "";
    document.getElementById("ex-muscles").value = (ex.primary_muscles || []).join(", ");
    document.getElementById("ex-secondary-muscles").value =
      (ex.secondary_muscles || []).join(", ");
    document.getElementById("ex-instructions").value =
      (ex.instructions || []).join("\n");
    title.textContent = "Edit exercise";
    addExerciseSubmit.textContent = "Save changes";
  } else {
    title.textContent = "New exercise";
    addExerciseSubmit.textContent = "Save exercise";
  }

  showView(exerciseCreateView);
  document.getElementById("ex-name").focus();
}

exerciseAddBtn.addEventListener("click", () => openExerciseEditor(null));
exerciseCreateBackBtn.addEventListener("click", () => {
  editingExerciseId = null;
  showView(exercisesView);
});

// The whole library, loaded once; search + filters run client-side over it.
let allExercises = [];

async function loadExercises() {
  exerciseStatus.textContent = "Loading…";
  exerciseListEl.replaceChildren();
  try {
    const res = await authFetch(EXERCISES_API);
    if (!res.ok) {
      exerciseStatus.textContent = "Could not load exercises.";
      return;
    }
    allExercises = await res.json();
    populateExerciseOptions();
    applyExerciseFilters();
  } catch (err) {
    exerciseStatus.textContent = err.message || "Could not reach the server.";
  }
}

// Distinct taxonomy values from the loaded library, feeding both the filter
// dropdowns and the "New exercise" form's suggestion menus.
let equipmentOptions = [];
let muscleOptions = [];
let categoryOptions = [];

function populateExerciseOptions() {
  const equip = new Set();
  const muscles = new Set();
  const categories = new Set();
  for (const ex of allExercises) {
    if (ex.equipment) equip.add(ex.equipment);
    if (ex.category) categories.add(ex.category);
    for (const m of ex.primary_muscles || []) muscles.add(m);
  }
  equipmentOptions = [...equip].sort();
  muscleOptions = [...muscles].sort();
  categoryOptions = [...categories].sort();

  fillOptions(filterEquipmentSel, "All equipment", equipmentOptions);
  fillOptions(filterMuscleSel, "All body parts", muscleOptions);
}

// A cross-platform autocomplete menu (native <datalist> is unreliable on iOS).
// getOptions() returns the current candidate list; `multi` treats the input as
// a comma-separated list and completes the segment after the last comma.
function attachSuggest(input, getOptions, { multi = false } = {}) {
  const field = input.closest(".field") || input.parentElement;
  field.classList.add("field--suggest");
  const menu = document.createElement("div");
  menu.className = "suggest-menu";
  menu.hidden = true;
  field.append(menu);

  const currentToken = () => {
    const raw = multi ? input.value.split(",").pop() : input.value;
    return raw.trim();
  };
  const setToken = (val) => {
    if (!multi) { input.value = val; return; }
    const parts = input.value.split(",");
    parts[parts.length - 1] = ` ${val}`;
    input.value = parts.join(",").trimStart();
  };

  function render() {
    const t = currentToken().toLowerCase();
    const chosen = multi
      ? new Set(input.value.split(",").map((s) => s.trim().toLowerCase()))
      : new Set();
    const matches = getOptions()
      .filter((o) => o.toLowerCase().includes(t) && !chosen.has(o.toLowerCase()))
      .slice(0, 8);
    if (!matches.length || (matches.length === 1 && matches[0].toLowerCase() === t)) {
      menu.hidden = true;
      return;
    }
    menu.replaceChildren(
      ...matches.map((o) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "suggest-item";
        item.textContent = o;
        item.addEventListener("mousedown", (e) => {
          e.preventDefault();   // fire before the input's blur, keep focus
          setToken(o);
          menu.hidden = true;
          input.focus();
        });
        return item;
      }),
    );
    menu.hidden = false;
  }

  input.addEventListener("input", render);
  input.addEventListener("focus", render);
  input.addEventListener("blur", () => setTimeout(() => { menu.hidden = true; }, 150));
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") menu.hidden = true; });
}

attachSuggest(document.getElementById("ex-category"), () => categoryOptions);
attachSuggest(document.getElementById("ex-equipment"), () => equipmentOptions);
attachSuggest(document.getElementById("ex-muscles"), () => muscleOptions, { multi: true });
attachSuggest(document.getElementById("ex-secondary-muscles"), () => muscleOptions, { multi: true });

function fillOptions(sel, allLabel, values) {
  const keep = sel.value;
  sel.replaceChildren();
  const first = document.createElement("option");
  first.value = "";
  first.textContent = allLabel;
  sel.append(first);
  for (const v of values) {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v.replace(/\b\w/g, (c) => c.toUpperCase());
    sel.append(opt);
  }
  sel.value = values.includes(keep) ? keep : "";
  sel.classList.toggle("is-active", Boolean(sel.value));
}

// Every whitespace-separated word in the query must appear somewhere in the
// name. Hyphens / punctuation are flattened to spaces on both sides, so
// "close grip" matches "Close-Grip Bench Press" and word order doesn't matter.
function nameMatchesQuery(name, query) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const hay = norm(name);
  return norm(query).split(" ").filter(Boolean).every((tok) => hay.includes(tok));
}

function applyExerciseFilters() {
  const q = exerciseSearch.value.trim().toLowerCase();
  const eq = filterEquipmentSel.value;
  const mu = filterMuscleSel.value;
  const filtered = allExercises.filter((ex) => {
    if (q && !nameMatchesQuery(ex.name, q)) return false;
    if (eq && ex.equipment !== eq) return false;
    if (mu && !(ex.primary_muscles || []).includes(mu)) return false;
    return true;
  });
  renderExercises(filtered, Boolean(q || eq || mu));
}

function renderExercises(items, isFiltered) {
  exerciseListEl.replaceChildren();

  if (items.length === 0) {
    exerciseStatus.textContent = isFiltered
      ? "No exercises match."
      : "No exercises yet.";
    return;
  }

  exerciseStatus.textContent = `${items.length} exercise${items.length === 1 ? "" : "s"}`;

  // Picker mode: rows toggle a selection; the "Add N" bar commits them all.
  if (exercisePickHandler) {
    for (const ex of items) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "exercise-pick";
      btn.classList.toggle("exercise-pick--selected", pickSelectedIds.includes(ex.id));

      const name = document.createElement("span");
      name.className = "exercise-pick-name";
      name.textContent = ex.name;
      btn.append(name);

      const meta = [ex.category, ex.equipment].filter(Boolean).join(" · ");
      if (meta) {
        const metaEl = document.createElement("span");
        metaEl.className = "exercise-pick-meta";
        metaEl.textContent = meta;
        btn.append(metaEl);
      }

      const check = document.createElement("span");
      check.className = "exercise-pick-check";
      check.textContent = "✓";
      btn.append(check);

      btn.addEventListener("click", () => {
        const i = pickSelectedIds.indexOf(ex.id);
        if (i >= 0) pickSelectedIds.splice(i, 1);
        else if (pickSingle) {
          pickSelectedIds = [ex.id];
          for (const el of exerciseListEl.querySelectorAll(".exercise-pick--selected")) {
            el.classList.remove("exercise-pick--selected");
          }
        } else pickSelectedIds.push(ex.id);
        btn.classList.toggle("exercise-pick--selected", pickSelectedIds.includes(ex.id));
        updatePickBar();
      });
      exerciseListEl.append(btn);
    }
    return;
  }

  for (const ex of items) {
    const row = document.createElement("details");
    row.className = "exercise";

    const summary = document.createElement("summary");
    summary.className = "exercise-name";
    summary.textContent = ex.name;
    if (ex.is_custom) {
      const tag = document.createElement("span");
      tag.className = "exercise-tag";
      tag.textContent = "custom";
      summary.append(" ", tag);
    }
    row.append(summary);

    const meta = [ex.category, ex.equipment, (ex.primary_muscles || []).join(", ")]
      .filter(Boolean)
      .join(" · ");
    if (meta) {
      const metaEl = document.createElement("p");
      metaEl.className = "exercise-meta";
      metaEl.textContent = meta;
      row.append(metaEl);
    }

    const body = document.createElement("div");
    body.className = "exercise-detail-body";
    row.append(body);

    // Load this exercise's history the first time it's expanded.
    let loaded = false;
    row.addEventListener("toggle", () => {
      if (row.open && !loaded) {
        loaded = true;
        loadExerciseDetail(ex, body);
      }
    });

    exerciseListEl.append(row);
  }
}

const exerciseStatsCache = new Map();

async function loadExerciseDetail(ex, body, opts = {}) {
  body.textContent = "Loading…";
  let stats = exerciseStatsCache.get(ex.id);
  if (!stats) {
    try {
      const res = await authFetch(`${EXERCISES_API}/${ex.id}/stats`);
      if (!res.ok) { body.textContent = "Could not load history."; return; }
      stats = await res.json();
      exerciseStatsCache.set(ex.id, stats);
    } catch (err) {
      body.textContent = err.message || "Could not reach the server.";
      return;
    }
  }
  renderExerciseDetail(ex, body, stats, opts);
}

function statTile(label, value) {
  const tile = document.createElement("div");
  tile.className = "exercise-stat";
  const l = document.createElement("span");
  l.className = "exercise-stat-label";
  l.textContent = label;
  const v = document.createElement("span");
  v.className = "exercise-stat-value";
  v.textContent = value;
  tile.append(l, v);
  return tile;
}

function renderExerciseDetail(ex, body, stats, opts = {}) {
  body.replaceChildren();

  // Custom exercises can be edited or deleted by anyone (the library is shared);
  // seeded library rows are read-only. Shown even with no history yet.
  // The Progress screen passes progressOnly -- a read-only view, no edit/delete.
  if (ex.is_custom && !opts.progressOnly) {
    const actions = document.createElement("div");
    actions.className = "exercise-detail-actions";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "ghost";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => openExerciseEditor(ex));

    const del = document.createElement("button");
    del.type = "button";
    del.className = "link-danger";
    del.textContent = "Delete";
    del.addEventListener("click", async () => {
      if (!(await appConfirm({
        title: "Delete exercise?",
        body: "Removed from the library and from any routines that use it.",
        confirmLabel: "Delete",
        danger: true,
      }))) return;
      try {
        const res = await authFetch(`${EXERCISES_API}/${ex.id}`, { method: "DELETE" });
        if (res.status !== 204 && res.status !== 404) {
          const data = await res.json().catch(() => ({}));
          showToast(detailToText(data.detail) || "Could not delete the exercise.");
          return;
        }
        exerciseStatsCache.delete(ex.id);
        await loadExercises();
        loadRoutines();
        showToast("Exercise deleted");
      } catch (err) {
        /* ignore -- authFetch already handled a dead session */
      }
    });

    actions.append(edit, del);
    body.append(actions);
  }

  // Example media: 2 stills (start / end position) that we alternate for a
  // GIF-like demo. Tap to open the lightbox. Shown even before any history.
  const imgRefs = Array.isArray(ex.images) ? ex.images.filter(Boolean) : [];
  if (imgRefs.length) {
    const urls = imgRefs.map(exerciseImageSrc);
    const figure = document.createElement("figure");
    figure.className = "exercise-media";
    const img = document.createElement("img");
    img.className = "exercise-media-img";
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = `${ex.name} demonstration`;
    // If the media isn't available (files not bundled, or a bad path), drop the
    // whole figure rather than showing a broken-image box.
    img.addEventListener("error", () => {
      clearTimeout(img._frameTimer);
      figure.remove();
    }, { once: true });
    img.src = urls[0];
    img.addEventListener("click", () => {
      clearTimeout(img._frameTimer);
      openPhotoViewer(urls, 0, { bypassLock: true });
    });
    figure.append(img);
    body.append(figure);
    animateExerciseFrames(img, urls);
  }

  // How-to steps (Exercise info popup only): first 3, then "Show all N steps".
  const steps = opts.showSteps && Array.isArray(ex.instructions)
    ? ex.instructions.filter(Boolean) : [];
  if (steps.length) {
    const ol = document.createElement("ol");
    ol.className = "exercise-steps";
    steps.forEach((text, i) => {
      const li = document.createElement("li");
      li.textContent = text;
      li.hidden = i >= 3;
      ol.append(li);
    });
    body.append(ol);
    if (steps.length > 3) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "exercise-steps-more";
      more.textContent = `Show all ${steps.length} steps`;
      more.addEventListener("click", () => {
        for (const li of ol.children) li.hidden = false;
        more.remove();
      });
      body.append(more);
    }
  }

  if (!stats.performed_count) {
    const p = document.createElement("p");
    p.className = "exercise-empty";
    p.textContent = "No history for this exercise yet.";
    body.append(p);
    return;
  }

  const mode = TRACKING[stats.tracking_type] ? stats.tracking_type : "weight_reps";
  const lb = (n) => (n == null ? "—" : `${fmtVolume(n)}`);

  // Per-session chart first (like the Measurements screen) -- needs >= 2 points.
  const CHART = {
    weight_reps:  { key: "top_weight",   fmt: (n) => String(Math.round(n)), cap: "Top-set weight per session" },
    reps:         { key: "top_reps",     fmt: (n) => String(Math.round(n)), cap: "Top reps per session" },
    time:         { key: "top_seconds",  fmt: fmtTime, cap: "Longest time per session" },
    distance_time:{ key: "top_distance", fmt: (n) => n.toFixed(1), cap: "Farthest distance per session" },
  }[mode];
  if (stats.sessions.length >= 2) {
    const chart = buildExerciseChart(stats.sessions, CHART.key, CHART.fmt);
    if (chart) {
      const cap = document.createElement("span");
      cap.className = "exercise-chart-cap";
      cap.textContent = CHART.cap;
      body.append(cap, chart);
    }
  }

  const grid = document.createElement("div");
  grid.className = "exercise-stats";
  if (mode === "weight_reps") {
    grid.append(
      statTile("Heaviest set",
        stats.heaviest_weight == null ? "—"
          : `${stats.heaviest_weight} × ${stats.heaviest_weight_reps ?? "–"}`),
      statTile("Best est. 1RM", stats.best_1rm == null ? "—" : `~${lb(stats.best_1rm)}`),
      statTile("Most reps",
        stats.most_reps == null ? "—"
          : `${stats.most_reps_weight ?? "–"} × ${stats.most_reps}`),
      statTile("Best session vol.", lb(stats.best_session_volume)),
      statTile("Total volume", lb(stats.total_volume)),
      statTile("Sessions", String(stats.performed_count)),
    );
  } else if (mode === "reps") {
    grid.append(
      statTile("Best set", stats.most_reps == null ? "—" : `${stats.most_reps} reps`),
      statTile("Total reps", stats.total_reps == null ? "—" : String(stats.total_reps)),
      statTile("Sessions", String(stats.performed_count)),
      statTile("Last", stats.last_performed ? fmtDate(stats.last_performed) : "—"),
    );
  } else if (mode === "time") {
    grid.append(
      statTile("Longest", stats.longest_seconds == null ? "—" : fmtTime(stats.longest_seconds)),
      statTile("Total time", stats.total_seconds == null ? "—" : fmtTime(stats.total_seconds)),
      statTile("Sessions", String(stats.performed_count)),
      statTile("Last", stats.last_performed ? fmtDate(stats.last_performed) : "—"),
    );
  } else {
    grid.append(
      statTile("Farthest", fmtMiles(stats.farthest_distance)),
      statTile("Best pace", fmtPace(stats.best_pace)),
      statTile("Longest", stats.longest_seconds == null ? "—" : fmtTime(stats.longest_seconds)),
      statTile("Total distance", fmtMiles(stats.total_distance)),
      statTile("Total time", stats.total_seconds == null ? "—" : fmtTime(stats.total_seconds)),
      statTile("Sessions", String(stats.performed_count)),
    );
  }
  body.append(grid);

  const list = document.createElement("div");
  list.className = "exercise-sessions";
  // newest first in the list
  [...stats.sessions].reverse().forEach((s) => {
    const rowEl = document.createElement("div");
    rowEl.className = "exercise-session";

    const main = document.createElement("span");
    main.className = "exercise-session-main";
    // Tap a session to open that workout (closing the popup if it's in one).
    main.setAttribute("role", "button");
    main.tabIndex = 0;
    const openSession = () => {
      if (!exerciseHistoryEl.hidden) closeOverlay(exerciseHistoryEl);
      openHistoryDetail(s.workout_id);
    };
    main.addEventListener("click", openSession);
    main.addEventListener("keydown", (e) => { if (e.key === "Enter") openSession(); });
    main.textContent = `${fmtDate(s.date)}  ·  ${setSummary(
      { weight: s.top_weight, reps: s.top_reps, seconds: s.top_seconds, distance: s.top_distance },
      mode,
    )}` + (mode === "weight_reps" ? `  ·  ${fmtVolume(s.volume)}` : "");
    rowEl.append(main);

    if (!opts.progressOnly) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "exercise-session-del";
      del.textContent = "✕";
      del.setAttribute("aria-label", "Delete this workout");
      del.addEventListener("click", async () => {
        if (!(await appConfirm({
          title: "Delete workout?",
          body: "It's removed from your history everywhere.",
          confirmLabel: "Delete",
          danger: true,
        }))) return;
        try {
          const res = await authFetch(`${WORKOUTS_API}/${s.workout_id}`, { method: "DELETE" });
          if (res.status !== 204 && res.status !== 404) return;
          exerciseStatsCache.delete(ex.id);
          loadExerciseDetail(ex, body);
          loadHomeHistory();
          showToast("Workout deleted");
        } catch (err) {
          /* ignore */
        }
      });
      rowEl.append(del);
    }

    list.append(rowEl);
  });
  body.append(list);
}

// Inline-SVG line chart of one per-session metric (oldest -> newest).
function buildExerciseChart(sessions, key = "top_weight", fmtY = (n) => String(Math.round(n))) {
  const pts = sessions
    .map((s) => ({ date: s.date, y: s[key] }))
    .filter((p) => p.y != null);
  if (pts.length < 2) return null;

  const W = 300, H = 120, padL = 34, padR = 8, padT = 10, padB = 18;
  const ys = pts.map((p) => p.y);
  let min = Math.min(...ys), max = Math.max(...ys);
  if (min === max) { min -= 1; max += 1; }
  const x = (i) => padL + (i / (pts.length - 1)) * (W - padL - padR);
  const y = (v) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);

  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("role", "img");

  const line = document.createElementNS(NS, "polyline");
  line.setAttribute("class", "exercise-chart-line");
  line.setAttribute("points", pts.map((p, i) => `${x(i)},${y(p.y)}`).join(" "));
  svg.append(line);

  pts.forEach((p, i) => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("class", "exercise-chart-dot");
    c.setAttribute("cx", x(i));
    c.setAttribute("cy", y(p.y));
    c.setAttribute("r", "2.5");
    svg.append(c);
  });

  const label = (tx, ty, text, anchor) => {
    const t = document.createElementNS(NS, "text");
    t.setAttribute("class", "exercise-chart-axis");
    t.setAttribute("x", tx);
    t.setAttribute("y", ty);
    if (anchor) t.setAttribute("text-anchor", anchor);
    t.textContent = text;
    svg.append(t);
  };
  label(2, y(max) + 3, fmtY(max));
  label(2, y(min) + 3, fmtY(min));
  const d = (iso) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  label(padL, H - 4, d(pts[0].date), "start");
  label(W - padR, H - 4, d(pts[pts.length - 1].date), "end");

  const wrap = document.createElement("div");
  wrap.className = "exercise-chart";
  wrap.append(svg);
  return wrap;
}

// Search + filters are client-side over the loaded library -- instant, no fetch.
exerciseSearch.addEventListener("input", applyExerciseFilters);
filterEquipmentSel.addEventListener("change", () => {
  filterEquipmentSel.classList.toggle("is-active", Boolean(filterEquipmentSel.value));
  applyExerciseFilters();
});
filterMuscleSel.addEventListener("change", () => {
  filterMuscleSel.classList.toggle("is-active", Boolean(filterMuscleSel.value));
  applyExerciseFilters();
});

// Create a new custom exercise, or save edits to an existing one. Either way the
// list is reloaded so it (and everyone else) sees the change.
addExerciseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  addExerciseSubmit.disabled = true;
  addExerciseMessage.textContent = "";
  addExerciseMessage.dataset.kind = "error";

  const name = document.getElementById("ex-name").value.trim();
  if (!name) {
    addExerciseMessage.textContent = "A name is required.";
    addExerciseSubmit.disabled = false;
    return;
  }

  const lowerList = (id) =>
    splitList(document.getElementById(id).value, ",").map((m) => m.toLowerCase());

  // The taxonomy fields are lower-cased so custom entries line up with the
  // seeded library (which is all lower-case) and the filters don't fragment.
  const payload = {
    name,
    tracking_type: document.getElementById("ex-tracking").value,
    category: document.getElementById("ex-category").value.trim().toLowerCase() || null,
    equipment: document.getElementById("ex-equipment").value.trim().toLowerCase() || null,
    primary_muscles: lowerList("ex-muscles"),
    secondary_muscles: lowerList("ex-secondary-muscles"),
    instructions: splitList(document.getElementById("ex-instructions").value, "\n"),
    images: editorExerciseImages,
  };

  const editing = editingExerciseId != null;

  try {
    const res = await authFetch(
      editing ? `${EXERCISES_API}/${editingExerciseId}` : EXERCISES_API,
      {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      addExerciseMessage.textContent =
        detailToText(data.detail) ||
        (editing ? "Could not save the exercise." : "Could not add the exercise.");
      return;
    }

    if (editing) {
      exerciseStatsCache.clear();    // session rows show names; a rename cascaded
    }
    editingExerciseId = null;
    addExerciseForm.reset();
    showView(exercisesView);
    await loadExercises();           // pick up the change + refreshed filters
    if (editing) {
      loadRoutines();               // routine displays may reference it
      loadHomeHistory();            // home preview + this-month calendar
    }
    exerciseSearch.value = data.name || name;
    applyExerciseFilters();
  } catch (err) {
    addExerciseMessage.textContent = err.message || "Could not reach the server.";
  } finally {
    addExerciseSubmit.disabled = false;
  }
});

// "a, b, c" or a multi-line string -> ["a", "b", "c"], blanks dropped.
function splitList(value, separator) {
  return value
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);
}

// --- Active workout -------------------------------------------------------
const WORKOUTS_API = "/api/workouts";

// The in-progress workout, mirrored from the backend:
//   { id, status, started_at,
//     content: { exercises: [ { exercise_id, name, notes,
//                               sets: [ { weight, reps, done } ] } ] } }
let activeWorkout = null;
let durationTimer = null;
let workoutSaveTimer = null;

// exercise_id -> { last_sets: [{weight,reps}], best_weight, best_1rm }
// Drives the PREVIOUS column, set autofill, and PR detection.
let previousByExercise = {};

function epley1rm(w, r) {
  return (Number(w) || 0) * (1 + (Number(r) || 0) / 30);
}

// --- Exercise tracking modes ---------------------------------------------
const TRACKING = {
  weight_reps:  { fields: ["weight", "reps"],     heads: ["LBS", "REPS"] },
  reps:         { fields: ["reps"],               heads: ["REPS"] },
  time:         { fields: ["seconds"],            heads: ["TIME"] },
  distance_time:{ fields: ["distance", "seconds"], heads: ["MI", "TIME"] },
};

function trackingOf(entry) {
  const t = entry && entry.tracking_type;
  return TRACKING[t] ? t : "weight_reps";
}

function emptySetFor(mode, extra = {}) {
  const s = { set_type: "normal", ...extra };
  for (const f of (TRACKING[mode] || TRACKING.weight_reps).fields) s[f] = null;
  return s;
}

// Warm-up / drop set / failure -- a per-set tag, separate from tracking-mode
// fields and the "done" checkbox. Persisted in set_type, default "normal".
const SET_TYPES = {
  normal:  { label: "Normal",   badge: "" },
  warmup:  { label: "Warm-up",  badge: "W" },
  dropset: { label: "Drop set", badge: "D" },
  failure: { label: "Failure",  badge: "F" },
};

// Small corner badge for a tagged (non-normal) set, or null for a normal one.
// Shared by the live workout, routine editor, and read-only history so the
// visual treatment stays identical everywhere.
function setTypeBadge(set) {
  const type = SET_TYPES[set && set.set_type] ? set.set_type : "normal";
  if (type === "normal") return null;
  const span = document.createElement("span");
  span.className = `set-type-badge set-type-badge--${type}`;
  span.textContent = SET_TYPES[type].badge;
  return span;
}

function parseTime(v) {
  v = String(v == null ? "" : v).trim();
  if (!v) return null;
  if (v.includes(":")) {
    let sec = 0;
    for (const p of v.split(":")) sec = sec * 60 + (parseInt(p, 10) || 0);
    return sec || null;
  }
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}
const fmtTime = (sec) => formatDuration((Number(sec) || 0) * 1000);
const fmtMiles = (n) => (n == null ? "–" : `${Number(n).toFixed(1)} mi`);
const fmtPace = (secPerMi) =>
  secPerMi == null ? "–" : `${formatDuration(secPerMi * 1000)} /mi`;

// Time boxes use the number pad, which has no ":" key -- so the colon is put in
// as you type: the last two digits are the smaller unit. "130" -> "1:30".
function autoColon(raw) {
  const digits = String(raw).replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return "";
  const d = digits.padStart(3, "0");
  return `${d.slice(0, -2)}:${d.slice(-2)}`;
}
// Cardio set times are hours:minutes ("1:30" = 1 h 30 min), stored as seconds.
function parseHM(v) {
  v = String(v == null ? "" : v).trim();
  if (!v) return null;
  const [h, m] = v.includes(":") ? v.split(":") : ["0", v];
  const sec = (parseInt(h, 10) || 0) * 3600 + (parseInt(m, 10) || 0) * 60;
  return sec || null;
}
function fmtHM(sec) {
  const mins = Math.round((Number(sec) || 0) / 60);
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
}

// Per-metric input behaviour. `clock` boxes get the auto-colon.
const FIELD_META = {
  weight:   { mode: "decimal", parse: (v) => numOrNull(parseFloat(v)), show: (v) => v ?? "" },
  reps:     { mode: "numeric", parse: (v) => numOrNull(parseInt(v, 10)), show: (v) => v ?? "" },
  distance: { mode: "decimal", parse: (v) => numOrNull(parseFloat(v)), show: (v) => v ?? "" },
  seconds:  {
    mode: "numeric", parse: parseTime, show: (v) => (v == null ? "" : fmtTime(v)),
    placeholder: "m:ss", clock: true,
  },
};
// Cardio (distance + time) sets take their time as h:mm instead of m:ss.
const CARDIO_SECONDS_META = {
  mode: "numeric", parse: parseHM, show: (v) => (v == null ? "" : fmtHM(v)),
  placeholder: "h:mm", clock: true,
};
function fieldMeta(mode, f) {
  return mode === "distance_time" && f === "seconds" ? CARDIO_SECONDS_META : FIELD_META[f];
}
const numOrNull = (n) => (Number.isFinite(n) ? n : null);

// Compact one-line summary of a set for the PREV column / read-only views.
function setSummary(set, mode) {
  if (!set) return "–";
  mode = TRACKING[mode] ? mode : "weight_reps";
  if (mode === "weight_reps") {
    if (set.weight == null && set.reps == null) return "–";
    return `${set.weight ?? "–"}×${set.reps ?? "–"}`;
  }
  if (mode === "reps") return set.reps == null ? "–" : String(set.reps);
  if (mode === "time") return set.seconds == null ? "–" : fmtTime(set.seconds);
  if (set.distance == null && set.seconds == null) return "–";
  return `${set.distance == null ? "–" : Number(set.distance).toFixed(1) + "mi"}·${
    set.seconds == null ? "–" : fmtHM(set.seconds)
  }`;
}

// The CSS grid-template-columns for a sets grid of a given mode.
//   withPrev/withDone add the PREV and ✓ columns (workout view only).
//   withTail adds a narrow last column (the read-only view's ✓/🏆 mark).
function setsGridCols(mode, { withPrev = true, withDone = true, withTail = false } = {}) {
  const t = TRACKING[mode] || TRACKING.weight_reps;
  return [
    "1.7rem",
    ...(withPrev ? ["3.6rem"] : []),
    ...t.fields.map(() => "minmax(0, 1fr)"),
    ...(withDone ? ["2.75rem"] : []),   // the ✓ cell is a 44px tap target
    ...(withTail ? ["2.5rem"] : []),
  ].join(" ");
}
function anyPr(set) {
  return !!(set.pr_weight || set.pr_1rm || set.pr_reps || set.pr_time || set.pr_distance);
}

async function loadPreviousForWorkout() {
  previousByExercise = {};
  const ids = [
    ...new Set(
      (activeWorkout?.content?.exercises || [])
        .map((e) => e.exercise_id)
        .filter(Boolean),
    ),
  ];
  if (!ids.length) return;
  try {
    const res = await authFetch(
      `${WORKOUTS_API}/previous?exercise_ids=${encodeURIComponent(ids.join(","))}`,
    );
    if (!res.ok) return;
    previousByExercise = await res.json();
    autofillFromPrevious();
    if (!workoutView.hidden) renderWorkout();
  } catch (err) {
    /* previous data is a nicety; ignore failures */
  }
}

// Pre-fill only sets the user hasn't touched (both weight and reps still blank).
function autofillFromPrevious() {
  if (!activeWorkout) return;
  let changed = false;
  for (const entry of activeWorkout.content.exercises) {
    const prev = previousByExercise[entry.exercise_id];
    if (!prev || !prev.last_sets || !prev.last_sets.length) continue;
    const fields = TRACKING[trackingOf(entry)].fields;
    entry.sets.forEach((set, i) => {
      const last = prev.last_sets[i];
      if (!last || set.done) return;
      if (fields.every((f) => set[f] == null)) {
        for (const f of fields) set[f] = last[f] ?? null;
        changed = true;
      }
    });
  }
  if (changed) scheduleSave();
}

// On login: find out whether a workout is already in progress.
async function loadActiveWorkout() {
  try {
    const res = await authFetch(WORKOUTS_API + "/active");
    activeWorkout = res.ok ? await res.json() : null;
  } catch (err) {
    activeWorkout = null;   // transient failures retry on the next load
  }
  if (activeWorkout) restoreWalIfAny();   // recover edits a failed save left behind
  refreshStartButton();

  // A workout in progress -> jump straight into it (unless the user already
  // navigated somewhere else while the request was in flight).
  if (activeWorkout && !home.hidden) openWorkout();
}

// The single entry point to the active workout. Blue "Start empty workout" when
// idle; green "Resume workout <elapsed>" (ticking) while a workout is in
// progress. Also (re)starts the duration timer so the elapsed time stays live
// even when we're not on the workout screen (e.g. after a reload).
function refreshStartButton() {
  const active = Boolean(activeWorkout);
  startEmptyLabelEl.textContent = active ? "Resume" : "Start empty";
  startEmptyBtn.classList.toggle("action--active", active);
  if (!active) startEmptyTimeEl.textContent = "";
  if (active && !durationTimer) startDurationTimer();
}

function ensureContent() {
  if (!activeWorkout.content) activeWorkout.content = { exercises: [] };
  if (!Array.isArray(activeWorkout.content.exercises)) {
    activeWorkout.content.exercises = [];
  }
}

// Start a new workout (or resume the existing one) and open the screen.
startEmptyBtn.addEventListener("click", async () => {
  startEmptyBtn.disabled = true;
  try {
    if (!activeWorkout) {
      const res = await authFetch(WORKOUTS_API, { method: "POST" });
      if (!res.ok) return;
      activeWorkout = await res.json();
    }
    openWorkout();
  } catch (err) {
    /* authFetch already handled a dead session; otherwise stay on home */
  } finally {
    startEmptyBtn.disabled = false;
  }
});

// --- Workout heart rate & calories ----------------------------------------
// Whole-session numbers the user copies from their watch. An inline card (no
// popup): collapsed it's an "Add" button or a one-line summary; expanded it's
// two inputs + Save. Saved via PATCH /details, separate from the set autosave,
// so it works the same on the live workout and in History.
function workoutDetailsSummary(w) {
  const parts = [];
  if (w.avg_hr != null) parts.push(`♥ ${w.avg_hr} bpm avg`);
  if (w.calories != null) parts.push(`${w.calories} kcal`);
  return parts.join(" · ");
}

function intInRange(v, min, max) {
  const n = numOrNull(parseInt(v, 10));
  return n != null && n >= min && n <= max ? n : null;
}

// opts.externalAdd: the "add" control lives elsewhere (the live workout's ♥
// button, which calls container.openForm()), so collapsed + empty shows nothing.
// opts.readOnly: just the summary line (no add / Edit), or nothing when empty.
function renderWorkoutDetails(container, workout, opts = {}) {
  const { onSaved, externalAdd = false, readOnly = false } = opts;
  container.replaceChildren();
  container.className = "workout-details";
  const summary = workoutDetailsSummary(workout);

  const showCollapsed = () => {
    container.replaceChildren();
    if (!summary) {
      if (externalAdd || readOnly) return;
      const add = document.createElement("button");
      add.type = "button";
      add.className = "ghost workout-details-add";
      add.textContent = "♥ Add heart rate & calories";
      add.addEventListener("click", showForm);
      container.append(add);
      return;
    }
    const line = document.createElement("div");
    line.className = "workout-details-line";
    const text = document.createElement("span");
    text.textContent = summary;
    if (readOnly) {
      line.append(text);
      container.append(line);
      return;
    }
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "workout-details-edit";
    edit.textContent = "Edit";
    edit.addEventListener("click", showForm);
    line.append(text, edit);
    container.append(line);
  };

  const field = (label, value) => {
    const wrap = document.createElement("label");
    wrap.className = "workout-details-field";
    const inp = document.createElement("input");
    inp.type = "text";
    inp.inputMode = "numeric";
    inp.autocomplete = "off";
    inp.value = value ?? "";
    wrap.append(label, inp);
    return [wrap, inp];
  };

  function showForm() {
    container.replaceChildren();
    const [hrWrap, hrInp] = field("Avg HR (bpm)", workout.avg_hr);
    const [calWrap, calInp] = field("Calories (kcal)", workout.calories);
    const row = document.createElement("div");
    row.className = "workout-details-fields";
    row.append(hrWrap, calWrap);

    const err = document.createElement("p");
    err.className = "workout-details-error";
    err.hidden = true;

    const actions = document.createElement("div");
    actions.className = "workout-details-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "ghost";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", showCollapsed);
    const save = document.createElement("button");
    save.type = "button";
    save.className = "submit";
    save.textContent = "Save";
    save.addEventListener("click", async () => {
      save.disabled = true;
      err.hidden = true;
      // An unsaved past workout (no id yet): keep the values on the draft;
      // they're sent with the workout when it's saved.
      if (!workout.id) {
        workout.avg_hr = intInRange(hrInp.value, 20, 250);
        workout.calories = intInRange(calInp.value, 0, 10000);
        renderWorkoutDetails(container, workout, opts);
        return;
      }
      try {
        const res = await authFetch(`${WORKOUTS_API}/${workout.id}/details`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            avg_hr: intInRange(hrInp.value, 20, 250),
            calories: intInRange(calInp.value, 0, 10000),
          }),
        });
        if (!res.ok) throw new Error("Could not save.");
        const saved = await res.json();
        workout.avg_hr = saved.avg_hr;
        workout.calories = saved.calories;
        renderWorkoutDetails(container, workout, opts);
        if (typeof onSaved === "function") onSaved();
      } catch (e) {
        err.textContent = e.message || "Could not reach the server.";
        err.hidden = false;
        save.disabled = false;
      }
    });
    actions.append(cancel, save);

    container.append(row, err, actions);
    hrInp.focus();
  }

  container.openForm = showForm;
  showCollapsed();
}

// The live workout's details card + its ♥ button (tinted once values exist).
function renderLiveWorkoutDetails() {
  const sync = () => workoutDetailsBtn.classList.toggle(
    "has-values", !!workoutDetailsSummary(activeWorkout));
  renderWorkoutDetails(workoutDetailsEl, activeWorkout, { externalAdd: true, onSaved: sync });
  sync();
}
workoutDetailsBtn.addEventListener("click", () => {
  if (workoutDetailsEl.openForm) workoutDetailsEl.openForm();
});

function openWorkout() {
  ensureContent();
  // Neutralise any half-open picker / routine editor we may be jumping over.
  exercisePickHandler = null;
  editingRoutine = null;
  showView(workoutView);
  setSaveState(workoutDirty ? "offline" : "saved");
  renderWorkout();
  renderLiveWorkoutDetails();
  startDurationTimer();
  resumeRestTimer();         // re-show the countdown if one's still running
  refreshStartButton();      // turn the home button green + start the elapsed clock
  loadPreviousForWorkout();  // fills the PREVIOUS column + autofills, then re-renders
}

// Back arrow: leave the workout running (it's saved server-side) and go home.
// The duration timer keeps running so the home button's elapsed time stays live.
function closeWorkout() {
  flushWorkoutSave();
  refreshStartButton();
  closeOverlay(plateCalcEl);   // don't leave the calculator floating over home
  showView(home);
}
workoutBack.addEventListener("click", closeWorkout);

// --- Exercise ⋮ menu: reorder / replace / remove ---------------------------
let exerciseMenuEntry = null;

function openExerciseMenu(entry) {
  exerciseMenuEntry = entry;
  exerciseMenuInfoBtn.hidden = !entry.exercise_id;
  exerciseMenuReorderBtn.hidden = activeWorkout.content.exercises.length < 2;
  openOverlay(exerciseMenuEl);
}

// Ask before throwing away logged sets. Resolves true when it's OK to go on.
async function confirmDropLogged(entry, verb) {
  const logged = entry.sets.filter((s) => s.done).length;
  if (!logged) return true;
  return appConfirm({
    title: `${verb} exercise?`,
    body: `${entry.name} has ${logged} logged set${logged === 1 ? "" : "s"}. They'll be removed from this workout.`,
    confirmLabel: verb,
    danger: true,
  });
}

exerciseMenuCancelBtn.addEventListener("click", () => closeOverlay(exerciseMenuEl));
exerciseMenuEl.addEventListener("click", (e) => {
  if (e.target === exerciseMenuEl) closeOverlay(exerciseMenuEl);   // tap the backdrop
});

// The reorder popup edits a draft order; the workout only changes on Done.
let reorderDraft = [];

exerciseMenuInfoBtn.addEventListener("click", () => {
  closeOverlay(exerciseMenuEl);
  if (exerciseMenuEntry) openExercisePopup(exerciseMenuEntry, { info: true });
});

exerciseMenuReorderBtn.addEventListener("click", () => {
  closeOverlay(exerciseMenuEl);
  reorderDraft = [...activeWorkout.content.exercises];
  renderReorderList();
  openOverlay(reorderEditorEl);
});

exerciseMenuRemoveBtn.addEventListener("click", async () => {
  closeOverlay(exerciseMenuEl);
  const entry = exerciseMenuEntry;
  if (!entry || !(await confirmDropLogged(entry, "Remove"))) return;
  const i = activeWorkout.content.exercises.indexOf(entry);
  if (i === -1) return;
  activeWorkout.content.exercises.splice(i, 1);
  renderWorkout();
  scheduleSave();
});

// Swap in a different exercise at the same position. Keeps the set count, set
// types, rest override and notes; the numbers reset since they belonged to the
// old exercise (and its tracking mode may differ).
exerciseMenuReplaceBtn.addEventListener("click", async () => {
  closeOverlay(exerciseMenuEl);
  const entry = exerciseMenuEntry;
  if (!entry || !(await confirmDropLogged(entry, "Replace"))) return;
  openExercises({
    single: true,
    returnTo: workoutView,
    onPick: ([ex]) => {
      closeExercises();
      if (!ex || !activeWorkout || !activeWorkout.content.exercises.includes(entry)) return;
      const mode = TRACKING[ex.tracking_type] ? ex.tracking_type : "weight_reps";
      entry.exercise_id = ex.id;
      entry.name = ex.name;
      entry.tracking_type = mode;
      delete entry.done_collapsed;
      entry.sets = (entry.sets.length ? entry.sets : [{}]).map((s) =>
        emptySetFor(mode, { done: false, set_type: s.set_type || "normal" }));
      scheduleSave();
      renderWorkout();
      loadPreviousForWorkout();   // PREV column / autofill for the new exercise
    },
  });
});

function renderReorderList() {
  const arr = reorderDraft;
  reorderListEl.replaceChildren();
  arr.forEach((entry, i) => {
    const row = document.createElement("div");
    row.className = "reorder-row";
    const name = document.createElement("span");
    name.className = "reorder-row-name";
    name.textContent = entry.name;
    const move = (dir) => () => {
      [arr[i], arr[i + dir]] = [arr[i + dir], arr[i]];
      renderReorderList();
    };
    row.append(
      name,
      moveBtn(-1, i === 0, move(-1)),
      moveBtn(1, i === arr.length - 1, move(1)),
    );
    reorderListEl.append(row);
  });
}

reorderDoneBtn.addEventListener("click", () => {
  closeOverlay(reorderEditorEl);
  const cur = activeWorkout && activeWorkout.content.exercises;
  // Apply only if the draft still holds exactly the workout's exercises.
  if (!cur || cur.length !== reorderDraft.length
      || !reorderDraft.every((e) => cur.includes(e))) return;
  if (reorderDraft.every((e, i) => e === cur[i])) return;   // order unchanged
  activeWorkout.content.exercises = reorderDraft;
  reorderDraft = [];
  renderWorkout();
  scheduleSave();
});
// Cancel / backdrop: discard the draft, the workout stays as it was.
reorderCancelBtn.addEventListener("click", () => closeOverlay(reorderEditorEl));
reorderEditorEl.addEventListener("click", (e) => {
  if (e.target === reorderEditorEl) closeOverlay(reorderEditorEl);
});

// --- Exercise popup over the workout ------------------------------------
// The Progress screen's read-only chart / bests / sessions view. A PREV-cell tap
// shows just that; { info: true } (⋮ → Exercise info) adds the library's demo
// photos and how-to steps above it.
async function openExercisePopup(entry, { info = false } = {}) {
  if (!entry.exercise_id) return;
  exerciseHistoryTitleEl.textContent = entry.name;
  exerciseHistoryBodyEl.textContent = "Loading…";
  openOverlay(exerciseHistoryEl);

  let ex = {
    id: entry.exercise_id, name: entry.name, tracking_type: trackingOf(entry),
    is_custom: false, images: [],
  };
  if (info) {
    const lib = await exerciseLibraryRecord(entry.exercise_id);
    if (lib) ex = { ...lib, tracking_type: trackingOf(entry) };
  }
  // Never invalidated when a workout finishes, so refetch to include it.
  exerciseStatsCache.delete(entry.exercise_id);
  loadExerciseDetail(ex, exerciseHistoryBodyEl, { progressOnly: true, showSteps: info });
}

// One exercise from the library. Uses the list the Exercises screen loaded, or
// fetches it once without repainting that screen.
async function exerciseLibraryRecord(id) {
  if (!allExercises.length) {
    try {
      const res = await authFetch(EXERCISES_API);
      if (res.ok) allExercises = await res.json();
    } catch (err) {
      /* fall back to history only */
    }
  }
  return allExercises.find((e) => e.id === id) || null;
}

exerciseHistoryCloseBtn.addEventListener("click", () => closeOverlay(exerciseHistoryEl));
exerciseHistoryEl.addEventListener("click", (e) => {
  if (e.target === exerciseHistoryEl) closeOverlay(exerciseHistoryEl);   // tap the backdrop
});

// --- Rendering -----------------------------------------------------------
function renderWorkout() {
  if (!activeWorkout) return;
  ensureContent();
  const exercises = activeWorkout.content.exercises;

  workoutExercisesEl.replaceChildren();
  workoutEmptyEl.hidden = exercises.length > 0;
  exercises.forEach((entry, exIndex) => {
    workoutExercisesEl.append(buildExerciseBlock(entry, exIndex));
  });

  updateWorkoutStats();
}

function buildExerciseBlock(entry, exIndex) {
  const allDone = entry.sets.length > 0 && entry.sets.every((s) => s.done);
  // undefined -> follow allDone; true/false -> the user's explicit choice
  const collapsed = entry.done_collapsed ?? allDone;

  const block = document.createElement("div");
  block.className = "workout-exercise"
    + (allDone ? " workout-exercise--done" : "")
    + (collapsed ? " workout-exercise--collapsed" : "");

  const head = document.createElement("div");
  head.className = "workout-exercise-head";

  const name = document.createElement("span");
  name.className = "workout-exercise-name";
  name.textContent = entry.name;

  const menuBtn = document.createElement("button");
  menuBtn.type = "button";
  menuBtn.className = "routine-menu exercise-menu-btn";
  menuBtn.textContent = "⋮";
  menuBtn.setAttribute("aria-label", "Exercise options");
  menuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openExerciseMenu(entry);
  });

  const controls = document.createElement("div");
  controls.className = "workout-exercise-controls";
  controls.append(menuBtn);

  head.append(name, controls);
  block.append(head);

  // Once every set is checked, fold the block to a one-liner so the next
  // exercise is on screen. Tap the head (not the controls) to reopen.
  if (collapsed) {
    const summary = document.createElement("span");
    summary.className = "workout-exercise-summary";
    summary.textContent = `✓ ${entry.sets.length} set${entry.sets.length === 1 ? "" : "s"}`;
    head.insertBefore(summary, controls);
    head.addEventListener("click", (e) => {
      if (e.target.closest(".workout-exercise-controls")) return;
      entry.done_collapsed = false;
      renderWorkout();
    });
    return block;
  }

  // All sets done: tapping the header row (name / blank space, not the ▲ ▼ Remove
  // controls) folds the block. Unfinished exercises don't collapse -- that would
  // hide sets you're still working.
  if (allDone) {
    head.classList.add("workout-exercise-head--tappable");
    head.addEventListener("click", (e) => {
      if (e.target.closest(".workout-exercise-controls")) return;
      entry.done_collapsed = true;
      renderWorkout();
    });
  }

  const notes = document.createElement("textarea");
  notes.className = "workout-notes";
  notes.rows = 1;
  notes.placeholder = "Add notes here…";
  notes.value = entry.notes || "";
  // Hidden until there's a note; the "+ Note" button beside the rest timer opens it.
  notes.hidden = !notes.value.trim();
  notes.addEventListener("input", () => {
    entry.notes = notes.value;
    scheduleSave();
  });
  notes.addEventListener("blur", () => {
    if (notes.value.trim()) return;
    notes.hidden = true;
    if (entry.notes) {
      entry.notes = notes.value = "";
      scheduleSave();
    }
  });
  block.append(notes);

  const restLabel = document.createElement("button");
  restLabel.type = "button";
  restLabel.className = "exercise-rest";
  restLabel.textContent = `⏱ ${fmtRest(workoutRestSeconds(entry))}`;
  restLabel.setAttribute("aria-label", "Rest timer");
  restLabel.addEventListener("click", () => {
    openRestEditor({
      entry,
      onSave: () => { renderWorkout(); scheduleSave(); },
    });
  });

  const noteBtn = document.createElement("button");
  noteBtn.type = "button";
  noteBtn.className = "exercise-rest exercise-note-btn";
  noteBtn.textContent = "+ Note";
  noteBtn.addEventListener("click", () => {
    notes.hidden = false;
    notes.focus();
    notes.setSelectionRange(notes.value.length, notes.value.length);
  });

  const restRow = document.createElement("div");
  restRow.className = "exercise-rest-row";
  restRow.append(restLabel, noteBtn);
  block.append(restRow);

  const mode = trackingOf(entry);
  const t = TRACKING[mode];
  const prev = previousByExercise[entry.exercise_id];

  const grid = document.createElement("div");
  grid.className = "sets-grid";
  grid.style.gridTemplateColumns = setsGridCols(mode);
  for (const label of ["SET", "PREV", ...t.heads, "✓"]) {
    const cell = document.createElement("div");
    cell.className = "sets-grid-head";
    cell.textContent = label;
    grid.append(cell);
  }

  entry.sets.forEach((set, setIndex) => {
    const num = document.createElement("div");
    num.className = "set-num set-num--tappable";
    if (anyPr(set)) num.classList.add("set-num--pr");
    num.textContent = String(setIndex + 1);
    const badge = setTypeBadge(set);
    if (badge) num.append(badge);
    num.addEventListener("click", () => {
      openSetTypeEditor({
        set,
        onSave: () => { renderWorkout(); scheduleSave(); },
        onRemove: () => {
          entry.sets.splice(entry.sets.indexOf(set), 1);
          renderWorkout();
          scheduleSave();
        },
      });
    });

    const prevCell = document.createElement("div");
    prevCell.className = "set-prev";
    prevCell.textContent = setSummary(
      prev && prev.last_sets && prev.last_sets[setIndex],
      mode,
    );
    if (entry.exercise_id) {
      prevCell.classList.add("set-prev--tappable");
      prevCell.setAttribute("role", "button");
      prevCell.tabIndex = 0;
      prevCell.setAttribute("aria-label", "Exercise history");
      prevCell.addEventListener("click", () => openExercisePopup(entry));
      prevCell.addEventListener("keydown", (e) => {
        if (e.key === "Enter") openExercisePopup(entry);
      });
    }

    const inputs = t.fields.map((f) => {
      const meta = fieldMeta(mode, f);
      const inp = document.createElement("input");
      inp.className = "set-input" + (f === "seconds" ? " set-input--time" : "");
      inp.type = "text";
      inp.inputMode = meta.mode;
      if (meta.placeholder) inp.placeholder = meta.placeholder;
      inp.value = meta.show(set[f]);

      // Tapping a pre-filled field clears it so you can type straight away; the
      // old value stays visible as faint placeholder text. Tapping away without
      // typing restores it untouched.
      let dirty = false;
      inp.addEventListener("focus", () => {
        dirty = false;
        if (inp.value !== "") { inp.placeholder = inp.value; inp.value = ""; }
      });
      inp.addEventListener("blur", () => {
        if (!dirty && inp.value === "") inp.value = meta.show(set[f]);
        if (meta.placeholder) inp.placeholder = meta.placeholder;
      });

      inp.addEventListener("input", () => {
        dirty = true;
        if (meta.clock) inp.value = autoColon(inp.value);
        set[f] = meta.parse(inp.value);
        updateWorkoutStats();
        scheduleSave();
      });
      return inp;
    });

    // A <label> so tapping anywhere in the (44px) cell toggles the checkbox.
    const doneWrap = document.createElement("label");
    doneWrap.className = "set-done-wrap";
    const done = document.createElement("input");
    done.type = "checkbox";
    done.className = "set-done";
    done.checked = !!set.done;
    done.addEventListener("change", () => {
      set.done = done.checked;
      if (set.done) {
        checkForPr(entry, set, num);
        startRestTimer(entry);
      } else {
        set.pr_weight = set.pr_1rm = set.pr_reps = set.pr_time = set.pr_distance = false;
        entry.done_collapsed = false;   // reopened a set -> keep the block open
      }
      if (entry.sets.length > 0 && entry.sets.every((s) => s.done)
          && entry.done_collapsed == null) {
        entry.done_collapsed = true;    // last set checked -> auto-collapse
      }
      renderWorkout();                  // reflect collapse / PR badge / stats
      scheduleSave();
    });
    doneWrap.append(done);

    grid.append(num, prevCell, ...inputs, doneWrap);
  });

  block.append(grid);

  const addSet = document.createElement("button");
  addSet.type = "button";
  addSet.className = "ghost workout-add-set";
  addSet.textContent = "+ Add Set";
  addSet.addEventListener("click", () => {
    entry.sets.push(emptySetFor(mode, { done: false }));
    renderWorkout();
    scheduleSave();
  });
  block.append(addSet);

  return block;
}

function updateWorkoutStats() {
  if (!activeWorkout) return;
  ensureContent();

  let volume = 0;
  let doneCount = 0;
  for (const entry of activeWorkout.content.exercises) {
    const weightMode = trackingOf(entry) === "weight_reps";
    for (const set of entry.sets) {
      if (!set.done) continue;
      doneCount += 1;
      if (weightMode) volume += (Number(set.weight) || 0) * (Number(set.reps) || 0);
    }
  }

  workoutVolumeEl.textContent = fmtStatVolume(volume);
  workoutSetsEl.textContent = String(doneCount);
}

// When a set is completed, see if it beats the user's best for this exercise in
// its tracking mode. First completed set of an exercise with no history just
// sets the baseline (no shout).
function checkForPr(entry, set, numEl) {
  const prev = entry.exercise_id ? previousByExercise[entry.exercise_id] : null;
  if (!prev) return;   // custom exercise with no id -> can't track
  const mode = trackingOf(entry);
  let hit = null;

  if (mode === "weight_reps") {
    const w = Number(set.weight) || 0;
    const r = Number(set.reps) || 0;
    if (w <= 0) return;
    const e1 = epley1rm(w, r);
    const wPr = prev.best_weight != null && w > prev.best_weight;
    const rPr = r > 0 && prev.best_1rm != null && e1 > prev.best_1rm;
    set.pr_weight = wPr;
    set.pr_1rm = rPr;
    if (prev.best_weight == null || w > prev.best_weight) prev.best_weight = w;
    if (r > 0 && (prev.best_1rm == null || e1 > prev.best_1rm)) prev.best_1rm = e1;
    const parts = [];
    if (wPr) parts.push(`Weight PR — ${w} lb`);
    if (rPr) parts.push(`1RM PR — ~${Math.round(e1)} lb`);
    hit = parts.join("    ") || null;
  } else if (mode === "reps") {
    const r = Number(set.reps) || 0;
    if (r <= 0) return;
    set.pr_reps = prev.best_reps != null && r > prev.best_reps;
    if (prev.best_reps == null || r > prev.best_reps) prev.best_reps = r;
    hit = set.pr_reps ? `Reps PR — ${r}` : null;
  } else if (mode === "time") {
    const s = Number(set.seconds) || 0;
    if (s <= 0) return;
    set.pr_time = prev.best_seconds != null && s > prev.best_seconds;
    if (prev.best_seconds == null || s > prev.best_seconds) prev.best_seconds = s;
    hit = set.pr_time ? `Time PR — ${fmtTime(s)}` : null;
  } else if (mode === "distance_time") {
    const d = Number(set.distance) || 0;
    if (d <= 0) return;
    set.pr_distance = prev.best_distance != null && d > prev.best_distance;
    if (prev.best_distance == null || d > prev.best_distance) prev.best_distance = d;
    hit = set.pr_distance ? `Distance PR — ${d.toFixed(1)} mi` : null;
  }

  if (hit) {
    numEl.classList.add("set-num--pr");
    showToast("🏆 " + hit);
  }
}

let toastTimer = null;
// showToast("message")
// showToast("message", { actionLabel: "Undo", onAction: fn })  -- adds a button
function showToast(msg, { actionLabel = null, onAction = null, duration = 2800 } = {}) {
  toastEl.replaceChildren();
  const span = document.createElement("span");
  span.textContent = msg;
  toastEl.append(span);

  if (actionLabel && onAction) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-action";
    btn.textContent = actionLabel;
    btn.addEventListener("click", () => {
      clearTimeout(toastTimer);
      toastEl.hidden = true;
      onAction();
    });
    toastEl.append(btn);
    duration = Math.max(duration, 6000);
  }

  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, duration);
}

// --- Duration timer ----------------------------------------------------
function startDurationTimer() {
  stopDurationTimer();
  if (!activeWorkout) return;
  const tick = () => {
    if (!activeWorkout) return stopDurationTimer();
    const label = formatDuration(Date.now() - Date.parse(activeWorkout.started_at));
    workoutDurationEl.textContent = label;
    startEmptyTimeEl.textContent = label;
  };
  tick();
  durationTimer = setInterval(tick, 1000);
}

function stopDurationTimer() {
  if (durationTimer) clearInterval(durationTimer);
  durationTimer = null;
  startEmptyTimeEl.textContent = "";
}

// Volume for the workout stat tile: exact up to 5 digits, then abbreviated "k"
// so it never outgrows its (narrow, 4-up) column. Unitless -- the label says it.
function fmtStatVolume(v) {
  const n = Math.round(v);
  if (n < 10000) return String(n);
  return (n % 1000 === 0 ? n / 1000 : (n / 1000).toFixed(1)) + "k";
}

function formatDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return (h ? `${h}:` : "") + `${mm}:${String(s).padStart(2, "0")}`;
}

// --- Rest timer ------------------------------------------------------
// The running countdown is kept in localStorage keyed by workout id, so it
// survives leaving the workout screen, a reload, or the app being closed.
let restEndsAt = 0;
let restTotalMs = 0;
let restInterval = null;
const REST_KEY = "rest";

// Resolve the rest length for a given exercise entry: its own override first,
// then the workout-wide value, then the user's default, then 90s.
function workoutRestSeconds(entry) {
  return (
    (entry && entry.rest_seconds) ||
    (activeWorkout && activeWorkout.rest_seconds) ||
    (currentUser && currentUser.preferences && currentUser.preferences.default_rest_seconds) ||
    90
  );
}

function fmtRest(s) {
  s = Math.max(0, Math.round(s));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (!m) return `${sec}s`;
  return sec ? `${m}min ${sec}s` : `${m}min`;
}

function persistRest() {
  try {
    if (!activeWorkout || !restInterval) return;
    localStorage.setItem(
      REST_KEY,
      JSON.stringify({ workoutId: activeWorkout.id, endsAt: restEndsAt, totalMs: restTotalMs }),
    );
  } catch (err) { /* private mode etc. */ }
}

function readPersistedRest() {
  try {
    return JSON.parse(localStorage.getItem(REST_KEY) || "null");
  } catch (err) {
    return null;
  }
}

function clearPersistedRest() {
  try { localStorage.removeItem(REST_KEY); } catch (err) { /* ignore */ }
}

function beginRestInterval() {
  restTimerEl.hidden = false;
  workoutView.classList.add("has-rest-timer");
  if (restInterval) clearInterval(restInterval);
  restInterval = setInterval(tickRest, 250);
  tickRest();
}

// Fresh countdown (a set was checked, or the label was tapped after editing).
function startRestTimer(entry) {
  restTotalMs = workoutRestSeconds(entry) * 1000;
  restEndsAt = Date.now() + restTotalMs;
  beginRestInterval();
  persistRest();
  schedulePushReminder();
}

// Re-attach the bar to a countdown that's still running (entering the workout
// screen / after a reload).
function resumeRestTimer() {
  const saved = readPersistedRest();
  if (
    !activeWorkout || !saved ||
    saved.workoutId !== activeWorkout.id ||
    saved.endsAt <= Date.now()
  ) {
    endRestTimer();
    return;
  }
  restEndsAt = saved.endsAt;
  restTotalMs = saved.totalMs || (saved.endsAt - Date.now());
  beginRestInterval();
  schedulePushReminder();   // re-arm in case the server reminder was lost
}

function tickRest() {
  const rem = restEndsAt - Date.now();
  if (rem <= 0) {
    endRestTimer();
    if (navigator.vibrate) navigator.vibrate(200);
    return;
  }
  restTimeEl.textContent = formatDuration(rem);
  restProgressEl.style.width = Math.max(0, Math.min(1, rem / restTotalMs)) * 100 + "%";
}

// Just detach the bar; the countdown keeps its state so it can resume.
function hideRestTimer() {
  if (restInterval) clearInterval(restInterval);
  restInterval = null;
  restTimerEl.hidden = true;
  workoutView.classList.remove("has-rest-timer");
}

// The rest is over / skipped / the workout ended -- wipe it.
function endRestTimer() {
  hideRestTimer();
  restEndsAt = 0;
  restTotalMs = 0;
  clearPersistedRest();
  cancelPushReminder();
}

restMinusBtn.addEventListener("click", () => {
  restEndsAt = Math.max(Date.now() + 1000, restEndsAt - 15000);
  restTotalMs = Math.max(15000, restTotalMs - 15000);
  persistRest();
  tickRest();
  schedulePushReminder();
});
restPlusBtn.addEventListener("click", () => {
  restEndsAt += 15000;
  restTotalMs += 15000;
  persistRest();
  tickRest();
  schedulePushReminder();
});
restSkipBtn.addEventListener("click", endRestTimer);

// --- Rest-length editor -------------------------------------------------
// Opened from an exercise's "Rest Timer: ..." label (in a workout or in the
// routine editor). It always edits ONE exercise's override -- ctx.entry --
// and calls ctx.onSave() to persist + re-render in whichever screen it was.
let restEditorValue = 90;
let restEditorCtx = null;

function openRestEditor(ctx) {
  restEditorCtx = ctx || null;
  const entry = restEditorCtx && restEditorCtx.entry;
  restEditorValue = entry && entry.rest_seconds != null
    ? entry.rest_seconds
    : workoutRestSeconds();          // seed from the fallback value
  renderRestEditor();
  openOverlay(restEditorEl);
}
function renderRestEditor() {
  restEditorValueEl.textContent = formatDuration(restEditorValue * 1000);
  restEditorMinusBtn.disabled = restEditorValue <= 15;
  restEditorPlusBtn.disabled = restEditorValue >= 3600;
  const entry = restEditorCtx && restEditorCtx.entry;
  if (restEditorDefaultBtn) {
    restEditorDefaultBtn.hidden = !(entry && entry.rest_seconds != null);
  }
}
restEditorPlusBtn.addEventListener("click", () => {
  restEditorValue = Math.min(3600, restEditorValue + 15);
  renderRestEditor();
});
restEditorMinusBtn.addEventListener("click", () => {
  restEditorValue = Math.max(15, restEditorValue - 15);
  renderRestEditor();
});
restEditorCancelBtn.addEventListener("click", () => closeOverlay(restEditorEl));
restEditorEl.addEventListener("click", (e) => {
  if (e.target === restEditorEl) closeOverlay(restEditorEl);   // tap the backdrop
});

function commitRestEditor(value) {
  closeOverlay(restEditorEl);
  const ctx = restEditorCtx;
  if (!ctx || !ctx.entry) return;
  ctx.entry.rest_seconds = value;   // number, or null to fall back to the default
  if (typeof ctx.onSave === "function") ctx.onSave();
}
restEditorSaveBtn.addEventListener("click", () => commitRestEditor(restEditorValue));
if (restEditorDefaultBtn) {
  restEditorDefaultBtn.addEventListener("click", () => commitRestEditor(null));
}

// --- Set-type editor -----------------------------------------------------
// Opened by tapping a set's number, in either a live workout or the routine
// editor. Edits ONE set object -- ctx.set -- and calls ctx.onSave() to persist
// + re-render in whichever screen it was opened from.
let setTypeEditorCtx = null;

function openSetTypeEditor(ctx) {
  setTypeEditorCtx = ctx || null;
  const current = (ctx && ctx.set && ctx.set.set_type) || "normal";
  for (const btn of setTypeOptionBtns) {
    btn.classList.toggle("set-type-option--selected", btn.dataset.type === current);
  }
  setRemoveBtn.hidden = !(ctx && typeof ctx.onRemove === "function");
  openOverlay(setTypeEditorEl);
}
setRemoveBtn.addEventListener("click", () => {
  closeOverlay(setTypeEditorEl);
  const ctx = setTypeEditorCtx;
  if (ctx && typeof ctx.onRemove === "function") ctx.onRemove();
});
for (const btn of setTypeOptionBtns) {
  btn.addEventListener("click", () => {
    closeOverlay(setTypeEditorEl);
    const ctx = setTypeEditorCtx;
    if (!ctx || !ctx.set) return;
    ctx.set.set_type = btn.dataset.type;
    if (typeof ctx.onSave === "function") ctx.onSave();
  });
}
if (setTypeCancelBtn) {
  setTypeCancelBtn.addEventListener("click", () => closeOverlay(setTypeEditorEl));
}
if (setTypeEditorEl) {
  setTypeEditorEl.addEventListener("click", (e) => {
    if (e.target === setTypeEditorEl) closeOverlay(setTypeEditorEl);   // tap the backdrop
  });
}

// --- Plate calculator -------------------------------------------------
// A reference-only "what's on the bar" helper opened from the workout stats
// row. Picks a piece of equipment (Barbell with an adjustable bar weight,
// a zero-base plate-loaded machine, or the user's own custom equipment),
// taps plate buttons, shows the running total. On a symmetric implement a
// tapped plate loads BOTH sides. Custom equipment + bar weight live in
// currentUser.preferences.plate_calc (no backend change: preferences is a
// free-form JSON blob shallow-merged by PATCH /api/auth/me).
const plateCalcBtn = document.getElementById("plate-calc-btn");
const plateCalcEl = document.getElementById("plate-calc");
const plateCalcCloseBtn = document.getElementById("plate-calc-close");
const plateCalcEquipSel = document.getElementById("plate-calc-equipment");
const plateCalcBarRow = document.getElementById("plate-calc-bar-row");
const plateCalcBarValue = document.getElementById("plate-calc-bar-value");
const plateCalcBarMinus = document.getElementById("plate-calc-bar-minus");
const plateCalcBarPlus = document.getElementById("plate-calc-bar-plus");
const plateCalcCustom = document.getElementById("plate-calc-custom");
const plateCalcCustomName = document.getElementById("plate-calc-custom-name");
const plateCalcCustomBase = document.getElementById("plate-calc-custom-base");
const plateCalcCustomSym = document.getElementById("plate-calc-custom-symmetric");
const plateCalcCustomCancel = document.getElementById("plate-calc-custom-cancel");
const plateCalcCustomSave = document.getElementById("plate-calc-custom-save");
const plateCalcTotalValue = document.getElementById("plate-calc-total-value");
const plateCalcTotalSub = document.getElementById("plate-calc-total-sub");
const plateCalcPlatesEl = document.getElementById("plate-calc-plates");
const plateCalcLoadedEl = document.getElementById("plate-calc-loaded");
const plateCalcResetBtn = document.getElementById("plate-calc-reset");
const plateCalcEditBtn = document.getElementById("plate-calc-edit");
const plateCalcDeleteBtn = document.getElementById("plate-calc-delete");

const PC_PLATES = { lb: [45, 35, 25, 10, 5, 2.5, 1.25], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };
const PC_DEFAULT_BAR = { lb: 45, kg: 20 };
const PC_BAR_STEP = { lb: 5, kg: 2.5 };
const PC_BAR_MAX = { lb: 100, kg: 50 };
const PC_LB_PER_KG = 2.2046226;
const PC_BUILTINS = [
  { id: "barbell", name: "Barbell", symmetric: true, builtin: true },
  { id: "machine", name: "Plate-loaded machine", base: 0, symmetric: true, builtin: true },
];

let plateCalc = { equipmentId: "barbell", added: [] };  // added: one entry per plate, per side, in the current unit
let plateCalcEditingId = null;

const pcUnit = () => (measurementUnits() === "metric" ? "kg" : "lb");
const pcPrefs = () => (currentUser?.preferences?.plate_calc) || {};
const pcCustomList = () => (Array.isArray(pcPrefs().equipment) ? pcPrefs().equipment : []);
const pcEquipmentList = () => PC_BUILTINS.concat(pcCustomList());
const pcEquipment = () =>
  pcEquipmentList().find((e) => e.id === plateCalc.equipmentId) || PC_BUILTINS[0];

function pcBarWeight() {
  const u = pcUnit();
  const bw = pcPrefs().bar_weight;
  return bw && Number.isFinite(bw[u]) ? bw[u] : PC_DEFAULT_BAR[u];
}
function pcBaseFor(eq) {
  if (eq.id === "barbell") return pcBarWeight();
  const base = Number(eq.base) || 0;
  if (!eq.unit || eq.unit === pcUnit()) return base;
  const conv = eq.unit === "kg" ? base * PC_LB_PER_KG : base / PC_LB_PER_KG;
  return Math.round(conv * 2) / 2;
}
const pcSum = (arr) => arr.reduce((a, b) => a + b, 0);
function pcTotal() {
  const eq = pcEquipment();
  return pcBaseFor(eq) + pcSum(plateCalc.added) * (eq.symmetric ? 2 : 1);
}
const fmtPlate = (n) => String(Math.round(n * 100) / 100);

// Write the whole plate_calc object: optimistically into currentUser so the
// open overlay re-renders from it at once, then persist (server echo replaces it).
async function pcPersist(nextPlateCalc) {
  if (currentUser) {
    currentUser.preferences = { ...(currentUser.preferences || {}), plate_calc: nextPlateCalc };
  }
  try {
    await savePreferences({ plate_calc: nextPlateCalc });
  } catch (err) {
    showToast(err.message || "Could not save.");
  }
}

function openPlateCalc() {
  const last = pcPrefs().last_equipment;
  if (last && pcEquipmentList().some((e) => e.id === last)) {
    plateCalc.equipmentId = last;
  } else if (!pcEquipmentList().some((e) => e.id === plateCalc.equipmentId)) {
    plateCalc.equipmentId = "barbell";
  }
  plateCalc.added = [];
  plateCalcCustom.hidden = true;
  renderPlateCalc();
  openOverlay(plateCalcEl);
}

function renderPlateCalcEquipmentOptions() {
  plateCalcEquipSel.replaceChildren();
  for (const e of pcEquipmentList()) {
    const opt = document.createElement("option");
    opt.value = e.id;
    opt.textContent = e.name;
    plateCalcEquipSel.append(opt);
  }
  const add = document.createElement("option");
  add.value = "__add__";
  add.textContent = "+ Custom equipment…";
  plateCalcEquipSel.append(add);
  plateCalcEquipSel.value = plateCalc.equipmentId;
}

function renderPlateCalc() {
  renderPlateCalcEquipmentOptions();
  const eq = pcEquipment();
  const unit = pcUnit();

  plateCalcBarRow.hidden = eq.id !== "barbell";
  plateCalcEditBtn.hidden = !!eq.builtin;
  plateCalcDeleteBtn.hidden = !!eq.builtin;
  plateCalcBarValue.textContent = `${fmtPlate(pcBarWeight())} ${unit}`;

  plateCalcPlatesEl.replaceChildren();
  for (const p of PC_PLATES[unit]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "plate-calc-plate";
    b.textContent = `+${fmtPlate(p)}`;
    b.addEventListener("click", () => { plateCalc.added.push(p); renderPlateCalc(); });
    plateCalcPlatesEl.append(b);
  }

  plateCalcLoadedEl.replaceChildren();
  const groups = new Map();
  for (const p of plateCalc.added) groups.set(p, (groups.get(p) || 0) + 1);
  for (const [val, count] of [...groups.entries()].sort((a, b) => b[0] - a[0])) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "plate-calc-chip";
    const n = `${fmtPlate(val)}${count > 1 ? ` ×${count}` : ""}`;
    chip.textContent = eq.symmetric ? `${n} / side` : n;
    chip.setAttribute("aria-label", `Remove one ${fmtPlate(val)} ${unit} plate`);
    chip.addEventListener("click", () => {
      const i = plateCalc.added.indexOf(val);
      if (i >= 0) plateCalc.added.splice(i, 1);
      renderPlateCalc();
    });
    plateCalcLoadedEl.append(chip);
  }

  const base = pcBaseFor(eq);
  const perSide = pcSum(plateCalc.added);
  plateCalcTotalValue.textContent = `${fmtPlate(pcTotal())} ${unit}`;
  plateCalcTotalSub.textContent = eq.symmetric
    ? `${fmtPlate(base)} base + ${fmtPlate(perSide)} / side`
    : `${fmtPlate(base)} base + ${fmtPlate(perSide)} added`;
}

function pcStepBar(dir) {
  const u = pcUnit();
  const next = Math.min(PC_BAR_MAX[u], Math.max(0, pcBarWeight() + dir * PC_BAR_STEP[u]));
  pcPersist({ ...pcPrefs(), bar_weight: { ...(pcPrefs().bar_weight || {}), [u]: next } });
  renderPlateCalc();   // pcPersist has already updated currentUser.preferences synchronously
}
plateCalcBarMinus.addEventListener("click", () => pcStepBar(-1));
plateCalcBarPlus.addEventListener("click", () => pcStepBar(1));

plateCalcEquipSel.addEventListener("change", () => {
  const v = plateCalcEquipSel.value;
  if (v === "__add__") {
    plateCalcEquipSel.value = plateCalc.equipmentId;   // revert; the add form takes over
    openPcCustomEditor(null);
    return;
  }
  plateCalc.equipmentId = v;
  plateCalc.added = [];
  plateCalcCustom.hidden = true;
  pcPersist({ ...pcPrefs(), last_equipment: v });
  renderPlateCalc();
});

function openPcCustomEditor(eq) {
  plateCalcEditingId = eq ? eq.id : null;
  plateCalcCustomName.value = eq ? eq.name : "";
  plateCalcCustomBase.value = eq ? fmtPlate(Number(eq.base) || 0) : "";
  plateCalcCustomSym.checked = eq ? eq.symmetric !== false : true;
  plateCalcCustom.hidden = false;
  plateCalcCustomName.focus();
}
plateCalcEditBtn.addEventListener("click", () => {
  const eq = pcEquipment();
  if (!eq.builtin) openPcCustomEditor(eq);
});
plateCalcCustomCancel.addEventListener("click", () => { plateCalcCustom.hidden = true; });
plateCalcCustomSave.addEventListener("click", async () => {
  const name = plateCalcCustomName.value.trim();
  const base = parseFloat(plateCalcCustomBase.value);
  if (!name) { plateCalcCustomName.focus(); return; }
  if (!Number.isFinite(base) || base < 0) { plateCalcCustomBase.focus(); return; }
  const sym = plateCalcCustomSym.checked;
  const list = pcCustomList().slice();
  let id = plateCalcEditingId;
  if (id) {
    const idx = list.findIndex((e) => e.id === id);
    if (idx >= 0) list[idx] = { ...list[idx], name, base, unit: pcUnit(), symmetric: sym };
  } else {
    id = self.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : "eq_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    list.push({ id, name, base, unit: pcUnit(), symmetric: sym });
  }
  plateCalc.equipmentId = id;
  plateCalc.added = [];
  plateCalcCustom.hidden = true;
  await pcPersist({ ...pcPrefs(), equipment: list, last_equipment: id });
  renderPlateCalc();
});
plateCalcDeleteBtn.addEventListener("click", async () => {
  const eq = pcEquipment();
  if (eq.builtin) return;
  const ok = await appConfirm({
    title: "Delete equipment?",
    body: `Remove "${eq.name}" from the plate calculator.`,
    confirmLabel: "Delete",
    danger: true,
  });
  if (!ok) return;
  const list = pcCustomList().filter((e) => e.id !== eq.id);
  plateCalc.equipmentId = "barbell";
  plateCalc.added = [];
  await pcPersist({ ...pcPrefs(), equipment: list, last_equipment: "barbell" });
  renderPlateCalc();
});

plateCalcResetBtn.addEventListener("click", () => { plateCalc.added = []; renderPlateCalc(); });

plateCalcBtn.addEventListener("click", openPlateCalc);
plateCalcCloseBtn.addEventListener("click", () => closeOverlay(plateCalcEl));
plateCalcEl.addEventListener("click", (e) => {
  if (e.target === plateCalcEl) closeOverlay(plateCalcEl);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !plateCalcEl.hidden) closeOverlay(plateCalcEl);
});

// --- Rest-timer push notifications -------------------------------------
// While a rest countdown runs we register a one-shot server-side reminder; the
// backend sends a Web Push when it fires, so iOS shows a notification with sound
// even if the PWA is backgrounded or closed. The service worker suppresses it if
// a window is still focused (the in-app countdown already handled that case).
let swRegistration = null;

function pushEnabledPref() {
  return Boolean(currentUser && currentUser.preferences
    && currentUser.preferences.rest_push_enabled);
}

function pushReady() {
  return Boolean(
    swRegistration &&
    pushEnabledPref() &&
    "Notification" in window &&
    Notification.permission === "granted",
  );
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  try {
    swRegistration = await navigator.serviceWorker.register("/sw.js");
  } catch (err) {
    swRegistration = null;   // insecure context (plain http) etc.
  }
}

function urlB64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

// Turn push on: permission -> browser subscription -> tell the server.
// Throws with a user-facing message on any failure.
async function enablePushSubscription() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("This device doesn't support background notifications.");
  }
  if (!swRegistration) await registerServiceWorker();
  if (!swRegistration) {
    throw new Error("Notifications need the app served over HTTPS.");
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notification permission was denied.");

  const keyRes = await authFetch("/api/push/vapid-key");
  if (!keyRes.ok) throw new Error("Notifications aren't set up on the server.");
  const { key } = await keyRes.json();

  let sub = await swRegistration.pushManager.getSubscription();
  if (!sub) {
    sub = await swRegistration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlB64ToUint8Array(key),
    });
  }
  const res = await authFetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sub.toJSON()),
  });
  if (!res.ok) throw new Error("Could not register this device.");
}

async function disablePushSubscription() {
  try {
    if (!swRegistration) return;
    const sub = await swRegistration.pushManager.getSubscription();
    if (!sub) return;
    await authFetch("/api/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch (err) { /* best effort */ }
}

// Fire-and-forget: (re)arm the server reminder for the running countdown.
function schedulePushReminder() {
  if (!pushReady() || !restInterval || restEndsAt <= Date.now()) return;
  authFetch("/api/push/reminder", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fire_at: new Date(restEndsAt).toISOString() }),
  }).catch(() => {});
}

function cancelPushReminder() {
  if (!currentUser || !("serviceWorker" in navigator)) return;
  authFetch("/api/push/reminder", { method: "DELETE" }).catch(() => {});
}

// Back to the foreground mid-rest: keep the server reminder in sync.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && restInterval && restEndsAt > Date.now()) {
    schedulePushReminder();
  }
});

registerServiceWorker();

// --- Saving --------------------------------------------------------------
// Every edit is mirrored to localStorage FIRST (a write-ahead log), then pushed
// to the server. A failed push keeps the WAL entry and retries with backoff, so
// closing the tab or losing the network between a failed save and the next edit
// no longer loses those sets. The WAL entry is cleared only once the server
// confirms the write.
let workoutDirty = false;          // unsaved edits exist (server hasn't confirmed)
let saveRetryTimer = null;
let saveRetryDelay = 2000;         // grows 2s -> 5s -> 15s -> 30s on repeated failure
let saveInFlight = false;
let conflictRetries = 0;

const WAL_PREFIX = "wal:workout:";
const walKey = (id) => WAL_PREFIX + id;

function writeWal() {
  try {
    if (!activeWorkout) return;
    localStorage.setItem(walKey(activeWorkout.id), JSON.stringify({
      content: activeWorkout.content,
      content_version: activeWorkout.content_version ?? null,
      ts: Date.now(),
    }));
  } catch (err) { /* private mode / quota -- nothing we can do */ }
}
function readWal(id) {
  try { return JSON.parse(localStorage.getItem(walKey(id)) || "null"); }
  catch (err) { return null; }
}
function clearWal(id) {
  try { localStorage.removeItem(walKey(id)); } catch (err) { /* ignore */ }
}

function setSaveState(state) {
  if (!workoutSaveStateEl) return;
  const text = {
    saved: "",
    saving: "Saving…",
    pending: "Unsaved changes",
    offline: "Unsaved — will retry",
  }[state] ?? "";
  workoutSaveStateEl.textContent = text;
  workoutSaveStateEl.dataset.state = state;
}

function scheduleSave() {
  workoutDirty = true;
  writeWal();                       // durable immediately, before the debounce
  setSaveState("pending");
  clearTimeout(workoutSaveTimer);
  workoutSaveTimer = setTimeout(() => saveWorkout(), 600);
}

async function saveWorkout({ keepalive = false } = {}) {
  clearTimeout(workoutSaveTimer);
  workoutSaveTimer = null;
  if (!activeWorkout || saveInFlight) return;
  ensureContent();
  writeWal();

  const id = activeWorkout.id;
  const body = { content: activeWorkout.content };
  if (typeof activeWorkout.content_version === "number") {
    body.content_version = activeWorkout.content_version;
  }

  saveInFlight = true;
  setSaveState("saving");
  let res;
  try {
    res = await authFetch(WORKOUTS_API + "/active", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive,
    });
  } catch (err) {
    saveInFlight = false;
    scheduleSaveRetry();             // transient (offline / 5xx / server blip)
    return;
  }
  saveInFlight = false;

  if (res.status === 409) {
    await handleSaveConflict(id, res);
    return;
  }
  if (res.status === 404) {
    // The server has no active workout anymore -- it was finished/discarded on
    // another device, or auto-closed after being left untouched for hours.
    // Retrying the save can never succeed, so stop and reset the UI.
    if (activeWorkout && activeWorkout.id === id) {
      showToast("This workout was closed (left running too long)");
      endWorkoutUI();
    }
    return;
  }
  if (!res.ok) {
    scheduleSaveRetry();
    return;
  }

  // Success: adopt the new version, drop the WAL entry.
  try {
    const saved = await res.json();
    if (activeWorkout && activeWorkout.id === id && saved) {
      activeWorkout.content_version = saved.content_version;
    }
  } catch (err) { /* body not JSON -- fine, still saved */ }
  workoutDirty = false;
  conflictRetries = 0;
  saveRetryDelay = 2000;
  clearTimeout(saveRetryTimer);
  saveRetryTimer = null;
  clearWal(id);
  setSaveState("saved");
}

function scheduleSaveRetry() {
  workoutDirty = true;
  setSaveState("offline");
  clearTimeout(saveRetryTimer);
  saveRetryTimer = setTimeout(() => {
    saveRetryDelay = Math.min(30000, Math.round(saveRetryDelay * 2.5));
    if (activeWorkout && workoutDirty) saveWorkout();
  }, saveRetryDelay);
}

// 409 = another device saved this workout since we last loaded it.
async function handleSaveConflict(id, res) {
  let server = null;
  try {
    const data = await res.json();
    server = data && data.detail && data.detail.server;
  } catch (err) { /* ignore */ }
  if (!activeWorkout || activeWorkout.id !== id) { setSaveState("saved"); return; }

  const haveLocalEdits = workoutDirty || !!readWal(id);
  if (haveLocalEdits && conflictRetries < 3) {
    // Keep our edits (deliberate last-write-wins), but stash the server copy so
    // nothing is truly lost, adopt its version, and try once more.
    try {
      localStorage.setItem(
        "conflict:workout:" + id + ":" + Date.now(),
        JSON.stringify(server || {}),
      );
    } catch (err) { /* ignore */ }
    if (server && typeof server.content_version === "number") {
      activeWorkout.content_version = server.content_version;
    }
    conflictRetries += 1;
    console.warn("workout save conflict: kept local edits, stashed server copy");
    showToast("Changed on another device — your current edits were kept");
    await saveWorkout();
    return;
  }

  // No local edits (or we've retried enough): take the server's copy.
  if (server) {
    activeWorkout.content = server.content;
    activeWorkout.content_version = server.content_version;
    if (typeof server.rest_seconds === "number") {
      activeWorkout.rest_seconds = server.rest_seconds;
    }
    activeWorkout.avg_hr = server.avg_hr ?? null;
    activeWorkout.calories = server.calories ?? null;
    if (!workoutView.hidden) renderWorkout();
  }
  workoutDirty = false;
  conflictRetries = 0;
  clearWal(id);
  setSaveState("saved");
}

// On (re)attaching to an active workout from the server: if a WAL entry exists,
// the last save never confirmed -- restore the local copy and push it.
function restoreWalIfAny() {
  if (!activeWorkout) return;
  const id = activeWorkout.id;
  const wal = readWal(id);
  if (!wal || !wal.content) return;
  try {
    localStorage.setItem(
      "walserver:workout:" + id + ":" + Date.now(),
      JSON.stringify({ content: activeWorkout.content, content_version: activeWorkout.content_version }),
    );
  } catch (err) { /* ignore */ }
  activeWorkout.content = wal.content;
  workoutDirty = true;
  showToast("Restored unsaved changes from this device");
  scheduleSave();
}

function resetWorkoutSaveState(id) {
  workoutDirty = false;
  conflictRetries = 0;
  saveRetryDelay = 2000;
  saveInFlight = false;
  clearTimeout(saveRetryTimer);
  saveRetryTimer = null;
  clearTimeout(workoutSaveTimer);
  workoutSaveTimer = null;
  if (id) clearWal(id);
  setSaveState("saved");
}

function flushWorkoutSave() {
  if (workoutSaveTimer || workoutDirty) saveWorkout();
}

// Save right away if the page is being hidden/closed/backgrounded with an edit
// still pending. `pagehide` is the reliable one on iOS Safari.
function flushOnLeave() {
  if (activeWorkout && (workoutSaveTimer || workoutDirty)) {
    saveWorkout({ keepalive: true });
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushOnLeave();
});
window.addEventListener("pagehide", flushOnLeave);
window.addEventListener("online", () => {
  if (activeWorkout && workoutDirty) saveWorkout();
});

// --- Add exercise / finish / discard --------------------------------
workoutAddExerciseBtn.addEventListener("click", () => {
  openExercises({ onPick: addExercisesToWorkout, returnTo: workoutView });
});

function addExercisesToWorkout(list) {
  ensureContent();
  for (const ex of list) {
    const mode = TRACKING[ex.tracking_type] ? ex.tracking_type : "weight_reps";
    activeWorkout.content.exercises.push({
      exercise_id: ex.id,
      name: ex.name,
      tracking_type: mode,
      notes: "",
      sets: [emptySetFor(mode, { done: false })],
    });
  }
  scheduleSave();
  closeExercises();          // back to the workout view
  renderWorkout();
  loadPreviousForWorkout();  // pull previous / PR data for the new exercises
}

workoutFinishBtn.addEventListener("click", async () => {
  workoutFinishBtn.disabled = true;
  try {
    await saveWorkout();     // persist the latest edits first
    await maybeSyncRoutineFromWorkout();
    const res = await authFetch(WORKOUTS_API + "/active/finish", { method: "POST" });
    if (!res.ok && res.status !== 404) return;   // 404: already closed server-side
    endWorkoutUI();
  } catch (err) {
    /* stay on the workout screen */
  } finally {
    workoutFinishBtn.disabled = false;
  }
});

// True when the workout's exercise makeup differs from the routine's template:
// exercises added / removed / reordered, or a changed set count / tracking mode.
// The weights & reps logged this session don't count -- only structure.
function routineStructureChanged(wEx, rEx) {
  if (wEx.length !== rEx.length) return true;
  for (let i = 0; i < wEx.length; i++) {
    const a = wEx[i];
    const b = rEx[i];
    if ((a.exercise_id ?? a.name) !== (b.exercise_id ?? b.name)) return true;
    if (trackingOf(a) !== trackingOf(b)) return true;
    if ((a.sets || []).length !== (b.sets || []).length) return true;
  }
  return false;
}

// If this workout came from a routine AND its exercise list changed, offer to
// fold those changes back into the routine for future workouts.
async function maybeSyncRoutineFromWorkout() {
  const routineId = activeWorkout && activeWorkout.routine_id;
  if (!routineId) return;

  const routine = routines.find((r) => r.id === routineId);
  if (!routine) return;   // routine was deleted meanwhile

  const wEx = activeWorkout.content.exercises || [];
  const rEx = (routine.content && routine.content.exercises) || [];
  if (!routineStructureChanged(wEx, rEx)) return;

  const ok = await appConfirm({
    title: "Update routine?",
    body: `You changed the exercises in this workout. Update "${routine.name}" for future workouts?`,
    confirmLabel: "Update routine",
    cancelLabel: "Keep original",
  });
  if (!ok) return;

  const content = {
    exercises: activeWorkout.content.exercises.map((entry) => {
      const fields = TRACKING[trackingOf(entry)].fields;
      return {
        exercise_id: entry.exercise_id ?? null,
        name: entry.name,
        tracking_type: trackingOf(entry),
        sets: entry.sets.map((s) => {
          const out = {};
          for (const f of fields) out[f] = s[f] ?? null;
          return out;
        }),
      };
    }),
  };

  try {
    await authFetch(`${ROUTINES_API}/${routineId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: routine.name,
        content,
        folder_id: routine.folder_id,
        rest_seconds: routine.rest_seconds ?? null,
      }),
    });
    await loadRoutines();
  } catch (err) {
    /* non-fatal -- the workout still finishes */
  }
}

workoutDiscardBtn.addEventListener("click", async () => {
  if (!(await appConfirm({
    title: "Discard workout?",
    body: "This can't be undone.",
    confirmLabel: "Discard",
    danger: true,
  }))) return;
  workoutDiscardBtn.disabled = true;
  try {
    const res = await authFetch(WORKOUTS_API + "/active", { method: "DELETE" });
    if (!res.ok && res.status !== 404) return;
    endWorkoutUI();
  } catch (err) {
    /* stay on the workout screen */
  } finally {
    workoutDiscardBtn.disabled = false;
  }
});

// Shared teardown after a workout ends (finished or discarded).
function endWorkoutUI() {
  const endedId = activeWorkout && activeWorkout.id;
  activeWorkout = null;
  resetWorkoutSaveState(endedId);   // clears the WAL + any pending retry
  stopDurationTimer();
  endRestTimer();
  refreshStartButton();
  showView(home);
  loadHomeHistory();   // a just-finished workout should appear in the preview
}

// --- Routines ----------------------------------------------------------
const ROUTINES_API = "/api/routines";

// The routine currently open in the editor: { id?, name, content }. A deep copy,
// so nothing is saved until the Save button. originalRoutineJSON is the snapshot
// we compare against to detect unsaved changes.
let editingRoutine = null;
let originalRoutineJSON = "";

const FOLDERS_API = "/api/folders";

async function loadRoutines() {
  try {
    const [fRes, rRes] = await Promise.all([
      authFetch(FOLDERS_API),
      authFetch(ROUTINES_API),
    ]);
    folders = fRes.ok ? await fRes.json() : [];
    routines = rRes.ok ? await rRes.json() : [];
  } catch (err) {
    folders = [];
    routines = [];
  }
  renderFolders();
}

function defaultFolderId() {
  const d = folders.find((f) => f.is_default);
  return d ? d.id : (folders[0] && folders[0].id) || null;
}

// --- Import: pick a name + destination folder for a shared routine/workout ---
// The file a Share button downloaded elsewhere: { kind, version, name,
// rest_seconds, content }. Held here between picking the file and confirming
// the import dialog.
let pendingImportDoc = null;

importRoutineBtn.addEventListener("click", () => importRoutineFile.click());

importRoutineFile.addEventListener("change", async () => {
  const file = importRoutineFile.files && importRoutineFile.files[0];
  importRoutineFile.value = "";
  if (!file) return;

  let doc;
  try {
    doc = JSON.parse(await file.text());
  } catch (err) {
    showToast("That file isn't valid JSON.");
    return;
  }
  if (!doc || (doc.kind !== "routine" && doc.kind !== "workout") || !doc.content) {
    showToast("That file isn't a shared workout.");
    return;
  }

  pendingImportDoc = doc;
  setMsg(importMsgEl, "");
  importNameInput.value = doc.name || "";
  importFolderSelect.replaceChildren();
  for (const f of folders) {
    const opt = document.createElement("option");
    opt.value = f.id;
    opt.textContent = f.name;
    importFolderSelect.append(opt);
  }
  importFolderSelect.value = defaultFolderId() || "";
  openOverlay(importDialogEl);
  setTimeout(() => importNameInput.focus(), 50);
});

function closeImportDialog() {
  pendingImportDoc = null;
  closeOverlay(importDialogEl);
}

importCancelBtn.addEventListener("click", closeImportDialog);
importDialogEl.addEventListener("click", (e) => {   // tap the dimmed area to close
  if (e.target === importDialogEl) closeImportDialog();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !importDialogEl.hidden) closeImportDialog();
});

importConfirmBtn.addEventListener("click", async () => {
  if (!pendingImportDoc) return;
  const name = importNameInput.value.trim();
  if (!name) {
    importNameInput.focus();
    return;
  }
  importConfirmBtn.disabled = true;
  setMsg(importMsgEl, "");
  try {
    const res = await authFetch(`${ROUTINES_API}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        folder_id: importFolderSelect.value || null,
        payload: pendingImportDoc,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(importMsgEl, detailToText(data.detail) || "Import failed.");
      return;
    }
    pendingImportDoc = null;
    closeOverlay(importDialogEl);
    await loadRoutines();
    showToast("Imported");
  } catch (err) {
    setMsg(importMsgEl, err.message || "Could not reach the server.");
  } finally {
    importConfirmBtn.disabled = false;
  }
});

// --- Folder mutations ---
async function toggleFolder(folder) {
  folder.collapsed = !folder.collapsed;
  renderFolders();
  try {
    await authFetch(`${FOLDERS_API}/${folder.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collapsed: folder.collapsed }),
    });
  } catch (err) {
    /* best effort */
  }
}

newFolderBtn.addEventListener("click", async () => {
  const name = (await appConfirm({
    title: "New folder",
    confirmLabel: "Create",
    prompt: { placeholder: "Folder name" },
  })) || "";
  if (!name) return;
  try {
    const res = await authFetch(FOLDERS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) await loadRoutines();
  } catch (err) {
    /* ignore */
  }
});

async function renameFolder(folder) {
  const name = (await appConfirm({
    title: "Rename folder",
    confirmLabel: "Rename",
    prompt: { value: folder.name },
  })) || "";
  if (!name || name === folder.name) return;
  try {
    const res = await authFetch(`${FOLDERS_API}/${folder.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (res.ok) await loadRoutines();
  } catch (err) {
    /* ignore */
  }
}

async function deleteFolder(folder) {
  if (!(await appConfirm({
    title: `Delete "${folder.name}"?`,
    body: "Its routines move to My Routines.",
    confirmLabel: "Delete",
    danger: true,
  }))) return;
  try {
    const res = await authFetch(`${FOLDERS_API}/${folder.id}`, { method: "DELETE" });
    if (res.status === 204) await loadRoutines();
  } catch (err) {
    /* ignore */
  }
}

// Reorder among the non-default folders (di = index within that subset).
async function reorderFolder(di, dir) {
  const nonDefault = folders.filter((f) => !f.is_default);
  const j = di + dir;
  if (j < 0 || j >= nonDefault.length) return;
  [nonDefault[di], nonDefault[j]] = [nonDefault[j], nonDefault[di]];
  folders = folders.filter((f) => f.is_default).concat(nonDefault);
  renderFolders();
  try {
    const res = await authFetch(FOLDERS_API + "/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: nonDefault.map((f) => f.id) }),
    });
    if (res.ok) folders = await res.json();
  } catch (err) {
    loadRoutines();
    return;
  }
  renderFolders();
}

// Reorder a routine within its folder. `mine` is that folder's ordered routines.
async function moveRoutineInFolder(folder, mine, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= mine.length) return;
  [mine[i], mine[j]] = [mine[j], mine[i]];
  // Reflect the new order in the flat `routines` array before re-render.
  const others = routines.filter((r) => r.folder_id !== folder.id);
  routines = others.concat(mine);
  renderFolders();
  try {
    const res = await authFetch(ROUTINES_API + "/order", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder_id: folder.id, ids: mine.map((r) => r.id) }),
    });
    if (res.ok) routines = await res.json();
  } catch (err) {
    loadRoutines();
    return;
  }
  renderFolders();
}

editRoutinesBtn.addEventListener("click", () => {
  editMode = !editMode;
  renderFolders();
});

// Start (or resume) a workout from a routine.
async function startRoutine(routine) {
  if (activeWorkout) {
    if (!(await appConfirm({
      title: "Workout in progress",
      body: "Open the one you already have going?",
      confirmLabel: "Open workout",
    }))) return;
    openWorkout();
    return;
  }
  try {
    const res = await authFetch(WORKOUTS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ routine_id: routine.id }),
    });
    if (!res.ok) return;
    activeWorkout = await res.json();
    openWorkout();
  } catch (err) {
    /* stay on home */
  }
}

// --- Routine editor --------------------------------------------------
newRoutineBtn.addEventListener("click", () => openRoutineEditor(null));

function openRoutineEditor(routine) {
  const folderId = routine ? routine.folder_id : defaultFolderId();
  const rest = routine ? (routine.rest_seconds ?? null) : null;
  editingRoutine = routine
    ? { id: routine.id, name: routine.name, folder_id: folderId, rest_seconds: rest, content: deepCopy(routine.content) }
    : { name: "", folder_id: folderId, rest_seconds: null, content: { exercises: [] } };
  if (!editingRoutine.content || !Array.isArray(editingRoutine.content.exercises)) {
    editingRoutine.content = { exercises: [] };
  }
  originalRoutineJSON = JSON.stringify(editingRoutine);

  routineTitleEl.textContent = routine ? "Edit routine" : "New routine";
  routineNameInput.value = editingRoutine.name;
  routineRestInput.value = editingRoutine.rest_seconds ?? "";
  routineShareBtn.hidden = !routine;
  routineDeleteBtn.hidden = !routine;

  routineFolderSelect.replaceChildren();
  for (const f of folders) {
    const opt = document.createElement("option");
    opt.value = f.id;
    opt.textContent = f.name;
    routineFolderSelect.append(opt);
  }
  routineFolderSelect.value = editingRoutine.folder_id || defaultFolderId() || "";

  showView(routineView);
  renderRoutineEditor();
}

function closeRoutineEditor() {
  editingRoutine = null;
  showView(home);
}

function deepCopy(obj) {
  return JSON.parse(JSON.stringify(obj ?? {}));
}

routineNameInput.addEventListener("input", () => {
  if (editingRoutine) editingRoutine.name = routineNameInput.value;
});

routineFolderSelect.addEventListener("change", () => {
  if (editingRoutine) editingRoutine.folder_id = routineFolderSelect.value;
});

routineRestInput.addEventListener("input", () => {
  if (!editingRoutine) return;
  const v = routineRestInput.value.trim();
  if (v === "") {
    editingRoutine.rest_seconds = null;
  } else {
    editingRoutine.rest_seconds = Math.max(0, Math.min(3600, parseInt(v, 10) || 0));
  }
});

function renderRoutineEditor() {
  if (!editingRoutine) return;
  const exercises = editingRoutine.content.exercises;

  routineExercisesEl.replaceChildren();
  routineEmptyMsg.hidden = exercises.length > 0;
  exercises.forEach((entry, i) => {
    routineExercisesEl.append(buildRoutineExerciseBlock(entry, i));
  });
}

// Swap the exercise at index i with its neighbour in the given direction.
function moveRoutineExercise(i, dir) {
  const arr = editingRoutine.content.exercises;
  const j = i + dir;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  renderRoutineEditor();
}

// Like buildExerciseBlock, but a template row: SET | LBS | REPS | remove,
// no done checkbox, no notes, no stats. The head carries ▲ ▼ reorder controls.
function buildRoutineExerciseBlock(entry, exIndex) {
  const count = editingRoutine.content.exercises.length;
  const block = document.createElement("div");
  block.className = "workout-exercise";

  const head = document.createElement("div");
  head.className = "workout-exercise-head";

  const name = document.createElement("span");
  name.className = "workout-exercise-name";
  name.textContent = entry.name;

  const controls = document.createElement("div");
  controls.className = "workout-exercise-controls";
  controls.append(
    moveBtn(-1, exIndex === 0, () => moveRoutineExercise(exIndex, -1)),
    moveBtn(1, exIndex === count - 1, () => moveRoutineExercise(exIndex, 1)),
  );

  const removeEx = removeBtn(() => {
    editingRoutine.content.exercises.splice(exIndex, 1);
    renderRoutineEditor();
  });
  controls.append(removeEx);

  head.append(name, controls);
  block.append(head);

  const restLabel = document.createElement("button");
  restLabel.type = "button";
  restLabel.className = "exercise-rest";
  restLabel.textContent = entry.rest_seconds != null
    ? `⏱ ${fmtRest(entry.rest_seconds)}`
    : "⏱ default";
  restLabel.setAttribute("aria-label", "Rest timer");
  restLabel.addEventListener("click", () => {
    openRestEditor({ entry, onSave: renderRoutineEditor });
  });
  block.append(restLabel);

  const mode = trackingOf(entry);
  const t = TRACKING[mode];

  const grid = document.createElement("div");
  grid.className = "sets-grid sets-grid--template";
  grid.style.gridTemplateColumns = setsGridCols(mode, {
    withPrev: false,
    withDone: false,
  });
  for (const label of ["SET", ...t.heads]) {
    const cell = document.createElement("div");
    cell.className = "sets-grid-head";
    cell.textContent = label;
    grid.append(cell);
  }

  entry.sets.forEach((set, setIndex) => {
    const num = document.createElement("div");
    num.className = "set-num set-num--tappable";
    num.textContent = String(setIndex + 1);
    const badge = setTypeBadge(set);
    if (badge) num.append(badge);
    num.addEventListener("click", () => {
      openSetTypeEditor({
        set,
        onSave: renderRoutineEditor,
        onRemove: () => {
          entry.sets.splice(entry.sets.indexOf(set), 1);
          renderRoutineEditor();
        },
      });
    });

    const inputs = t.fields.map((f) => {
      const meta = fieldMeta(mode, f);
      const inp = document.createElement("input");
      inp.className = "set-input" + (f === "seconds" ? " set-input--time" : "");
      inp.type = "text";
      inp.inputMode = meta.mode;
      if (meta.placeholder) inp.placeholder = meta.placeholder;
      inp.value = meta.show(set[f]);
      inp.addEventListener("input", () => {
        if (meta.clock) inp.value = autoColon(inp.value);
        set[f] = meta.parse(inp.value);
      });
      return inp;
    });

    grid.append(num, ...inputs);
  });

  block.append(grid);

  const addSet = document.createElement("button");
  addSet.type = "button";
  addSet.className = "ghost workout-add-set";
  addSet.textContent = "+ Add Set";
  addSet.addEventListener("click", () => {
    entry.sets.push(emptySetFor(mode));
    renderRoutineEditor();
  });
  block.append(addSet);

  return block;
}

routineAddExerciseBtn.addEventListener("click", () => {
  openExercises({ onPick: addExercisesToRoutine, returnTo: routineView });
});

function addExercisesToRoutine(list) {
  for (const ex of list) {
    const mode = TRACKING[ex.tracking_type] ? ex.tracking_type : "weight_reps";
    editingRoutine.content.exercises.push({
      exercise_id: ex.id,
      name: ex.name,
      tracking_type: mode,
      sets: [emptySetFor(mode)],
    });
  }
  closeExercises();          // back to the routine editor
  renderRoutineEditor();
}

routineSaveBtn.addEventListener("click", async () => {
  const name = routineNameInput.value.trim();
  if (!name) {
    routineNameInput.focus();
    return;
  }
  routineSaveBtn.disabled = true;
  const payload = {
    name,
    content: editingRoutine.content,
    folder_id: editingRoutine.folder_id || null,
    rest_seconds: editingRoutine.rest_seconds ?? null,
  };
  const editing = Boolean(editingRoutine.id);
  try {
    const res = await authFetch(
      editing ? `${ROUTINES_API}/${editingRoutine.id}` : ROUTINES_API,
      {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    if (!res.ok) return;
    await loadRoutines();
    closeRoutineEditor();
  } catch (err) {
    /* stay in the editor */
  } finally {
    routineSaveBtn.disabled = false;
  }
});

routineShareBtn.addEventListener("click", () => {
  if (!editingRoutine || !editingRoutine.id) return;
  downloadShare(`${ROUTINES_API}/${editingRoutine.id}/share`, editingRoutine.name);
});

routineDeleteBtn.addEventListener("click", async () => {
  if (!editingRoutine || !editingRoutine.id) return;
  if (!(await appConfirm({
    title: `Delete "${editingRoutine.name}"?`,
    confirmLabel: "Delete",
    danger: true,
  }))) return;
  routineDeleteBtn.disabled = true;
  try {
    const res = await authFetch(`${ROUTINES_API}/${editingRoutine.id}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 404) return;
    await loadRoutines();
    closeRoutineEditor();
  } catch (err) {
    /* stay in the editor */
  } finally {
    routineDeleteBtn.disabled = false;
  }
});

routineBackBtn.addEventListener("click", async () => {
  if (!editingRoutine) {
    closeRoutineEditor();
    return;
  }
  editingRoutine.name = routineNameInput.value;
  const dirty = JSON.stringify(editingRoutine) !== originalRoutineJSON;
  if (dirty && !(await appConfirm({
    title: "Discard changes?",
    confirmLabel: "Discard",
    danger: true,
  }))) return;
  closeRoutineEditor();
});

// --- History ---------------------------------------------------------
function fmtDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    weekday: "short", month: "short", day: "numeric",
    hour: "numeric", minute: "2-digit",
  });
}

function fmtVolume(v) {
  return `${Number.isInteger(v) ? v : Math.round(v)} lb`;
}

function routineName(routineId) {
  const r = routines.find((x) => x.id === routineId);
  return r ? r.name : "Workout";
}

// A human label for a workout. Prefers the server-supplied routine name; falls
// back to a client-side routine lookup (for endpoints that don't send it), then
// to a time-of-day label so ad-hoc workouts still read as something.
function timeOfDayLabel(iso) {
  const h = iso ? new Date(iso).getHours() : 12;
  if (h < 5 || h >= 21) return "Night workout";
  if (h < 12) return "Morning workout";
  if (h < 17) return "Afternoon workout";
  return "Evening workout";
}

function workoutLabel(w) {
  if (w.name) return w.name;
  if (w.routine_id) {
    const r = routines.find((x) => x.id === w.routine_id);
    if (r) return r.name;
  }
  return timeOfDayLabel(w.finished_at || w.started_at || w.at);
}

// Where the history detail was opened from, so its back button returns there.
let historyDetailFrom = home;

homeHistoryMoreBtn.addEventListener("click", openHistory);
historyBackBtn.addEventListener("click", () => showView(home));
historyDetailBackBtn.addEventListener("click", async () => {
  if (!(await confirmDiscardHistoryEdit())) return;
  historyEditDraft = null;
  leaveHistoryDetail();
});

// Return to wherever the detail was opened from. The live workout goes through
// openWorkout() so its rest timer bar comes back; screens showing data that an
// edit or delete changed are refreshed.
function leaveHistoryDetail() {
  const to = historyDetailFrom;
  if (to === workoutView && activeWorkout) openWorkout();
  else showView(to);
  if (!historyDetailChanged) return;
  historyDetailChanged = false;
  if (to === calendarView) loadCalendar();
  if (to === exercisesView && !exercisePickHandler) applyExerciseFilters();
  if (to.contains(progressExerciseListEl)) renderExerciseProgress();
}

// One history entry: a clickable summary that opens the detail, plus a ↻ button
// that starts a brand-new workout pre-filled from this one.
function buildHistoryRow(w) {
  const row = document.createElement("div");
  row.className = "history-row";

  const main = document.createElement("button");
  main.type = "button";
  main.className = "history-row-main";
  const title = document.createElement("span");
  title.className = "history-row-title";
  title.textContent = workoutLabel(w);
  const meta = document.createElement("span");
  meta.className = "history-row-meta";
  meta.textContent =
    `${fmtDate(w.finished_at || w.started_at)}  ·  ` +
    `${w.exercise_count} exercise${w.exercise_count === 1 ? "" : "s"}  ·  ` +
    `${w.set_count} set${w.set_count === 1 ? "" : "s"}  ·  ${fmtVolume(w.volume)}` +
    (w.avg_hr != null ? `  ·  ♥ ${w.avg_hr}` : "") +
    (w.calories != null ? `  ·  ${w.calories} kcal` : "");
  main.append(title, meta);
  main.addEventListener("click", () => openHistoryDetail(w.id));

  const repeat = document.createElement("button");
  repeat.type = "button";
  repeat.className = "history-row-repeat";
  repeat.textContent = "↻";
  repeat.title = "Do this workout again";
  repeat.setAttribute("aria-label", "Repeat this workout");
  repeat.addEventListener("click", () => repeatWorkout(w.id));

  row.append(main, repeat);
  return row;
}

// The 3-row preview at the bottom of the home screen.
async function loadHomeHistory() {
  try {
    const res = await authFetch(WORKOUTS_API + "?limit=3");
    if (!res.ok) { homeHistoryEl.hidden = true; return; }
    const items = await res.json();
    homeHistoryListEl.replaceChildren();
    if (items.length === 0) { homeHistoryEl.hidden = true; return; }
    for (const w of items) homeHistoryListEl.append(buildHistoryRow(w));
    homeHistoryEl.hidden = false;
  } catch (err) {
    homeHistoryEl.hidden = true;
  } finally {
    loadHomeCalendar();   // keep the current-month grid in sync with the preview
  }
}

// Compact grid of the current month under "Recent workouts": days with a
// finished workout open it, empty past days log one (same handlers as the full
// Calendar).
async function loadHomeCalendar() {
  try {
    const res = await authFetch(WORKOUTS_API + "/calendar");
    if (!res.ok) { homeCalendarEl.hidden = true; return; }
    const items = await res.json();          // [{id, at, name}] ascending
    if (items.length === 0) { homeCalendarEl.hidden = true; return; }
    const now = new Date();
    homeCalendarTitleEl.textContent =
      now.toLocaleDateString(undefined, { month: "long" });
    homeCalendarGridEl.replaceChildren(
      buildCalendarMonth(
        now.getFullYear(), now.getMonth(),
        bucketWorkoutsByDay(items), calDayKey(now),
        { compact: true },
      ),
    );
    homeCalendarEl.hidden = false;
  } catch (err) {
    homeCalendarEl.hidden = true;
  }
}

function openHistory() {
  showView(historyView);
  loadHistory();
}

async function loadHistory() {
  historyStatusEl.textContent = "Loading…";
  historyListEl.replaceChildren();
  try {
    const res = await authFetch(WORKOUTS_API + "?limit=100");
    if (!res.ok) {
      historyStatusEl.textContent = "Could not load history.";
      return;
    }
    renderHistoryList(await res.json());
  } catch (err) {
    historyStatusEl.textContent = err.message || "Could not reach the server.";
  }
}

function renderHistoryList(items) {
  historyListEl.replaceChildren();
  if (items.length === 0) {
    historyStatusEl.textContent = "No finished workouts yet.";
    return;
  }
  historyStatusEl.textContent = `${items.length} workout${items.length === 1 ? "" : "s"}`;
  for (const w of items) historyListEl.append(buildHistoryRow(w));
}

// Start a fresh workout from a past one.
async function repeatWorkout(workoutId) {
  if (activeWorkout) {
    if (!(await appConfirm({
      title: "Workout in progress",
      body: "Open the one you already have going?",
      confirmLabel: "Open workout",
    }))) return;
    openWorkout();
    return;
  }
  try {
    const res = await authFetch(WORKOUTS_API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from_workout_id: workoutId }),
    });
    if (!res.ok) return;
    activeWorkout = await res.json();
    openWorkout();
  } catch (err) {
    /* stay put */
  }
}

let historyDetailId = null;
let historyDetailWorkout = null;   // the loaded workout
// Edit mode: a deep copy of its content being changed (null in view mode), and
// a JSON snapshot to tell whether anything was changed.
let historyEditDraft = null;
let historyEditSnapshot = "";
// Something was saved / deleted here, so the screen we return to may be stale.
let historyDetailChanged = false;

// Remember the screen we came from (History, Calendar, home, the Exercises
// library, Progress, or the live workout) so Back returns there, then show it.
function showHistoryDetailView() {
  const current = ALL_VIEWS.find((v) => !v.hidden);
  if (current && current !== historyDetailView) historyDetailFrom = current;
  showView(historyDetailView);
}

async function openHistoryDetail(id) {
  historyDetailId = id;
  historyDetailWorkout = null;
  historyEditDraft = null;
  showHistoryDetailView();
  historyDetailMetaEl.textContent = "Loading…";
  historyDetailEditBtn.hidden = true;
  historyDetailEditActionsEl.hidden = true;
  historyDetailDetailsEl.replaceChildren();
  historyDetailExercisesEl.replaceChildren();
  try {
    const res = await authFetch(`${WORKOUTS_API}/${id}`);
    if (!res.ok) {
      historyDetailMetaEl.textContent = "Could not load this workout.";
      return;
    }
    historyDetailWorkout = await res.json();
    renderHistoryDetail();
  } catch (err) {
    historyDetailMetaEl.textContent = err.message || "Could not reach the server.";
  }
}

// View mode: the read-only summary. Edit mode: editable exercise blocks, the
// heart rate & calories card, + Add Exercise and Save / Cancel.
function renderHistoryDetail() {
  const w = historyDetailWorkout;
  if (!w) return;
  const editing = !!historyEditDraft;
  historyDetailTitleEl.textContent = workoutLabel(w);
  historyDetailMetaEl.textContent = fmtDate(w.finished_at || w.started_at);
  historyDetailEditBtn.hidden = editing;
  historyDetailShareBtn.hidden = editing;
  historyDetailDeleteBtn.hidden = editing;
  historyDetailEditActionsEl.hidden = !editing;
  renderWorkoutDetails(historyDetailDetailsEl, w, {
    readOnly: !editing,
    onSaved: () => { historyDetailChanged = true; loadHistory(); loadHomeHistory(); },
  });
  if (editing) {
    historyDetailExercisesEl.replaceChildren(
      ...historyEditDraft.exercises.map(buildHistoryEditBlock),
    );
  } else {
    renderWorkoutReadonly(historyDetailExercisesEl, w.content);
  }
}

function enterHistoryEdit() {
  if (!historyDetailWorkout) return;
  historyEditDraft = deepCopy(historyDetailWorkout.content);
  if (!Array.isArray(historyEditDraft.exercises)) historyEditDraft.exercises = [];
  historyEditSnapshot = JSON.stringify(historyEditDraft);
  renderHistoryDetail();
}
historyDetailEditBtn.addEventListener("click", enterHistoryEdit);

// True when it's fine to drop the edit (nothing changed, or the user agreed).
async function confirmDiscardHistoryEdit() {
  if (!historyEditDraft) return true;
  if (!historyDetailId) {
    // A new past workout that was never saved: ask only if something was entered.
    const w = historyDetailWorkout;
    const entered = historyEditDraft.exercises.length > 0
      || w.avg_hr != null || w.calories != null;
    if (!entered) return true;
    return appConfirm({
      title: "Discard this workout?",
      body: "It hasn't been saved.",
      confirmLabel: "Discard",
      danger: true,
    });
  }
  if (JSON.stringify(historyEditDraft) === historyEditSnapshot) return true;
  return appConfirm({
    title: "Discard changes?",
    body: "Your edits to this workout haven't been saved.",
    confirmLabel: "Discard",
    danger: true,
  });
}

historyDetailCancelBtn.addEventListener("click", async () => {
  if (!(await confirmDiscardHistoryEdit())) return;
  historyEditDraft = null;
  // Nothing saved for a new past workout, so there's no view mode to show.
  if (!historyDetailId) leaveHistoryDetail();
  else renderHistoryDetail();
});

historyDetailSaveBtn.addEventListener("click", async () => {
  if (!historyEditDraft) return;
  const isNew = !historyDetailId;
  historyDetailSaveBtn.disabled = true;
  try {
    let res;
    if (isNew) {
      // First save of a logged past workout: this is when it's created.
      const w = historyDetailWorkout;
      res = await authFetch(WORKOUTS_API + "/past", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          started_at: w.started_at,
          duration_minutes: Math.round((new Date(w.finished_at) - new Date(w.started_at)) / 60000),
          routine_id: w.routine_id,
          content: historyEditDraft,
          avg_hr: w.avg_hr,
          calories: w.calories,
        }),
      });
    } else {
      res = await authFetch(`${WORKOUTS_API}/${historyDetailId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: historyEditDraft }),
      });
    }
    if (!res.ok) throw new Error(isNew ? "Could not save the workout" : "Could not save changes");
    historyDetailWorkout = await res.json();
    historyDetailId = historyDetailWorkout.id;
    historyEditDraft = null;
    historyDetailChanged = true;
    exerciseStatsCache.clear();   // exercise history is computed from this content
    loadHistory();
    loadHomeHistory();
    if (activeWorkout) loadPreviousForWorkout();   // PREV values may have changed
    renderHistoryDetail();
    showToast(isNew ? "Workout logged" : "Workout updated");
  } catch (err) {
    showToast(err.message || "Could not reach the server");
  } finally {
    historyDetailSaveBtn.disabled = false;
  }
});

historyDetailAddExerciseBtn.addEventListener("click", () => {
  openExercises({
    returnTo: historyDetailView,
    onPick: (list) => {
      for (const ex of list) {
        const mode = TRACKING[ex.tracking_type] ? ex.tracking_type : "weight_reps";
        historyEditDraft.exercises.push({
          exercise_id: ex.id,
          name: ex.name,
          tracking_type: mode,
          notes: "",
          sets: [emptySetFor(mode, { done: true })],
        });
      }
      closeExercises();
      renderHistoryDetail();
    },
  });
});

// One exercise of a past workout in edit mode: like the routine editor's block,
// plus the ✓ done column and notes. Changes go to historyEditDraft only.
function buildHistoryEditBlock(entry, exIndex) {
  const exercises = historyEditDraft.exercises;
  const rerender = renderHistoryDetail;
  const block = document.createElement("div");
  block.className = "workout-exercise";

  const head = document.createElement("div");
  head.className = "workout-exercise-head";
  const name = document.createElement("span");
  name.className = "workout-exercise-name";
  name.textContent = entry.name;
  const move = (dir) => () => {
    const j = exIndex + dir;
    [exercises[exIndex], exercises[j]] = [exercises[j], exercises[exIndex]];
    rerender();
  };
  const controls = document.createElement("div");
  controls.className = "workout-exercise-controls";
  controls.append(
    moveBtn(-1, exIndex === 0, move(-1)),
    moveBtn(1, exIndex === exercises.length - 1, move(1)),
    removeBtn(() => { exercises.splice(exIndex, 1); rerender(); }),
  );
  head.append(name, controls);
  block.append(head);

  const notes = document.createElement("textarea");
  notes.className = "workout-notes";
  notes.rows = 1;
  notes.placeholder = "Add notes here…";
  notes.value = entry.notes || "";
  notes.hidden = !notes.value.trim();
  notes.addEventListener("input", () => { entry.notes = notes.value; });
  notes.addEventListener("blur", () => {
    if (notes.value.trim()) return;
    notes.hidden = true;
    entry.notes = notes.value = "";
  });
  block.append(notes);

  const noteBtn = document.createElement("button");
  noteBtn.type = "button";
  noteBtn.className = "exercise-rest exercise-note-btn";
  noteBtn.textContent = "+ Note";
  noteBtn.addEventListener("click", () => {
    notes.hidden = false;
    notes.focus();
    notes.setSelectionRange(notes.value.length, notes.value.length);
  });
  const noteRow = document.createElement("div");
  noteRow.className = "exercise-rest-row";
  noteRow.append(noteBtn);
  block.append(noteRow);

  const mode = trackingOf(entry);
  const t = TRACKING[mode];
  const grid = document.createElement("div");
  grid.className = "sets-grid";
  grid.style.gridTemplateColumns = setsGridCols(mode, { withPrev: false });
  for (const label of ["SET", ...t.heads, "✓"]) {
    const cell = document.createElement("div");
    cell.className = "sets-grid-head";
    cell.textContent = label;
    grid.append(cell);
  }

  entry.sets.forEach((set, setIndex) => {
    const num = document.createElement("div");
    num.className = "set-num set-num--tappable";
    num.textContent = String(setIndex + 1);
    const badge = setTypeBadge(set);
    if (badge) num.append(badge);
    num.addEventListener("click", () => {
      openSetTypeEditor({
        set,
        onSave: rerender,
        onRemove: () => {
          entry.sets.splice(entry.sets.indexOf(set), 1);
          rerender();
        },
      });
    });

    const inputs = t.fields.map((f) => {
      const meta = fieldMeta(mode, f);
      const inp = document.createElement("input");
      inp.className = "set-input" + (f === "seconds" ? " set-input--time" : "");
      inp.type = "text";
      inp.inputMode = meta.mode;
      if (meta.placeholder) inp.placeholder = meta.placeholder;
      inp.value = meta.show(set[f]);
      inp.addEventListener("input", () => {
        if (meta.clock) inp.value = autoColon(inp.value);
        set[f] = meta.parse(inp.value);
      });
      return inp;
    });

    const doneWrap = document.createElement("label");
    doneWrap.className = "set-done-wrap";
    const done = document.createElement("input");
    done.type = "checkbox";
    done.className = "set-done";
    done.checked = !!set.done;
    done.addEventListener("change", () => { set.done = done.checked; });
    doneWrap.append(done);

    grid.append(num, ...inputs, doneWrap);
  });
  block.append(grid);

  const addSet = document.createElement("button");
  addSet.type = "button";
  addSet.className = "ghost workout-add-set";
  addSet.textContent = "+ Add Set";
  addSet.addEventListener("click", () => {
    const last = entry.sets[entry.sets.length - 1];
    // Start from the previous set's numbers -- usually what you'd type anyway.
    const extra = { done: true };
    if (last) for (const f of t.fields) extra[f] = last[f] ?? null;
    entry.sets.push(emptySetFor(mode, extra));
    rerender();
  });
  block.append(addSet);

  return block;
}

historyDetailShareBtn.addEventListener("click", () => {
  if (!historyDetailId) return;
  downloadShare(`${WORKOUTS_API}/${historyDetailId}/share`, historyDetailTitleEl.textContent);
});

historyDetailDeleteBtn.addEventListener("click", async () => {
  if (!historyDetailId) return;
  if (!(await appConfirm({
    title: "Delete workout?",
    body: "It's removed from your history everywhere.",
    confirmLabel: "Delete",
    danger: true,
  }))) return;
  const deletedId = historyDetailId;
  historyDetailDeleteBtn.disabled = true;
  try {
    const res = await authFetch(`${WORKOUTS_API}/${deletedId}`, { method: "DELETE" });
    if (res.status !== 204 && res.status !== 404) return;
    exerciseStatsCache.clear();   // any exercise's stats may have changed
    historyDetailChanged = true;
    leaveHistoryDetail();
    loadHistory();
    loadHomeHistory();
    showToast("Workout deleted");
  } catch (err) {
    /* stay put */
  } finally {
    historyDetailDeleteBtn.disabled = false;
  }
});

// --- Calendar -------------------------------------------------------------
// A continuous vertical run of month grids, from the first workout's month
// through next month, auto-centred on the current month. Days with a finished
// workout are highlighted and carry a chip per workout that opens its summary.
const CAL_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const CAL_WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

// Local Y-M-D key, so workouts bucket by the day the user sees (not UTC).
const calDayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

menuCalendarBtn.addEventListener("click", () => { closeSideMenu(); openCalendar(); });
calendarBackBtn.addEventListener("click", () => showView(home));

async function openCalendar() {
  showView(calendarView);
  await loadCalendar();
}

async function loadCalendar() {
  calendarStatusEl.textContent = "Loading…";
  calendarScrollEl.replaceChildren();
  try {
    const res = await authFetch(WORKOUTS_API + "/calendar");
    if (!res.ok) {
      calendarStatusEl.textContent = "Could not load your calendar.";
      return;
    }
    renderCalendar(await res.json());   // [{id, at, name}] ascending by date
  } catch (err) {
    calendarStatusEl.textContent = err.message || "Could not reach the server.";
  }
}

// { "y-m-d": [{id, name, at}, ...] } keyed by local day.
function bucketWorkoutsByDay(items) {
  const byDay = new Map();
  for (const w of items) {
    const key = calDayKey(new Date(w.at));
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push({ id: w.id, name: w.name || timeOfDayLabel(w.at), at: w.at });
  }
  return byDay;
}

function renderCalendar(items) {
  calendarStatusEl.textContent = items.length ? "" : "No workouts logged yet.";

  const byDay = bucketWorkoutsByDay(items);

  const now = new Date();
  const firstAt = items.length ? new Date(items[0].at) : now;
  let y = firstAt.getFullYear();
  let m = firstAt.getMonth();
  const endY = now.getFullYear();
  const endM = now.getMonth() + 1;          // one trailing month for headroom
  const todayKey = calDayKey(now);
  let currentMonthEl = null;

  while (y < endY || (y === endY && m <= endM)) {
    const monthEl = buildCalendarMonth(y, m, byDay, todayKey);
    if (y === now.getFullYear() && m === now.getMonth()) currentMonthEl = monthEl;
    calendarScrollEl.append(monthEl);
    m++;
    if (m > 11) { m = 0; y++; }
  }

  if (currentMonthEl) {
    requestAnimationFrame(() => currentMonthEl.scrollIntoView({ block: "center" }));
  }
}

// opts.compact: for the home-screen mini month -- no month heading (the section
// has its own), and workout days show a dot instead of the workout name.
function buildCalendarMonth(year, month, byDay, todayKey, opts = {}) {
  const wrap = document.createElement("div");
  wrap.className = "calendar-month";

  if (!opts.compact) {
    const label = document.createElement("div");
    label.className = "calendar-month-label";
    label.textContent = `${CAL_MONTHS[month]} ${year}`;
    wrap.append(label);
  }

  const head = document.createElement("div");
  head.className = "calendar-weekdays";
  for (const d of CAL_WEEKDAYS) {
    const c = document.createElement("span");
    c.className = "calendar-weekday";
    c.textContent = d;
    head.append(c);
  }
  wrap.append(head);

  const grid = document.createElement("div");
  grid.className = "calendar-grid";

  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let i = 0; i < firstDow; i++) {
    const blank = document.createElement("div");
    blank.className = "calendar-day calendar-day--empty";
    grid.append(blank);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${year}-${month}-${day}`;
    const workouts = byDay.get(key);

    // A day with workouts is itself the button. An empty day up to today is one
    // too -- tap it to log a workout for that day.
    const loggable = !workouts && new Date(year, month, day) <= new Date();
    const cell = document.createElement(workouts || loggable ? "button" : "div");
    cell.className = "calendar-day";
    if (workouts || loggable) cell.type = "button";
    if (loggable) {
      cell.classList.add("calendar-day--loggable");
      cell.setAttribute("aria-label", "Log a workout for this day");
      cell.addEventListener("click", () => openPastWorkoutDialog(new Date(year, month, day)));
    }
    if (key === todayKey) cell.classList.add("calendar-day--today");

    const num = document.createElement("div");
    num.className = "calendar-day-num";
    num.textContent = day;
    cell.append(num);

    if (workouts) {
      cell.classList.add("calendar-day--has-workout");
      cell.title = workouts.map((w) => w.name).join(", ");

      if (opts.compact) {
        const dot = document.createElement("span");
        dot.className = "calendar-day-dot";
        cell.append(dot);
      } else {
        const label = document.createElement("div");
        label.className = "calendar-day-label";
        label.textContent = workouts.length === 1
          ? workouts[0].name
          : `${workouts[0].name} +${workouts.length - 1}`;
        cell.append(label);
      }

      // One workout jumps straight to it; several open a chooser.
      cell.addEventListener("click", () => {
        if (workouts.length === 1) openHistoryDetail(workouts[0].id);
        else openDayPicker(workouts);
      });
    }
    grid.append(cell);
  }
  wrap.append(grid);
  return wrap;
}

// Chooser shown when a tapped calendar day holds more than one workout.
function openDayPicker(workouts) {
  dayPickerTitleEl.textContent = new Date(workouts[0].at).toLocaleDateString(
    undefined, { weekday: "long", month: "long", day: "numeric" },
  );
  dayPickerListEl.replaceChildren();
  for (const w of workouts) {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "day-picker-item";
    const name = document.createElement("span");
    name.textContent = w.name;
    const time = document.createElement("span");
    time.className = "day-picker-time";
    time.textContent = "  ·  " + new Date(w.at).toLocaleTimeString(
      undefined, { hour: "numeric", minute: "2-digit" },
    );
    item.append(name, time);
    item.addEventListener("click", () => { closeDayPicker(); openHistoryDetail(w.id); });
    dayPickerListEl.append(item);
  }
  const logAnother = document.createElement("button");
  logAnother.type = "button";
  logAnother.className = "ghost day-picker-log";
  logAnother.textContent = "+ Log another workout";
  logAnother.addEventListener("click", () => {
    closeDayPicker();
    openPastWorkoutDialog(new Date(workouts[0].at));
  });
  dayPickerListEl.append(logAnother);
  openOverlay(dayPickerEl);
}

function closeDayPicker() {
  closeOverlay(dayPickerEl);
}

dayPickerCancelBtn.addEventListener("click", closeDayPicker);
dayPickerEl.addEventListener("click", (e) => {   // tap the dimmed area to close
  if (e.target === dayPickerEl) closeDayPicker();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !dayPickerEl.hidden) closeDayPicker();
});

// --- Log a past workout --------------------------------------------------
// Creates the workout already finished on the chosen day (optionally prefilled
// from a routine), then opens it in History's editor to fill in the sets.
const pad2 = (n) => String(n).padStart(2, "0");
const dateInputValue = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function openPastWorkoutDialog(day) {
  const today = new Date();
  if (!day) {
    day = new Date();
    day.setDate(day.getDate() - 1);   // History button: default to yesterday
  }
  pastWorkoutDateInput.max = dateInputValue(today);
  pastWorkoutDateInput.value = dateInputValue(day);
  pastWorkoutErrorEl.hidden = true;

  pastWorkoutRoutineSelect.replaceChildren(new Option("Blank workout", ""));
  const folderName = new Map(folders.map((f) => [f.id, f.name]));
  for (const r of routines) {
    const folder = folderName.get(r.folder_id);
    pastWorkoutRoutineSelect.append(new Option(folder ? `${r.name} (${folder})` : r.name, r.id));
  }
  openOverlay(pastWorkoutEl);
}

historyLogPastBtn.addEventListener("click", () => openPastWorkoutDialog());
pastWorkoutCancelBtn.addEventListener("click", () => closeOverlay(pastWorkoutEl));
pastWorkoutEl.addEventListener("click", (e) => {
  if (e.target === pastWorkoutEl) closeOverlay(pastWorkoutEl);   // tap the backdrop
});

pastWorkoutCreateBtn.addEventListener("click", async () => {
  const showError = (msg) => {
    pastWorkoutErrorEl.textContent = msg;
    pastWorkoutErrorEl.hidden = false;
  };
  const [y, mo, d] = pastWorkoutDateInput.value.split("-").map(Number);
  const [h, mi] = (pastWorkoutTimeInput.value || "18:00").split(":").map(Number);
  if (!y || !mo || !d) { showError("Pick a date."); return; }
  const start = new Date(y, mo - 1, d, h || 0, mi || 0);
  if (start > new Date()) { showError("That's in the future -- pick an earlier time."); return; }
  const duration = intInRange(pastWorkoutDurationInput.value, 1, 600) ?? 60;

  // Nothing is sent yet: the workout only exists once Save is tapped in the
  // editor, so Cancel / Back leave no trace.
  const routine = routines.find((r) => r.id === pastWorkoutRoutineSelect.value) || null;
  closeOverlay(pastWorkoutEl);
  openNewPastWorkout({
    id: null,
    status: "finished",
    routine_id: routine ? routine.id : null,
    started_at: start.toISOString(),
    finished_at: new Date(start.getTime() + duration * 60000).toISOString(),
    avg_hr: null,
    calories: null,
    content: { exercises: routine ? prefillFromRoutine(routine) : [] },
  });
});

// A routine's exercises as logged sets: the planned numbers and set types,
// every set checked off (mirrors the server's _fresh_exercises, done = true).
function prefillFromRoutine(routine) {
  return ((routine.content && routine.content.exercises) || []).map((e) => ({
    exercise_id: e.exercise_id ?? null,
    name: e.name,
    tracking_type: trackingOf(e),
    notes: "",
    rest_seconds: e.rest_seconds ?? null,
    sets: (e.sets || []).map((s) => ({
      weight: s.weight ?? null,
      reps: s.reps ?? null,
      seconds: s.seconds ?? null,
      distance: s.distance ?? null,
      set_type: s.set_type || "normal",
      done: true,
    })),
  }));
}

// Open History's editor on an unsaved past workout (historyDetailId = null).
function openNewPastWorkout(draft) {
  historyDetailId = null;
  historyDetailWorkout = draft;
  showHistoryDetailView();
  enterHistoryEdit();
}

// --- Measurements --------------------------------------------------------
// A line graph of one chosen body measurement, a horizontally-scrollable chip
// row to switch which one, and a history list. Entries are logged / edited in a
// modal that also takes an optional (client-downscaled) progress photo. Values
// are stored canonically (kg / cm / %) and converted to the user's units here.
const MEASUREMENTS_API = "/api/measurements";
const MEASUREMENT_TYPES = [
  { key: "bodyweight",  label: "Bodyweight",  dim: "mass" },
  { key: "body_fat",    label: "Body fat",    dim: "percent" },
  { key: "neck",        label: "Neck",        dim: "length" },
  { key: "shoulders",   label: "Shoulders",   dim: "length" },
  { key: "chest",       label: "Chest",       dim: "length" },
  { key: "left_bicep",  label: "Left bicep",  dim: "length" },
  { key: "right_bicep", label: "Right bicep", dim: "length" },
  { key: "waist",       label: "Waist",       dim: "length" },
  { key: "hips",        label: "Hips",        dim: "length" },
  { key: "left_thigh",  label: "Left thigh",  dim: "length" },
  { key: "right_thigh", label: "Right thigh", dim: "length" },
  { key: "left_calf",   label: "Left calf",   dim: "length" },
  { key: "right_calf",  label: "Right calf",  dim: "length" },
];
const MEASUREMENT_TYPE_BY_KEY = Object.fromEntries(
  MEASUREMENT_TYPES.map((t) => [t.key, t]),
);

const measurementUnits = () =>
  currentUser?.preferences?.measurement_units === "metric" ? "metric" : "imperial";

function unitLabel(dim) {
  const metric = measurementUnits() === "metric";
  if (dim === "mass") return metric ? "kg" : "lb";
  if (dim === "length") return metric ? "cm" : "in";
  return "%";
}
// canonical -> display
function toDisplay(dim, v) {
  if (v == null) return null;
  if (measurementUnits() === "metric" || dim === "percent") return v;
  return dim === "mass" ? v * 2.2046226 : v / 2.54;
}
// display -> canonical
function toCanonical(dim, v) {
  if (v == null || !Number.isFinite(v)) return null;
  if (measurementUnits() === "metric" || dim === "percent") return v;
  return dim === "mass" ? v / 2.2046226 : v * 2.54;
}
const fmtMeasureNum = (n) => String(Math.round(n * 10) / 10);
const todayYmd = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fmtYmd = (s) =>
  new Date(s + "T12:00:00").toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric",
  });

const MEASUREMENT_MAX_PHOTOS = 4;

let measurementEntries = [];
let measurementGraphType = "bodyweight";
let measurementPhotos = [];        // base64 data URLs, up to MEASUREMENT_MAX_PHOTOS
let measurementEditId = null;      // id when editing an entry, null when adding
let measurementEditMode = true;    // false = viewing an existing entry read-only

// The Progress screen's tab: "exercises" | "measurements" | "photos" | "compare"
// ("compare" is a sub-mode of photos and is never persisted).
let measurementsMode =
  (() => {
    try {
      const v = localStorage.getItem("measurementsMode");
      return v === "list" ? "measurements" : (v || "measurements");   // migrate old value
    } catch (e) { return "measurements"; }
  })();
if (measurementsMode === "compare") measurementsMode = "photos";
let photoFeed = [];                // [{id, measured_on, values, photos[]}] newest-first
let photoFeedLoaded = false;
const comparePick = { a: null, b: null };   // entry ids chosen in Compare
let exerciseHistory = [];          // [{id, name, tracking_type, last_performed, session_count}]
let exerciseHistoryLoaded = false;

menuMeasurementsBtn.addEventListener("click", () => { closeSideMenu(); openMeasurements(); });
measurementsBackBtn.addEventListener("click", () => showView(home));
measurementsAddBtn.addEventListener("click", () => openMeasurementEditor(null));

measurementsTabExercisesBtn.addEventListener("click", () => setMeasurementsMode("exercises"));
measurementsTabListBtn.addEventListener("click", () => setMeasurementsMode("measurements"));
measurementsTabPhotosBtn.addEventListener("click", () => setMeasurementsMode("photos"));
measurementsCompareBtn.addEventListener("click", () => {
  setMeasurementsMode(measurementsMode === "compare" ? "photos" : "compare");
});

async function setMeasurementsMode(mode) {
  // Tapping into the photo timeline / compare view prompts for the PIN straight
  // away (a deliberate action); a dismissed prompt falls back to the list.
  if ((mode === "photos" || mode === "compare") && !(await ensurePhotoUnlock())) {
    mode = "measurements";
  }
  measurementsMode = mode;
  if (mode !== "compare") {
    try { localStorage.setItem("measurementsMode", mode); } catch (e) { /* private mode */ }
  }
  applyMeasurementsMode();
  renderMeasurements();
}

// Show/hide the mode's containers and sync the tab / Compare button chrome.
function applyMeasurementsMode() {
  const isExercises = measurementsMode === "exercises";
  const isList = measurementsMode === "measurements";
  const isPhotos = measurementsMode === "photos";
  const isCompare = measurementsMode === "compare";

  progressExercisesEl.hidden = !isExercises;
  measurementsListPanelEl.hidden = !isList;
  for (const el of [measurementsChartEl, measurementsFilterEl, measurementsStatusEl, measurementsListEl]) {
    el.hidden = !isList;
  }
  measurementsPhotosEl.hidden = !isPhotos;
  measurementsCompareEl.hidden = !isCompare;
  measurementsTabsEl.hidden = isCompare;

  measurementsTabExercisesBtn.classList.toggle("is-active", isExercises);
  measurementsTabListBtn.classList.toggle("is-active", isList);
  measurementsTabPhotosBtn.classList.toggle("is-active", isPhotos);

  measurementsCompareBtn.hidden = !(isPhotos || isCompare);
  measurementsCompareBtn.textContent = isCompare ? "Done" : "Compare";
  measurementsAddBtn.hidden = !isList;   // "Add" only logs measurement entries
}

async function openMeasurements() {
  showView(measurementsView);
  applyMeasurementsMode();
  await loadMeasurements();
}

function measurementCount(typeKey) {
  return measurementEntries.filter((e) => e.values && e.values[typeKey] != null).length;
}

async function loadMeasurements() {
  measurementsStatusEl.textContent = "Loading…";
  measurementsChartEl.replaceChildren();
  measurementsFilterEl.replaceChildren();
  measurementsListEl.replaceChildren();
  photoFeedLoaded = false;         // a save/delete may have changed photos; refetch on demand
  exerciseHistoryLoaded = false;   // pick up workouts finished since last visit
  try {
    const res = await authFetch(MEASUREMENTS_API);
    if (!res.ok) {
      measurementsStatusEl.textContent = "Could not load your measurements.";
      return;
    }
    measurementEntries = await res.json();   // newest-first
    if (measurementCount(measurementGraphType) === 0) {
      const withData = MEASUREMENT_TYPES.find((t) => measurementCount(t.key) > 0);
      if (withData) measurementGraphType = withData.key;
    }
    renderMeasurements();
  } catch (err) {
    measurementsStatusEl.textContent = err.message || "Could not reach the server.";
  }
}

function measurementSeries(typeKey) {
  const t = MEASUREMENT_TYPE_BY_KEY[typeKey];
  return measurementEntries
    .filter((e) => e.values && e.values[typeKey] != null)
    .map((e) => ({
      date: e.measured_on + "T12:00:00",
      value: toDisplay(t.dim, e.values[typeKey]),
    }))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

function measurementPlaceholder(text) {
  const p = document.createElement("p");
  p.className = "measurement-empty";
  p.textContent = text;
  return p;
}

function renderMeasurements() {
  if (measurementsMode === "exercises") return renderExerciseProgress();
  const photoMode = measurementsMode === "photos" || measurementsMode === "compare";
  if (photoMode && pinRequired() && !photoUnlocked) {
    return renderPhotoLockedState(
      measurementsMode === "compare" ? measurementsCompareEl : measurementsPhotosEl,
    );
  }
  if (measurementsMode === "photos") return renderPhotoTimeline();
  if (measurementsMode === "compare") return renderCompare();
  renderMeasurementsList();
}

function renderMeasurementsList() {
  if (measurementEntries.length === 0) {
    measurementsStatusEl.textContent = "No measurements yet — tap Add to log your first.";
    return;
  }
  measurementsStatusEl.textContent = "";

  // Graph
  const type = MEASUREMENT_TYPE_BY_KEY[measurementGraphType];
  const series = measurementSeries(measurementGraphType);
  const chart = buildExerciseChart(series, "value", fmtMeasureNum);
  measurementsChartEl.replaceChildren(
    chart ||
      measurementPlaceholder(`Log at least 2 ${type.label.toLowerCase()} entries to see a graph.`),
  );

  // Filter chips
  measurementsFilterEl.replaceChildren();
  let activeChip = null;
  for (const t of MEASUREMENT_TYPES) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "measurement-chip";
    chip.textContent = t.label;
    if (t.key === measurementGraphType) {
      chip.classList.add("measurement-chip--active");
      activeChip = chip;
    }
    chip.addEventListener("click", () => {
      measurementGraphType = t.key;
      renderMeasurements();
    });
    measurementsFilterEl.append(chip);
  }
  if (activeChip) activeChip.scrollIntoView({ inline: "center", block: "nearest" });

  // History list
  measurementsListEl.replaceChildren(
    ...measurementEntries.map(buildMeasurementRow),
  );
}

// --- Exercises tab: progress for a lift you've logged ----------------
async function loadExerciseHistory() {
  const res = await authFetch(EXERCISES_API + "/history");
  if (!res.ok) throw new Error("Could not load your exercise history.");
  exerciseHistory = await res.json();   // newest activity first
  exerciseHistoryLoaded = true;
}

async function renderExerciseProgress() {
  if (!exerciseHistoryLoaded) {
    progressExerciseListEl.replaceChildren(measurementPlaceholder("Loading…"));
    try {
      await loadExerciseHistory();
    } catch (err) {
      progressExerciseListEl.replaceChildren(
        measurementPlaceholder(err.message || "Could not reach the server."),
      );
      return;
    }
    if (measurementsMode !== "exercises") return;
  }

  progressExerciseSearchEl.hidden = exerciseHistory.length === 0;
  const q = progressExerciseSearchEl.value.trim();
  const items = q
    ? exerciseHistory.filter((e) => nameMatchesQuery(e.name, q))
    : exerciseHistory;

  progressExerciseListEl.replaceChildren();
  if (exerciseHistory.length === 0) {
    progressExerciseListEl.append(
      measurementPlaceholder("Finish a workout to see exercise progress here."),
    );
    return;
  }
  if (items.length === 0) {
    progressExerciseListEl.append(measurementPlaceholder("No exercises match."));
    return;
  }
  for (const it of items) progressExerciseListEl.append(buildProgressExerciseRow(it));
}

function buildProgressExerciseRow(it) {
  const row = document.createElement("details");
  row.className = "exercise";

  const summary = document.createElement("summary");
  summary.className = "exercise-name";
  summary.textContent = it.name;
  row.append(summary);

  const meta = document.createElement("p");
  meta.className = "exercise-meta";
  meta.textContent =
    `Last ${fmtDate(it.last_performed)}  ·  ${it.session_count} session${it.session_count === 1 ? "" : "s"}`;
  row.append(meta);

  const body = document.createElement("div");
  body.className = "exercise-detail-body";
  row.append(body);

  let loaded = false;
  row.addEventListener("toggle", () => {
    if (row.open && !loaded) {
      loaded = true;
      // renderExerciseDetail needs id / name / tracking_type / is_custom / images.
      loadExerciseDetail(
        {
          id: it.id, name: it.name, tracking_type: it.tracking_type,
          is_custom: false, images: it.images || [],
        },
        body,
        { progressOnly: true },
      );
    }
  });

  return row;
}

let progressSearchDebounce = null;
progressExerciseSearchEl.addEventListener("input", () => {
  clearTimeout(progressSearchDebounce);
  progressSearchDebounce = setTimeout(renderExerciseProgress, 120);
});

// --- Progress-photo timeline -----------------------------------------
// photoFeed holds every dated entry that has photos (one fetch per Measurements
// open). To keep memory bounded on long timelines, a thumbnail only carries an
// <img src> while its card is near the viewport -- a shared IntersectionObserver
// swaps it in and out; the data URL is parked on the element until then.
const photoThumbSrc = new WeakMap();
const photoThumbObserver =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            const img = e.target;
            if (e.isIntersecting) {
              const src = photoThumbSrc.get(img);
              if (src && img.getAttribute("src") !== src) {
                img.src = src;
                img.classList.remove("photo-timeline-thumb--loading");
              }
            } else if (img.getAttribute("src")) {
              img.removeAttribute("src");
              img.classList.add("photo-timeline-thumb--loading");
            }
          }
        },
        { rootMargin: "1000px 0px" },
      )
    : null;

async function loadPhotoFeed() {
  if (pinRequired() && !photoUnlocked) throw new Error("Progress photos are locked.");
  const res = await authFetch(MEASUREMENTS_API + "/photos");
  if (!res.ok) throw new Error("Could not load your progress photos.");
  photoFeed = await res.json();   // newest-first: [{id, measured_on, values, photos[]}]
  photoFeedLoaded = true;
}

// [{label, text}] for every present measurement, in MEASUREMENT_TYPES order.
function measurementValueRows(values) {
  const rows = [];
  for (const t of MEASUREMENT_TYPES) {
    const v = values && values[t.key];
    if (v == null) continue;
    rows.push({ label: t.label, text: `${fmtMeasureNum(toDisplay(t.dim, v))} ${unitLabel(t.dim)}` });
  }
  return rows;
}

function fillMeta(el, values) {
  const rows = measurementValueRows(values);
  if (rows.length === 0) {
    el.textContent = "No measurements logged";
    el.classList.add("photo-timeline-meta--empty");
    return;
  }
  for (const r of rows) {
    const k = document.createElement("span");
    k.className = "photo-timeline-meta-k";
    k.textContent = r.label;
    const v = document.createElement("span");
    v.className = "photo-timeline-meta-v";
    v.textContent = r.text;
    el.append(k, v);
  }
}

async function renderPhotoTimeline() {
  if (photoThumbObserver) photoThumbObserver.disconnect();
  measurementsPhotosEl.replaceChildren();

  if (!photoFeedLoaded) {
    measurementsPhotosEl.append(measurementPlaceholder("Loading…"));
    try {
      await loadPhotoFeed();
    } catch (err) {
      measurementsPhotosEl.replaceChildren(
        measurementPlaceholder(err.message || "Could not reach the server."),
      );
      return;
    }
    if (measurementsMode !== "photos") return;   // switched away mid-load
    measurementsPhotosEl.replaceChildren();
  }

  if (photoFeed.length === 0) {
    measurementsPhotosEl.append(
      measurementPlaceholder("No progress photos yet — add one when you log a measurement."),
    );
    return;
  }
  for (const item of photoFeed) measurementsPhotosEl.append(buildPhotoTimelineCard(item));
}

function buildPhotoTimelineCard(item) {
  const card = document.createElement("div");
  card.className = "photo-timeline-card";

  const date = document.createElement("div");
  date.className = "photo-timeline-date";
  date.textContent = fmtYmd(item.measured_on);
  card.append(date);

  const bodyEl = document.createElement("div");
  bodyEl.className = "photo-timeline-body";

  const strip = document.createElement("div");
  strip.className = "photo-timeline-strip";
  item.photos.forEach((src, i) => {
    const img = document.createElement("img");
    img.className = "photo-timeline-thumb photo-timeline-thumb--loading";
    img.alt = `Progress photo ${i + 1} from ${fmtYmd(item.measured_on)}`;
    img.addEventListener("click", () => openPhotoViewer(item.photos, i));
    photoThumbSrc.set(img, src);
    if (photoThumbObserver) photoThumbObserver.observe(img);
    else { img.src = src; img.classList.remove("photo-timeline-thumb--loading"); }
    strip.append(img);
  });
  bodyEl.append(strip);

  const meta = document.createElement("div");
  meta.className = "photo-timeline-meta";
  fillMeta(meta, item.values);
  bodyEl.append(meta);

  card.append(bodyEl);
  return card;
}

// --- Compare two dates ---------------------------------------------
async function renderCompare() {
  measurementsCompareEl.replaceChildren();

  if (!photoFeedLoaded) {
    measurementsCompareEl.append(measurementPlaceholder("Loading…"));
    try {
      await loadPhotoFeed();
    } catch (err) {
      measurementsCompareEl.replaceChildren(measurementPlaceholder(err.message || "Could not reach the server."));
      return;
    }
    if (measurementsMode !== "compare") return;
    measurementsCompareEl.replaceChildren();
  }

  if (photoFeed.length < 2) {
    measurementsCompareEl.append(
      measurementPlaceholder("Log progress photos on at least two dates to compare."),
    );
    return;
  }

  const ids = photoFeed.map((e) => e.id);
  if (!ids.includes(comparePick.a)) comparePick.a = photoFeed[photoFeed.length - 1].id;  // oldest
  if (!ids.includes(comparePick.b)) comparePick.b = photoFeed[0].id;                     // newest

  const picks = document.createElement("div");
  picks.className = "photo-compare-picks";
  picks.append(buildCompareSelect("a"), buildCompareSelect("b"));
  measurementsCompareEl.append(picks);

  const a = photoFeed.find((e) => e.id === comparePick.a);
  const b = photoFeed.find((e) => e.id === comparePick.b);

  const cols = document.createElement("div");
  cols.className = "photo-compare-cols";
  cols.append(buildCompareColumn(a), buildCompareColumn(b));
  measurementsCompareEl.append(cols);

  measurementsCompareEl.append(buildCompareDeltas(a, b));
}

function buildCompareSelect(slot) {
  const sel = document.createElement("select");
  sel.className = "photo-compare-select";
  for (const e of photoFeed) {
    const opt = document.createElement("option");
    opt.value = e.id;
    opt.textContent = fmtYmd(e.measured_on);
    if (e.id === comparePick[slot]) opt.selected = true;
    sel.append(opt);
  }
  sel.addEventListener("change", () => { comparePick[slot] = sel.value; renderCompare(); });
  return sel;
}

function buildCompareColumn(entry) {
  const col = document.createElement("div");
  col.className = "photo-compare-col";

  const d = document.createElement("div");
  d.className = "photo-compare-col-date";
  d.textContent = fmtYmd(entry.measured_on);
  col.append(d);

  const img = document.createElement("img");
  img.className = "photo-compare-photo";
  img.alt = `Progress photo from ${fmtYmd(entry.measured_on)}`;
  img.src = entry.photos[0];
  img.addEventListener("click", () => openPhotoViewer(entry.photos, 0));
  col.append(img);

  const meta = document.createElement("div");
  meta.className = "photo-timeline-meta";
  fillMeta(meta, entry.values);
  col.append(meta);
  return col;
}

function buildCompareDeltas(a, b) {
  const wrap = document.createElement("div");
  wrap.className = "photo-compare-deltas";

  const head = document.createElement("div");
  head.className = "photo-compare-deltas-head";
  head.textContent = `Change · ${fmtYmd(a.measured_on)} → ${fmtYmd(b.measured_on)}`;
  wrap.append(head);

  let any = false;
  for (const t of MEASUREMENT_TYPES) {
    const va = a.values && a.values[t.key];
    const vb = b.values && b.values[t.key];
    if (va == null || vb == null) continue;
    any = true;
    const diff = Math.round((toDisplay(t.dim, vb) - toDisplay(t.dim, va)) * 10) / 10;
    const k = document.createElement("span");
    k.className = "photo-timeline-meta-k";
    k.textContent = t.label;
    const v = document.createElement("span");
    v.className = "photo-compare-delta";
    if (diff > 0) v.classList.add("photo-compare-delta--up");
    else if (diff < 0) v.classList.add("photo-compare-delta--down");
    const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
    v.textContent = `${sign}${fmtMeasureNum(Math.abs(diff))} ${unitLabel(t.dim)}`;
    wrap.append(k, v);
  }
  if (!any) {
    const p = document.createElement("div");
    p.className = "photo-timeline-meta--empty";
    p.textContent = "No measurement logged on both dates.";
    wrap.append(p);
  }
  return wrap;
}

function buildMeasurementRow(entry) {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "measurement-row";

  const date = document.createElement("span");
  date.className = "measurement-row-date";
  date.textContent = fmtYmd(entry.measured_on);
  row.append(date);

  const parts = [];
  for (const t of MEASUREMENT_TYPES) {
    const v = entry.values && entry.values[t.key];
    if (v == null) continue;
    parts.push(`${t.label} ${fmtMeasureNum(toDisplay(t.dim, v))} ${unitLabel(t.dim)}`);
  }
  const meta = document.createElement("span");
  meta.className = "measurement-row-meta";
  if (parts.length === 0) {
    meta.textContent = "No values";
  } else {
    meta.textContent = parts.slice(0, 3).join("  ·  ") +
      (parts.length > 3 ? `  ·  +${parts.length - 3} more` : "");
  }
  row.append(meta);

  if (entry.photo_count > 0) {
    const cam = document.createElement("span");
    cam.className = "measurement-row-cam";
    cam.textContent = `📷 ${entry.photo_count}`;
    row.append(cam);
  }

  row.addEventListener("click", () => openMeasurementEditor(entry.id));
  return row;
}

// --- Add / edit screen ---
function buildMeasurementFieldRows(values) {
  measurementFieldsEl.replaceChildren();
  for (const t of MEASUREMENT_TYPES) {
    const rowEl = document.createElement("div");
    rowEl.className = "measurement-field-row";

    const label = document.createElement("label");
    label.textContent = `${t.label} (${unitLabel(t.dim)})`;
    label.htmlFor = `mfield-${t.key}`;

    const input = document.createElement("input");
    input.id = `mfield-${t.key}`;
    input.type = "number";
    input.inputMode = "decimal";
    input.step = "0.1";
    input.className = "measurement-input";
    input.dataset.key = t.key;
    input.dataset.dim = t.dim;
    input.disabled = !measurementEditMode;
    const v = values && values[t.key];
    input.value = v != null ? fmtMeasureNum(toDisplay(t.dim, v)) : "";

    rowEl.append(label, input);
    measurementFieldsEl.append(rowEl);
  }
}

// Render the photo thumbnails; show remove buttons + the file picker only while editing.
function renderMeasurementPhotos() {
  measurementPhotosEl.replaceChildren();
  // Belt-and-suspenders: openMeasurementEditor already forces an unlock before
  // showing an entry that has photos, but never paint thumbnails while locked.
  if (pinRequired() && !photoUnlocked) {
    measurementPhotoInput.hidden = true;
    return;
  }
  measurementPhotos.forEach((src, i) => {
    const thumb = document.createElement("button");
    thumb.type = "button";
    thumb.className = "measurement-photo-thumb";

    const img = document.createElement("img");
    img.src = src;
    img.alt = `Progress photo ${i + 1}`;
    thumb.append(img);
    thumb.addEventListener("click", () => openPhotoViewer(measurementPhotos, i));

    if (measurementEditMode) {
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "measurement-photo-remove";
      rm.textContent = "✕";
      rm.setAttribute("aria-label", "Remove photo");
      rm.addEventListener("click", (e) => {
        e.stopPropagation();
        measurementPhotos.splice(i, 1);
        renderMeasurementPhotos();
      });
      thumb.append(rm);
    }
    measurementPhotosEl.append(thumb);
  });
  measurementPhotoInput.hidden =
    !measurementEditMode || measurementPhotos.length >= MEASUREMENT_MAX_PHOTOS;
}

// Flip the whole screen between read-only and editable.
function applyMeasurementEditMode(on) {
  measurementEditMode = on;
  measurementDateInput.disabled = !on;
  for (const i of measurementFieldsEl.querySelectorAll(".measurement-input")) {
    i.disabled = !on;
  }
  measurementSaveBtn.hidden = !on;
  measurementDeleteBtn.hidden = !on || !measurementEditId;
  measurementEditBtn.hidden = on || !measurementEditId;
  measurementEditorTitleEl.textContent = !measurementEditId
    ? "Add measurements"
    : on ? "Edit measurements" : "Measurements";
  renderMeasurementPhotos();
}

async function openMeasurementEditor(id) {
  measurementEditId = id || null;
  measurementPhotos = [];
  measurementPhotoInput.value = "";
  measurementMsgEl.textContent = "";
  measurementMsgEl.dataset.kind = "error";

  if (measurementEditId) {
    // Open an existing entry read-only; the Edit button unlocks it.
    measurementEditMode = false;
    buildMeasurementFieldRows(null);
    applyMeasurementEditMode(false);
    showView(measurementEditorView);
    try {
      const res = await authFetch(MEASUREMENTS_API + "/" + measurementEditId);
      if (!res.ok) {
        measurementMsgEl.textContent = "Could not load that entry.";
        return;
      }
      const entry = await res.json();
      const entryPhotos = Array.isArray(entry.photos) ? entry.photos.slice() : [];
      // An entry with photos needs an unlock before we show it -- backing out
      // here avoids a later save silently wiping `photos`.
      if (entryPhotos.length && pinRequired() && !photoUnlocked
          && !(await ensurePhotoUnlock())) {
        showView(measurementsView);
        showToast("Unlock progress photos to view this entry.");
        return;
      }
      measurementDateInput.value = entry.measured_on;
      buildMeasurementFieldRows(entry.values || {});
      measurementPhotos = entryPhotos;
      applyMeasurementEditMode(false);
    } catch (err) {
      measurementMsgEl.textContent = err.message || "Could not reach the server.";
    }
  } else {
    // A brand-new entry is editable straight away.
    measurementEditMode = true;
    measurementDateInput.value = todayYmd();
    buildMeasurementFieldRows(null);
    applyMeasurementEditMode(true);
    showView(measurementEditorView);
  }
}

function closeMeasurementEditor() {
  showView(measurementsView);
}

// --- Full-size photo viewer ---
// Pages through a set of photos: edge tap-zones / arrow keys / swipe move;
// centre tap, backdrop, or Esc close.
let viewerPhotos = [];
let viewerIndex = 0;

function openPhotoViewer(photos, startIndex = 0, { bypassLock = false } = {}) {
  // The measurement photo strips and compare columns funnel through here, so one
  // gate covers them all. Exercise demo media passes bypassLock (never private).
  if (!bypassLock && pinRequired() && !photoUnlocked) {
    ensurePhotoUnlock().then((ok) => { if (ok) openPhotoViewer(photos, startIndex); });
    return;
  }
  viewerPhotos = Array.isArray(photos) ? photos.slice() : [photos];
  viewerIndex = Math.max(0, Math.min(viewerPhotos.length - 1, startIndex | 0));
  showViewerPhoto();
  openOverlay(measurementPhotoViewerEl);
}
function showViewerPhoto() {
  measurementPhotoViewerImg.src = viewerPhotos[viewerIndex] || "";
  const many = viewerPhotos.length > 1;
  measurementPhotoViewerPrev.hidden = !many;
  measurementPhotoViewerNext.hidden = !many;
  measurementPhotoViewerCount.hidden = !many;
  if (many) {
    measurementPhotoViewerCount.textContent = `${viewerIndex + 1} / ${viewerPhotos.length}`;
  }
}
function stepViewer(delta) {
  if (viewerPhotos.length < 2) return;
  viewerIndex = (viewerIndex + delta + viewerPhotos.length) % viewerPhotos.length;
  showViewerPhoto();
}
function closePhotoViewer() {
  closeOverlay(measurementPhotoViewerEl);   // src is replaced on the next open
}
measurementPhotoViewerPrev.addEventListener("click", (e) => { e.stopPropagation(); stepViewer(-1); });
measurementPhotoViewerNext.addEventListener("click", (e) => { e.stopPropagation(); stepViewer(1); });
measurementPhotoViewerClose.addEventListener("click", (e) => { e.stopPropagation(); closePhotoViewer(); });
measurementPhotoViewerImg.addEventListener("click", (e) => { e.stopPropagation(); closePhotoViewer(); });
measurementPhotoViewerEl.addEventListener("click", closePhotoViewer);   // backdrop
document.addEventListener("keydown", (e) => {
  if (measurementPhotoViewerEl.hidden) return;
  if (e.key === "Escape") closePhotoViewer();
  else if (e.key === "ArrowLeft") stepViewer(-1);
  else if (e.key === "ArrowRight") stepViewer(1);
});
let viewerTouchX = null;
measurementPhotoViewerEl.addEventListener("touchstart", (e) => {
  viewerTouchX = e.changedTouches[0].clientX;
}, { passive: true });
measurementPhotoViewerEl.addEventListener("touchend", (e) => {
  if (viewerTouchX == null) return;
  const dx = e.changedTouches[0].clientX - viewerTouchX;
  viewerTouchX = null;
  if (Math.abs(dx) > 40) stepViewer(dx < 0 ? 1 : -1);
});

// Shrink an image to fit within maxDim and re-encode as JPEG, returning a data URL.
function downscaleImage(file, maxDim, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;
      const scale = Math.min(1, maxDim / Math.max(w, h));
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that image."));
    };
    img.src = url;
  });
}

measurementPhotoInput.addEventListener("change", async () => {
  const files = [...(measurementPhotoInput.files || [])];
  measurementPhotoInput.value = "";
  if (files.length === 0) return;

  const room = MEASUREMENT_MAX_PHOTOS - measurementPhotos.length;
  if (room <= 0) {
    measurementMsgEl.textContent = `Up to ${MEASUREMENT_MAX_PHOTOS} photos per entry.`;
    return;
  }
  measurementMsgEl.textContent = "";
  for (const file of files.slice(0, room)) {
    try {
      measurementPhotos.push(await downscaleImage(file, 1024, 0.7));
    } catch (err) {
      measurementMsgEl.textContent = err.message || "Could not read that image.";
    }
  }
  if (files.length > room) {
    measurementMsgEl.textContent = `Only ${MEASUREMENT_MAX_PHOTOS} photos per entry — extras were skipped.`;
  }
  renderMeasurementPhotos();
});

measurementEditBtn.addEventListener("click", () => applyMeasurementEditMode(true));

measurementForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  measurementMsgEl.textContent = "";
  measurementMsgEl.dataset.kind = "error";

  if (!measurementDateInput.value) {
    measurementMsgEl.textContent = "Pick a date.";
    return;
  }

  const values = {};
  for (const input of measurementFieldsEl.querySelectorAll(".measurement-input")) {
    const raw = input.value.trim();
    if (raw === "") continue;
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) continue;
    values[input.dataset.key] = toCanonical(input.dataset.dim, n);
  }

  if (Object.keys(values).length === 0 && measurementPhotos.length === 0) {
    measurementMsgEl.textContent = "Enter at least one measurement or a photo.";
    return;
  }

  const payload = {
    measured_on: measurementDateInput.value,
    values,
    photos: measurementPhotos,
  };

  measurementSaveBtn.disabled = true;
  try {
    const res = await authFetch(
      MEASUREMENTS_API + (measurementEditId ? "/" + measurementEditId : ""),
      {
        method: measurementEditId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      measurementMsgEl.textContent = detailToText(data.detail) || "Could not save.";
      return;
    }
    closeMeasurementEditor();
    await loadMeasurements();
  } catch (err) {
    measurementMsgEl.textContent = err.message || "Could not reach the server.";
  } finally {
    measurementSaveBtn.disabled = false;
  }
});

measurementDeleteBtn.addEventListener("click", async () => {
  if (!measurementEditId) return;
  if (!(await appConfirm({
    title: "Delete entry?",
    confirmLabel: "Delete",
    danger: true,
  }))) return;
  const deletedId = measurementEditId;
  measurementDeleteBtn.disabled = true;
  try {
    const res = await authFetch(MEASUREMENTS_API + "/" + deletedId, { method: "DELETE" });
    if (res.status !== 204 && res.status !== 404) return;
    closeMeasurementEditor();
    await loadMeasurements();
    showToast("Measurement deleted");
  } catch (err) {
    /* stay put */
  } finally {
    measurementDeleteBtn.disabled = false;
  }
});

measurementEditorBackBtn.addEventListener("click", closeMeasurementEditor);

// Read-only render of a workout's content -- used by History detail.
function renderWorkoutReadonly(container, content) {
  container.replaceChildren();
  const exercises = (content && content.exercises) || [];

  for (const entry of exercises) {
    const block = document.createElement("div");
    block.className = "workout-exercise";

    const name = document.createElement("div");
    name.className = "workout-exercise-name";
    name.textContent = entry.name;
    block.append(name);

    if (entry.notes) {
      const notes = document.createElement("p");
      notes.className = "exercise-meta";
      notes.textContent = entry.notes;
      block.append(notes);
    }

    const mode = trackingOf(entry);
    const t = TRACKING[mode];
    const grid = document.createElement("div");
    grid.className = "sets-grid sets-grid--readonly";
    grid.style.gridTemplateColumns = setsGridCols(mode, {
      withPrev: false,
      withDone: false,
      withTail: true,                   // the ✓/🏆 mark
    });
    for (const label of ["SET", ...t.heads, ""]) {
      const cell = document.createElement("div");
      cell.className = "sets-grid-head";
      cell.textContent = label;
      grid.append(cell);
    }

    (entry.sets || []).forEach((set, i) => {
      const num = document.createElement("div");
      num.className = "set-num";
      num.textContent = String(i + 1);
      const badge = setTypeBadge(set);
      if (badge) num.append(badge);

      const cells = t.fields.map((f) => {
        const c = document.createElement("div");
        c.className = "set-readonly";
        c.textContent = fieldMeta(mode, f).show(set[f]) || "–";
        return c;
      });

      const mark = document.createElement("div");
      mark.className = "set-readonly";
      const bits = [];
      if (set.done) bits.push("✓");
      if (anyPr(set)) bits.push("🏆");
      mark.textContent = bits.join(" ");

      grid.append(num, ...cells, mark);
    });

    block.append(grid);
    container.append(block);
  }
}

// --- Side menu ---------------------------------------------------------------
function openSideMenu() {
  openOverlay(sideMenu);
  menuBtn.setAttribute("aria-expanded", "true");
}
function closeSideMenu() {
  closeOverlay(sideMenu);
  menuBtn.setAttribute("aria-expanded", "false");
}
menuBtn.addEventListener("click", openSideMenu);

// Tapping the "Workout Log" wordmark reloads the app -- a quick way to recover
// from a stuck view or pull the latest assets.
for (const el of document.querySelectorAll(".brand-mark, .brand-name")) {
  el.addEventListener("click", () => location.reload());
}
menuCloseBtn.addEventListener("click", closeSideMenu);   // "Back" at the top of the panel
sideMenu.addEventListener("click", (e) => {          // tap the dimmed area to close
  if (e.target === sideMenu) closeSideMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !sideMenu.hidden) closeSideMenu();
});
menuSettingsBtn.addEventListener("click", () => { closeSideMenu(); openSettings(); });
menuTrashBtn.addEventListener("click", () => { closeSideMenu(); openTrash(); });
trashBackBtn.addEventListener("click", () => showView(home));

// --- Settings ------------------------------------------------------------
// The main view is just a menu; each row opens its own page. Preference pages
// auto-save on change; Profile (free text) keeps an explicit Save button.
settingsBackBtn.addEventListener("click", () => showView(home));
settingsSubBackBtns.forEach((b) =>
  b.addEventListener("click", () => showView(settingsView)),
);

const SETTINGS_PAGES = {
  profile: openSettingsProfile,
  account: openSettingsAccount,
  notifications: openSettingsNotifications,
  workouts: openSettingsWorkouts,
  appearance: openSettingsAppearance,
  data: openSettingsData,
};
settingsNavRows.forEach((row) => {
  row.addEventListener("click", () => SETTINGS_PAGES[row.dataset.settingsNav]?.());
});

settingsChangePwBtn.addEventListener("click", openChangePassword);
settingsDeleteAcctBtn.addEventListener("click", openDeleteAccount);
settingsPhotoPinBtn.addEventListener("click", openPhotoPinView);
passwordBackBtn.addEventListener("click", () => showView(settingsAccountView));
photoPinBackBtn.addEventListener("click", () => showView(settingsView));
deleteBackBtn.addEventListener("click", () => showView(settingsAccountView));

function openSettings() {
  showView(settingsView);
}

// PATCH a partial preferences object (the backend shallow-merges), refreshing
// currentUser. `extra` carries non-preference fields (display_name / email).
async function savePreferences(prefPatch, extra = {}) {
  const res = await authFetch(API + "/me", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...extra, preferences: prefPatch }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(detailToText(data.detail) || "Could not save.");
  currentUser = data;
  return data;
}

// Briefly flash "Saved." on a message line.
function flashSaved(el) {
  setMsg(el, "Saved.", "ok");
  clearTimeout(el._savedTimer);
  el._savedTimer = setTimeout(() => { el.textContent = ""; }, 1800);
}

function openSettingsProfile() {
  showView(settingsProfileView);
  setNameInput.value = currentUser?.display_name || "";
  setEmailInput.value = currentUser?.email || "";
  settingsProfileMsg.textContent = "";
}

function openSettingsAccount() {
  showView(settingsAccountView);
}

function openSettingsNotifications() {
  showView(settingsNotificationsView);
  // Turning OFF never needs a service worker; turning ON is validated in the
  // change handler (enablePushSubscription throws a clear message and reverts
  // the box on an unsupported / http origin).
  setNotifyInput.checked = pushEnabledPref();
  settingsNotifyMsg.textContent = "";
}

function openSettingsWorkouts() {
  showView(settingsWorkoutsView);
  setRestInput.value = currentUser?.preferences?.default_rest_seconds ?? 90;
  settingsWorkoutsMsg.textContent = "";
}

function openSettingsAppearance() {
  showView(settingsAppearanceView);
  if (setThemeSelect) setThemeSelect.value = currentUser?.preferences?.theme || "system";
  setUnitsSelect.value =
    currentUser?.preferences?.measurement_units === "metric" ? "metric" : "imperial";
  settingsAppearanceMsg.textContent = "";
}

function openSettingsData() {
  showView(settingsDataView);
  settingsDataMsg.textContent = "";
}

// --- Auto-save handlers for the preference pages ---

// Default rest timer: save on blur / Enter, clamped to 0..600.
async function saveRestPref() {
  const rest = Math.max(0, Math.min(600, parseInt(setRestInput.value, 10) || 0));
  setRestInput.value = rest;
  if (rest === (currentUser?.preferences?.default_rest_seconds ?? 90)) return;
  setMsg(settingsWorkoutsMsg, "Saving…", "ok");
  try {
    await savePreferences({ default_rest_seconds: rest });
    flashSaved(settingsWorkoutsMsg);
  } catch (err) {
    setMsg(settingsWorkoutsMsg, err.message);
  }
}
setRestInput.addEventListener("change", saveRestPref);

if (setThemeSelect) {
  setThemeSelect.addEventListener("change", async () => {
    applyTheme(setThemeSelect.value);          // live preview first
    try {
      await savePreferences({ theme: setThemeSelect.value });
      flashSaved(settingsAppearanceMsg);
    } catch (err) {
      setMsg(settingsAppearanceMsg, err.message);
    }
  });
}

setUnitsSelect.addEventListener("change", async () => {
  const units = setUnitsSelect.value === "metric" ? "metric" : "imperial";
  try {
    await savePreferences({ measurement_units: units });
    flashSaved(settingsAppearanceMsg);
  } catch (err) {
    setMsg(settingsAppearanceMsg, err.message);
    setUnitsSelect.value =
      currentUser?.preferences?.measurement_units === "metric" ? "metric" : "imperial";
  }
});

setNotifyInput.addEventListener("change", async () => {
  const want = setNotifyInput.checked;
  setMsg(settingsNotifyMsg, "Saving…", "ok");
  try {
    if (want && !pushEnabledPref()) {
      await enablePushSubscription();
    } else if (!want && pushEnabledPref()) {
      await disablePushSubscription();
    }
  } catch (err) {
    setNotifyInput.checked = false;
    setMsg(settingsNotifyMsg, err.message || "Could not enable notifications.");
    return;
  }
  try {
    await savePreferences({ rest_push_enabled: want });
    setNotifyInput.checked = pushEnabledPref();
    flashSaved(settingsNotifyMsg);
  } catch (err) {
    setMsg(settingsNotifyMsg, err.message);
  }
});

function openChangePassword() {
  showView(passwordView);
  setCurPwInput.value = "";
  setNewPwInput.value = "";
  settingsPasswordMsg.textContent = "";
}

function openDeleteAccount() {
  showView(deleteView);
  setDeleteEmailInput.value = "";
  settingsDeleteBtn.disabled = true;
  settingsDeleteMsg.textContent = "";
}

function openPhotoPinView() {
  const hasPin = !!currentUser?.photo_pin_set;
  showView(photoPinView);
  photoPinForm.reset();
  photoPinMsg.textContent = "";
  photoPinCurrentField.hidden = !hasPin;
  photoPinTitleEl.textContent = hasPin ? "Change photo PIN" : "Progress photo lock";
  photoPinSaveBtn.textContent = hasPin ? "Change PIN" : "Set PIN";
  photoPinRemoveBtn.hidden = !hasPin;
}

photoPinForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMsg(photoPinMsg, "");
  const hasPin = !!currentUser?.photo_pin_set;
  const next = photoPinNewInput.value.trim();
  const confirm = photoPinConfirmInput.value.trim();

  if (!/^\d{4,8}$/.test(next)) {
    setMsg(photoPinMsg, "PIN must be 4–8 digits.");
    return;
  }
  if (next !== confirm) {
    setMsg(photoPinMsg, "The two PINs don't match.");
    return;
  }

  const payload = { new_pin: next };
  if (hasPin) payload.current_pin = photoPinCurrentInput.value.trim();

  photoPinSaveBtn.disabled = true;
  try {
    const res = await authFetch(API + "/photo-pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(photoPinMsg, detailToText(data.detail) || "Could not save the PIN.");
      return;
    }
    currentUser = data;
    photoUnlocked = true;          // the user just proved they know it
    armPhotoLockTimer();
    showView(settingsView);
    showToast(hasPin ? "PIN changed" : "Photo lock on");
  } catch (err) {
    setMsg(photoPinMsg, err.message || "Could not reach the server.");
  } finally {
    photoPinSaveBtn.disabled = false;
  }
});

photoPinRemoveBtn.addEventListener("click", async () => {
  const currentPin = photoPinCurrentInput.value.trim();
  let body;
  if (/^\d{4,8}$/.test(currentPin)) {
    body = { pin: currentPin };
  } else {
    const pw = await appConfirm({
      title: "Remove photo lock?",
      body: "Enter your account password to confirm.",
      confirmLabel: "Remove lock",
      prompt: { placeholder: "Account password" },
    });
    if (!pw) return;
    body = { password: pw };
  }
  photoPinRemoveBtn.disabled = true;
  try {
    const res = await authFetch(API + "/photo-pin", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 204) {
      if (currentUser) currentUser.photo_pin_set = false;
      photoUnlocked = false;
      showView(settingsView);
      showToast("Photo lock removed");
    } else {
      const data = await res.json().catch(() => ({}));
      setMsg(photoPinMsg, detailToText(data.detail) || "Enter your current PIN or account password.");
    }
  } catch (err) {
    setMsg(photoPinMsg, err.message || "Could not reach the server.");
  } finally {
    photoPinRemoveBtn.disabled = false;
  }
});

function setMsg(el, text, kind = "error") {
  el.textContent = text;
  el.dataset.kind = kind;
}

settingsProfileForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const saveBtn = document.getElementById("settings-profile-save");
  saveBtn.disabled = true;
  setMsg(settingsProfileMsg, "");

  const payload = {
    display_name: setNameInput.value.trim(),
    email: setEmailInput.value.trim(),
  };
  try {
    const res = await authFetch(API + "/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(settingsProfileMsg, detailToText(data.detail) || "Could not save.");
      return;
    }
    currentUser = data;
    whoEl.textContent = currentUser.display_name;
    setMsg(settingsProfileMsg, "Saved.", "ok");
  } catch (err) {
    setMsg(settingsProfileMsg, err.message || "Could not reach the server.");
  } finally {
    saveBtn.disabled = false;
  }
});

settingsPasswordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const saveBtn = document.getElementById("settings-password-save");
  saveBtn.disabled = true;
  setMsg(settingsPasswordMsg, "");

  if (setNewPwInput.value.length < 8) {
    setMsg(settingsPasswordMsg, "New password must be at least 8 characters.");
    saveBtn.disabled = false;
    return;
  }
  try {
    const res = await authFetch(API + "/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        current_password: setCurPwInput.value,
        new_password: setNewPwInput.value,
      }),
    });
    if (res.status === 204) {
      setCurPwInput.value = "";
      setNewPwInput.value = "";
      showView(settingsAccountView);
      showToast("Password changed");
      return;
    }
    const data = await res.json().catch(() => ({}));
    setMsg(settingsPasswordMsg, detailToText(data.detail) || "Could not change password.");
  } catch (err) {
    setMsg(settingsPasswordMsg, err.message || "Could not reach the server.");
  } finally {
    saveBtn.disabled = false;
  }
});

settingsExportBtn.addEventListener("click", async () => {
  settingsExportBtn.disabled = true;
  try {
    const res = await authFetch(WORKOUTS_API + "/export.csv");
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "workout-history.csv";
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    /* ignore */
  } finally {
    settingsExportBtn.disabled = false;
  }
});

setDeleteEmailInput.addEventListener("input", () => {
  const match =
    !!currentUser &&
    setDeleteEmailInput.value.trim().toLowerCase() === currentUser.email;
  settingsDeleteBtn.disabled = !match;
});

settingsDeleteBtn.addEventListener("click", async () => {
  if (!(await appConfirm({
    title: "Delete account?",
    body: "This cannot be undone.",
    confirmLabel: "Delete",
    danger: true,
  }))) return;
  settingsDeleteBtn.disabled = true;
  try {
    const res = await authFetch(API + "/me", { method: "DELETE" });
    if (res.status !== 204) {
      setMsg(settingsDeleteMsg, "Could not delete the account.");
      return;
    }
    store.clear();
    currentUser = null;
    showLoggedOut();
  } catch (err) {
    setMsg(settingsDeleteMsg, err.message || "Could not reach the server.");
  } finally {
    settingsDeleteBtn.disabled = false;
  }
});

// --- Trash -------------------------------------------------------------------
// Soft-deleted workouts + measurements, restorable until the 30-day purge.
async function openTrash() {
  showView(trashView);
  await loadTrash();
}

async function loadTrash() {
  trashStatusEl.textContent = "Loading…";
  trashListEl.replaceChildren();
  let workouts = [];
  let measurements = [];
  try {
    const [wRes, mRes] = await Promise.all([
      authFetch(WORKOUTS_API + "/trash"),
      authFetch(MEASUREMENTS_API + "/trash"),
    ]);
    workouts = wRes.ok ? await wRes.json() : [];
    measurements = mRes.ok ? await mRes.json() : [];
  } catch (err) {
    trashStatusEl.textContent = err.message || "Could not reach the server.";
    return;
  }

  if (workouts.length === 0 && measurements.length === 0) {
    trashStatusEl.textContent = "Trash is empty.";
    return;
  }
  trashStatusEl.textContent = "";

  for (const w of workouts) {
    trashListEl.append(buildTrashRow(
      `${w.name}`,
      `${fmtDate(w.at)}  ·  ${w.exercise_count} exercise${w.exercise_count === 1 ? "" : "s"}  ·  deleted ${fmtDate(w.deleted_at)}`,
      async () => {
        const res = await authFetch(`${WORKOUTS_API}/${w.id}/restore`, { method: "POST" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          showToast(detailToText(data.detail) || "Could not restore.");
          return;
        }
        exerciseStatsCache.clear();
        loadHomeHistory();
        loadTrash();
      },
    ));
  }

  for (const m of measurements) {
    trashListEl.append(buildTrashRow(
      `Measurements — ${fmtYmd(m.measured_on)}`,
      `${m.value_count} value${m.value_count === 1 ? "" : "s"}` +
        (m.photo_count ? `  ·  ${m.photo_count} photo${m.photo_count === 1 ? "" : "s"}` : "") +
        `  ·  deleted ${fmtDate(m.deleted_at)}`,
      async () => {
        const res = await authFetch(`${MEASUREMENTS_API}/${m.id}/restore`, { method: "POST" });
        if (res.ok) loadTrash();
      },
    ));
  }
}

function buildTrashRow(title, meta, onRestore) {
  const row = document.createElement("div");
  row.className = "history-row";

  const main = document.createElement("div");
  main.className = "history-row-main";
  const t = document.createElement("span");
  t.className = "history-row-title";
  t.textContent = title;
  const m = document.createElement("span");
  m.className = "history-row-meta";
  m.textContent = meta;
  main.append(t, m);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "ghost";
  btn.textContent = "Restore";
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    try { await onRestore(); } finally { btn.disabled = false; }
  });

  row.append(main, btn);
  return row;
}

// --- Full JSON backup: export / import (Settings) ---------------------------
settingsExportJsonBtn.addEventListener("click", async () => {
  settingsExportJsonBtn.disabled = true;
  setMsg(settingsDataMsg, "");
  try {
    const res = await authFetch("/api/data/export");
    if (!res.ok) { setMsg(settingsDataMsg, "Could not export."); return; }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workout-backup-${todayYmd()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMsg(settingsDataMsg, "Backup downloaded.", "ok");
  } catch (err) {
    setMsg(settingsDataMsg, err.message || "Could not reach the server.");
  } finally {
    settingsExportJsonBtn.disabled = false;
  }
});

settingsImportBtn.addEventListener("click", () => settingsImportFile.click());

settingsImportFile.addEventListener("change", async () => {
  const file = settingsImportFile.files && settingsImportFile.files[0];
  settingsImportFile.value = "";
  if (!file) return;
  setMsg(settingsDataMsg, "Importing…", "ok");

  let doc;
  try {
    doc = JSON.parse(await file.text());
  } catch (err) {
    setMsg(settingsDataMsg, "That file isn't valid JSON.");
    return;
  }

  try {
    const res = await authFetch("/api/data/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(doc),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(settingsDataMsg, detailToText(data.detail) || "Import failed.");
      return;
    }
    const ins = data.inserted || {};
    const total = Object.values(ins).reduce((a, b) => a + b, 0);
    setMsg(
      settingsDataMsg,
      `Imported ${total} row${total === 1 ? "" : "s"} ` +
        `(${ins.workouts || 0} workouts, ${ins.routines || 0} routines, ` +
        `${ins.measurements || 0} measurements). Existing rows were left as-is.`,
      "ok",
    );
    loadRoutines();
    loadHomeHistory();
  } catch (err) {
    setMsg(settingsDataMsg, err.message || "Could not reach the server.");
  }
});

// --- On load: if we hold either token, try to use it --------------------
if (store.access || store.refresh) {
  // Hide the login / create-account UI straight away so it never flashes
  // before loadProfile() confirms the session and shows the home view.
  form.hidden = true;
  tabsEl.hidden = true;
  loadProfile();
}
