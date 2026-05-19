/**
 * Focus Trail Tabs — MV3 background service worker
 *
 * Trail semantics (max two markers):
 *   🟢 = tab you just left (immediate previous)
 *   🟠 = tab before that (second previous)
 * Older markers are restored to their original titles.
 */

const MARKER_GREEN = "🟢";
const MARKER_ORANGE = "🟠";
const MARKERS = [MARKER_GREEN, MARKER_ORANGE];

/** @type {number | null} Currently active tab id */
let currentTabId = null;

/** @type {number | null} Tab id showing 🟢 */
let greenTabId = null;

/** @type {number | null} Tab id showing 🟠 */
let orangeTabId = null;

// ---------------------------------------------------------------------------
// Title helpers (injected into page context)
// ---------------------------------------------------------------------------

/**
 * Injected function: strip trail markers and optionally apply a new one.
 * Must be self-contained — no closure over background state.
 *
 * @param {{ marker?: string, restore?: boolean }} options
 */
function titleMarkerScript(options) {
  const markers = ["🟢", "🟠"];

  function stripMarkers(title) {
    let result = title;
    for (const m of markers) {
      if (result.startsWith(`${m} `)) {
        result = result.slice(m.length + 1);
      } else if (result.startsWith(m)) {
        result = result.slice(m.length);
      }
    }
    return result;
  }

  if (options.restore) {
    document.title = stripMarkers(document.title);
    return;
  }

  const base = stripMarkers(document.title);
  document.title = `${options.marker} ${base}`;
}

// ---------------------------------------------------------------------------
// Tab eligibility
// ---------------------------------------------------------------------------

/**
 * @param {chrome.tabs.Tab} tab
 * @returns {boolean}
 */
function isTrackableTab(tab) {
  if (!tab?.id || tab.id < 0) return false;
  const url = tab.url || tab.pendingUrl || "";
  if (!url) return false;
  if (url.startsWith("chrome:") || url.startsWith("edge:")) return false;
  if (url.startsWith("chrome-extension:") || url.startsWith("extension:")) {
    return false;
  }
  return true;
}

/**
 * @param {number} tabId
 * @returns {Promise<chrome.tabs.Tab | null>}
 */
async function getTab(tabId) {
  try {
    return await chrome.tabs.get(tabId);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Scripting
// ---------------------------------------------------------------------------

/**
 * @param {number} tabId
 * @param {{ marker?: string, restore?: boolean }} options
 */
async function runTitleScript(tabId, options) {
  const tab = await getTab(tabId);
  if (!tab || !isTrackableTab(tab)) return;

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: titleMarkerScript,
      args: [options],
    });
  } catch {
    // Tab may be loading, discarded, or restricted — ignore safely.
  }
}

/** @param {number} tabId */
async function restoreTitle(tabId) {
  await runTitleScript(tabId, { restore: true });
}

/**
 * @param {number} tabId
 * @param {string} marker
 */
async function applyMarker(tabId, marker) {
  await runTitleScript(tabId, { marker });
}

// ---------------------------------------------------------------------------
// Trail state machine
// ---------------------------------------------------------------------------

/**
 * User activated `newTabId`. Update trail markers on the tab they left.
 *
 * @param {number} newTabId
 */
async function onTabActivated(newTabId) {
  const leftTabId = currentTabId;

  if (leftTabId === newTabId) return;

  // Active tab should never carry a trail marker.
  await restoreTitle(newTabId);

  // Drop the oldest marker (former 🟠).
  if (
    orangeTabId !== null &&
    orangeTabId !== newTabId &&
    orangeTabId !== leftTabId
  ) {
    await restoreTitle(orangeTabId);
    orangeTabId = null;
  }

  // Promote former 🟢 to 🟠 (unless it is the tab we are leaving or entering).
  if (
    greenTabId !== null &&
    greenTabId !== newTabId &&
    greenTabId !== leftTabId
  ) {
    await applyMarker(greenTabId, MARKER_ORANGE);
    orangeTabId = greenTabId;
  } else if (greenTabId === newTabId) {
    greenTabId = null;
  }

  // Tab just left becomes 🟢.
  if (leftTabId !== null && leftTabId !== newTabId) {
    const leftTab = await getTab(leftTabId);
    if (leftTab && isTrackableTab(leftTab)) {
      await applyMarker(leftTabId, MARKER_GREEN);
      greenTabId = leftTabId;
    }
  }

  currentTabId = newTabId;
}

/**
 * Remove closed tab ids from trail bookkeeping.
 *
 * @param {number} tabId
 */
function onTabRemoved(tabId) {
  if (currentTabId === tabId) currentTabId = null;
  if (greenTabId === tabId) greenTabId = null;
  if (orangeTabId === tabId) orangeTabId = null;
}

/** Seed `currentTabId` when the service worker starts. */
async function initCurrentTab() {
  try {
    const [active] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });
    if (active?.id) {
      currentTabId = active.id;
    }
  } catch {
    // Ignore — will sync on first onActivated.
  }
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  await onTabActivated(activeInfo.tabId);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  onTabRemoved(tabId);
});

initCurrentTab();
