<p align="center">
  <img src="icon.svg" width="96" height="96" alt="">
</p>

<h1 align="center">External Links Container</h1>

<p align="center">
  Open links from other apps in their own self-cleaning container.<br>
  Built for <a href="https://zen-browser.app">Zen Browser</a>'s Little Zen windows. Works in Firefox too.
</p>

<p align="center">
  <img src="screenshots/1-isolated.png" width="720" alt="A link from another app opened in the External Links container">
</p>

---

When you click a link in Mail, Slack or Notes, Zen opens it in whatever container your current workspace uses. Your work session, personal accounts and random links end up sharing cookies.

This extension gives those links a container of their own, and wipes it when you're done.

## Features

- **Isolated.** Links coming from other apps open in a dedicated container (*External Links* by default). They can't see the sessions you're logged into elsewhere.
- **Self-cleaning.** When the container's last tab closes, its cookies, local storage and IndexedDB are cleared. No other container is touched.
- **At a glance.** The toolbar badge shows how many tabs are open in the container. One click closes them all and clears the data.
- **Configurable.** Container name, color, and automatic cleanup on or off.
- **Private.** No data collection, no network requests, no remote code.

## Install

- **Firefox / Zen:** [Get it on addons.mozilla.org](https://addons.mozilla.org/firefox/addon/external-links-container-zen/)
- **From source:** `about:debugging` → *This Firefox* → *Load Temporary Add-on…* → pick `manifest.json`.

Requires Firefox 142+ or a Zen version based on it.

## How it works

A link counts as external when a new window opens with a single tab that wasn't opened by another tab, and loads a web page within 3 seconds. That's exactly what Little Zen does. The tab is then reopened in the dedicated container, which is created if needed. The original tab is closed only once the new one exists, so no link is ever lost.

Cleanup runs when the container's last tab closes, at browser startup, and on demand from the toolbar popup. It uses `browsingData.remove` scoped to the container's `cookieStoreId`, and the default container is explicitly excluded.

## Screenshots

<p align="center">
  <img src="screenshots/2-toolbar.png" width="420" alt="Toolbar popup with badge and Close tabs & clear data button">
  <img src="screenshots/3-settings.png" width="420" alt="Settings page">
</p>

## Settings

`about:addons` → *External Links Container* → *Options*

| Setting | Default |
|---|---|
| Container name | External Links |
| Container color | Orange |
| Clear data when the last tab closes | On |

## Known limits

- A window you open yourself and load a site in within 3 seconds is treated as external.
- The HTTP cache and history are shared by all containers in Firefox, so they aren't cleared.
- Private windows are ignored.
- Service workers aren't cleared: Firefox can't clear them for a single container.
- Firefox may not grant access to all sites at install. Until you allow it, the toolbar badge shows "!" and links aren't caught. After install, the toolbar popup opens with a button to allow it (or the settings page, if the popup can't open).

## Permissions

| Permission | Why |
|---|---|
| `tabs` | Detect new windows and reopen the tab |
| `cookies`, `contextualIdentities` | Open tabs in a container and create it |
| `browsingData` | Clear the container's data |
| `webRequest`, `webRequestBlocking`, access to all sites | Catch an external link before it loads, so the first request never leaves with the wrong container's cookies |
| `storage` | Save settings and track new windows across background restarts |

## Development

```bash
node test.js
zip -X external-links-container.xpi manifest.json background.js options.* popup.* icon.svg
```

## License

[MPL-2.0](LICENSE)
