const assert = require("node:assert");
const { shouldReroute, isFresh, shouldWatchWindow } = require("./background.js");

const T = "firefox-container-9";
const base = { url: "https://example.com", cookieStoreId: "firefox-default", incognito: false };

assert.ok(shouldReroute(base, 1, T), "external link -> rerouted");
assert.ok(!shouldReroute(base, 2, T), "multi-tab window -> ignored");
assert.ok(!shouldReroute({ ...base, openerTabId: 4 }, 1, T), "opened from a tab -> ignored");
assert.ok(!shouldReroute({ ...base, cookieStoreId: T }, 1, T), "already in container -> ignored");
assert.ok(!shouldReroute({ ...base, incognito: true }, 1, T), "private -> ignored");
assert.ok(!shouldReroute({ ...base, url: "about:newtab" }, 1, T), "internal page -> ignored");
assert.ok(isFresh(1000, 3999), "young window -> watched");
assert.ok(!isFresh(1000, 4000), "old window -> ignored");
assert.ok(!isFresh(undefined, 1), "unknown window -> ignored");
assert.ok(shouldWatchWindow({ type: "normal", incognito: false }), "normal window -> watched");
assert.ok(!shouldWatchWindow({ type: "popup", incognito: false }), "sign-in popup -> ignored");
assert.ok(!shouldWatchWindow({ type: "normal", incognito: true }), "private window -> ignored");
console.log("ok");
