# Changelog

## 2.0.8
- Fix: a link that woke the extension up after it had been idle for a while opened in your current container. The window it opened was wrongly treated as already open before.

## 2.0.7
- If access to all sites is turned off by hand, the popup opens right away to say links are no longer caught, with a button to turn it back on.

## 2.0.5
- Security: external links are now caught before the first request is sent. Before, the page started loading in your current container (with its cookies) before being moved.
- New permission: access to all sites, needed to hold the request.
- Sign-in popups are still left alone.
- If that access isn't granted, the toolbar badge shows "!" and the popup offers a button to allow it. After install or update, the popup opens under the toolbar icon with that button when access is missing (or the settings page, if the popup can't open).
- Fix: the cleanup no longer tries to clear service workers, which Firefox can't do per container. The README no longer claims it does.

## 2.0.4
- Fix: "Sign in with Google" (and other sign-in popups) no longer get closed. Popup windows opened by a page are left alone.
- Requires Firefox 142+.

## 2.0.2
- New icon: bolder, easier to spot in the toolbar and on addons.mozilla.org.

## 2.0.1
- Performance: the background script now only wakes up on URL changes, instead of on every tab update (title, favicon, loading state…).

## 2.0.0
- First public release.
