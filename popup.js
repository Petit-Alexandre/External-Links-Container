const $ = (id) => document.getElementById(id);
const plural = (n) => `${n} tab${n === 1 ? "" : "s"} open`;

async function refresh() {
  const { name, count } = await browser.runtime.sendMessage({ type: "status" });
  $("name").textContent = name;
  $("count").textContent = plural(count);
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

$("options").addEventListener("click", () => { browser.runtime.openOptionsPage(); window.close(); });

refresh().catch((e) => { $("count").textContent = e.message; });
