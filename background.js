const DEFAULTS = { containerName: "External Links", containerColor: "orange", cleanOnClose: true };
const CONTAINER_ICON = "fingerprint";

// A new window is only watched for a few seconds: external links load right away,
// while a window opened by hand stays on the new tab page.
const WATCH_MS = 3000;
// Groups burst closes (a whole window closing) into a single cleanup.
const CLEAN_DELAY_MS = 2000;
// serviceWorkers is left out: Firefox cannot clear it for a single container.
const DATA_TYPES = ["cookies", "localStorage", "indexedDB"];
// Without this access the links are not caught at all, so the user is warned (badge "!" and popup).
const SITE_ACCESS = { origins: ["http://*/*", "https://*/*"] };

// Decides whether a tab should be reopened in the target container.
function shouldReroute(tab, tabCountInWindow, targetStoreId) {
  return (
    tabCountInWindow === 1 &&
    tab.openerTabId === undefined && // not opened from another tab
    !tab.incognito &&
    /^https?:\/\//.test(tab.url || "") &&
    tab.cookieStoreId !== targetStoreId
  );
}

// Login popups (Google, Apple, Microsoft sign-in…) are "popup" windows opened by a page:
// moving them to another container breaks the link with the page and the sign-in fails.
function shouldWatchWindow(win) {
  return win.type === "normal" && !win.incognito;
}

// True while a window is young enough to be an external-link window.
function isFresh(createdAt, now) {
  return createdAt !== undefined && now - createdAt < WATCH_MS;
}

if (typeof browser !== "undefined") {
  const log = (...a) => console.error("[External Links Container]", ...a);
  const settings = () => browser.storage.local.get(DEFAULTS);
  // MV3 background can be suspended: window timestamps live in session storage, not in memory.
  const windowKey = (id) => `win:${id}`;

  async function findContainer() {
    const { containerName } = await settings();
    const [found] = await browser.contextualIdentities.query({ name: containerName });
    return found;
  }

  async function containerId() {
    const existing = await findContainer();
    if (existing) return existing.cookieStoreId;
    const { containerName, containerColor } = await settings();
    const created = await browser.contextualIdentities.create({
      name: containerName, color: containerColor, icon: CONTAINER_ICON,
    });
    return created.cookieStoreId;
  }

  // --- Rerouting ---
  const handled = new Set(); // tabIds being processed, prevents double handling

  // A window's key holds its creation time, or 0 when it must never be rerouted
  // (popup, private, already handled, or open before the extension started).
  async function windowCreatedAt(win) {
    const key = windowKey(win.id);
    const { [key]: stored } = await browser.storage.session.get(key);
    if (stored !== undefined) return stored;
    // The link's request can arrive before windows.onCreated: an unknown window is a new one.
    const createdAt = shouldWatchWindow(win) ? Date.now() : 0;
    await browser.storage.session.set({ [key]: createdAt });
    return createdAt;
  }

  // Windows already open when the browser starts or the extension is installed are never rerouted.
  // Not done on every background start: the background sleeps when idle, and the link that wakes it
  // has already opened its window, which would then be wrongly marked as old.
  let ready = Promise.resolve();
  function markOpenWindowsOld() {
    ready = browser.windows.getAll().then(async (wins) => {
      const known = await browser.storage.session.get(null);
      const old = Object.fromEntries(wins.map((w) => [windowKey(w.id), 0]));
      await browser.storage.session.set({ ...old, ...known });
    }).catch(log);
  }

  browser.windows.onCreated.addListener((win) => ready.then(() => windowCreatedAt(win)).catch(log));

  browser.windows.onRemoved.addListener((id) => browser.storage.session.remove(windowKey(id)));

  // Blocking: the request is held before it leaves, so the wrong container's cookies are never sent.
  browser.webRequest.onBeforeRequest.addListener(async (details) => {
    const { tabId, url } = details;
    if (tabId < 0 || handled.has(tabId)) return {};
    try {
      await ready;
      const tab = await browser.tabs.get(tabId);
      const key = windowKey(tab.windowId);
      // Sign-in popups and private windows get 0 here (shouldWatchWindow), so they are never moved.
      const createdAt = await windowCreatedAt(await browser.windows.get(tab.windowId));
      if (!isFresh(createdAt, Date.now())) return {};
      const target = await containerId();
      const tabs = await browser.tabs.query({ windowId: tab.windowId });
      // tab.url may still be about:blank at this point: judge the URL being requested.
      if (!shouldReroute({ ...tab, url }, tabs.length, target)) return {};

      handled.add(tabId);
      await browser.storage.session.set({ [key]: 0 }); // only one reopen per window
      await browser.tabs.create({ windowId: tab.windowId, url, cookieStoreId: target, active: true });
      await browser.tabs.remove(tabId); // only after the new tab exists: no link is ever lost
      return { cancel: true };
    } catch (e) {
      log(e);
      // Fail closed once a reroute was decided: never let the link load in the wrong container.
      return handled.has(tabId) ? { cancel: true } : {};
    } finally {
      handled.delete(tabId);
    }
  }, { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] }, ["blocking"]);

  // --- Badge: number of open tabs in the container ---
  async function updateBadge(closingTabId) {
    try {
      const container = await findContainer();
      const tabs = container ? await browser.tabs.query({ cookieStoreId: container.cookieStoreId }) : [];
      const count = tabs.filter((t) => t.id !== closingTabId).length;
      const allowed = await browser.permissions.contains(SITE_ACCESS);
      await browser.action.setBadgeText({ text: !allowed ? "!" : count ? String(count) : "" });
    } catch (e) {
      log(e);
    }
  }
  browser.action.setBadgeBackgroundColor({ color: "#0A0A0A" });
  browser.action.setBadgeTextColor({ color: "#D6D6D3" });
  browser.tabs.onCreated.addListener(() => updateBadge());

  // --- Cleanup: when the container's last tab closes, at startup, or on demand. ---
  async function clearData(storeId) {
    if (storeId === "firefox-default") return; // safety: never touch the default container
    // browsingData scoped by cookieStoreId: the cookies API would need access to all sites.
    const results = await Promise.allSettled(
      DATA_TYPES.map((type) => browser.browsingData.remove({ cookieStoreId: storeId }, { [type]: true })),
    );
    results.filter((r) => r.status === "rejected").forEach((r) => log("partial cleanup", r.reason));
  }

  async function cleanIfUnused() {
    const { cleanOnClose } = await settings();
    if (!cleanOnClose) return;
    const container = await findContainer();
    if (!container) return;
    if ((await browser.tabs.query({ cookieStoreId: container.cookieStoreId })).length) return; // still in use
    await clearData(container.cookieStoreId);
  }

  // Closes every tab of the container, then wipes it. Returns how many tabs were closed.
  async function clearNow() {
    const container = await findContainer();
    if (!container) return 0;
    const tabs = await browser.tabs.query({ cookieStoreId: container.cookieStoreId });
    await browser.tabs.remove(tabs.map((t) => t.id));
    await clearData(container.cookieStoreId);
    updateBadge();
    return tabs.length;
  }

  let cleanTimer;
  function scheduleClean() {
    clearTimeout(cleanTimer);
    cleanTimer = setTimeout(() => cleanIfUnused().catch(log), CLEAN_DELAY_MS);
  }

  browser.tabs.onRemoved.addListener((tabId) => {
    updateBadge(tabId);
    scheduleClean();
  });
  browser.runtime.onStartup.addListener(() => {
    markOpenWindowsOld();
    updateBadge();
    scheduleClean();
  });
  // Explains and offers the "Allow access" button right away when access is missing:
  // the toolbar popup is a bubble under the icon; the settings page is the fallback if it can't open.
  async function warnIfNoAccess() {
    updateBadge();
    if (await browser.permissions.contains(SITE_ACCESS)) return;
    browser.action.openPopup().catch(() => browser.runtime.openOptionsPage()).catch(log);
  }
  browser.runtime.onInstalled.addListener(() => {
    markOpenWindowsOld();
    warnIfNoAccess().catch(log);
  });
  browser.permissions.onAdded.addListener(() => updateBadge());
  // Turned off by hand in about:addons: say at once that links are no longer caught.
  browser.permissions.onRemoved.addListener(() => warnIfNoAccess().catch(log));
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.containerName) updateBadge(); // renamed: count the new container
  });

  // Popup API
  browser.runtime.onMessage.addListener((msg) => {
    if (msg?.type === "status") {
      return findContainer().then(async (c) => ({
        name: (await settings()).containerName,
        count: c ? (await browser.tabs.query({ cookieStoreId: c.cookieStoreId })).length : 0,
      }));
    }
    if (msg?.type === "clearNow") return clearNow();
    return undefined;
  });
}

if (typeof module !== "undefined") module.exports = { shouldReroute, isFresh, shouldWatchWindow };
