const $ = (id) => document.getElementById(id);
const plural = (n) => `${n} tab${n === 1 ? "" : "s"} open`;

async function refresh() {
  const { name, count } = await browser.runtime.sendMessage({ type: "status" });
  $("name").textContent = name;
  $("count").textContent = plural(count);
  await checkAccess();
}

$("clear").addEventListener("click", async () => {
  $("clear").disabled = true;
  try {
    const closed = await browser.runtime.sendMessage({ type: "clearNow" });
    $("count").textContent = `Cleared · ${closed} tab${closed === 1 ? "" : "s"} closed`;
  } catch (e) {
    $("count").textContent = `Couldn't clear: ${e.message}`;
  } finally {
    $("clear").disabled = false;
  }
});

// Without site access, links from other apps open in the current container.
const SITE_ACCESS = { origins: ["http://*/*", "https://*/*"] };
async function checkAccess() {
  const allowed = await browser.permissions.contains(SITE_ACCESS);
  $("grant").hidden = allowed;
  if (!allowed) $("count").textContent = "Not active: links from other apps are caught only with access to all sites. Keep it on.";
  return allowed;
}

$("grant").addEventListener("click", async () => {
  // Called straight from the click: Firefox only shows the prompt for a user action.
  if (await browser.permissions.request(SITE_ACCESS)) refresh().catch(() => {});
});

$("options").addEventListener("click", () => { browser.runtime.openOptionsPage(); window.close(); });

refresh().catch((e) => { $("count").textContent = e.message; });
