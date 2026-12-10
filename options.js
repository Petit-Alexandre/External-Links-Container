const DEFAULTS = { containerName: "External Links", containerColor: "orange", cleanOnClose: true };
const $ = (id) => document.getElementById(id);
const nameInput = $("containerName");
let statusTimer;

function status(text) {
  $("status").textContent = text;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { $("status").textContent = ""; }, 1500);
}

async function save(changes) {
  try {
    await browser.storage.local.set(changes);
    const { containerName, containerColor } = await browser.storage.local.get(DEFAULTS);
    // Apply the color right away if the container exists; otherwise it's created on the next external link.
    const [existing] = await browser.contextualIdentities.query({ name: containerName });
    if (existing && existing.color !== containerColor) {
      await browser.contextualIdentities.update(existing.cookieStoreId, { color: containerColor });
    }
    status("Saved");
  } catch (err) {
    status(`Couldn't save: ${err.message}`);
  }
}

// Without site access, links from other apps open in the current container.
const SITE_ACCESS = { origins: ["http://*/*", "https://*/*"] };
const checkAccess = () => browser.permissions.contains(SITE_ACCESS).then((ok) => { $("access").hidden = ok; });
// Called straight from the click: Firefox only shows the prompt for a user action.
$("grant").addEventListener("click", () => browser.permissions.request(SITE_ACCESS).then(checkAccess));
browser.permissions.onAdded.addListener(checkAccess);
browser.permissions.onRemoved.addListener(checkAccess);
checkAccess();

browser.storage.local.get(DEFAULTS).then((s) => {
  nameInput.value = s.containerName;
  const swatch = document.querySelector(`input[name="color"][value="${s.containerColor}"]`);
  if (swatch) swatch.checked = true;
  $("cleanOnClose").checked = s.cleanOnClose;
});

// Auto-save: name on blur/Enter, the rest on change.
nameInput.addEventListener("change", () => {
  const containerName = nameInput.value.trim();
  if (!containerName) {
    browser.storage.local.get(DEFAULTS).then((s) => { nameInput.value = s.containerName; });
    return status("Name can't be empty");
  }
  save({ containerName });
});
nameInput.addEventListener("keydown", (e) => { if (e.key === "Enter") nameInput.blur(); });
$("swatches").addEventListener("change", (e) => save({ containerColor: e.target.value }));
$("cleanOnClose").addEventListener("change", (e) => save({ cleanOnClose: e.target.checked }));
