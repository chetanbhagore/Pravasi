const STORAGE_KEY = 'pravasi_a11y_prefs_v1';

export const DEFAULT_A11Y_PREFS = {
  wheelchairMode: false,
  visualAssistance: false,
  hearingAssistance: false,
  lessWalking: false,
  avoidStairs: false,
  fewerTransfers: false,
  voiceGuidance: false,
  visualAlerts: false,
  highContrast: false,
  largeText: false,
};

export function loadSavedPrefs() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { prefs: { ...DEFAULT_A11Y_PREFS }, saved: false };
    const parsed = JSON.parse(raw);
    return {
      prefs: { ...DEFAULT_A11Y_PREFS, ...parsed },
      saved: true,
    };
  } catch {
    return { prefs: { ...DEFAULT_A11Y_PREFS }, saved: false };
  }
}

export function savePrefsToDevice(prefs) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    return true;
  } catch {
    return false;
  }
}

export function clearSavedPrefs() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function applyVisualPrefsToDom(prefs) {
  const root = document.documentElement;
  root.classList.toggle('a11y-large-text', Boolean(prefs.largeText || prefs.visualAssistance));
  root.classList.toggle('a11y-high-contrast', Boolean(prefs.highContrast));
}

export function triggerVibrationAlert() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate([120, 60, 120]);
    return true;
  }
  return false;
}

export function countActivePrefs(prefs) {
  if (!prefs) return 0;
  return Object.values(prefs).filter(Boolean).length;
}

export function toPlanA11yPayload(prefs) {
  return {
    lessWalking: Boolean(prefs.lessWalking || prefs.wheelchairMode),
    wheelchairMode: Boolean(prefs.wheelchairMode),
    avoidStairs: Boolean(prefs.avoidStairs || prefs.wheelchairMode),
    fewerTransfers: Boolean(prefs.fewerTransfers || prefs.wheelchairMode),
    visualAssistance: Boolean(prefs.visualAssistance || prefs.voiceGuidance),
    hearingAssistance: Boolean(prefs.hearingAssistance || prefs.visualAlerts),
  };
}
