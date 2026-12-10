# Changelog

## 2.0.5
- Security: external links are now caught before the first request is sent. Before, the page started loading in your current container (with its cookies) before being moved.
- New permission: access to all sites, needed to hold the request.
- Sign-in popups are still left alone.

## 2.0.4
- Fix: "Sign in with Google" (and other sign-in popups) no longer get closed. Popup windows opened by a page are left alone.
- Requires Firefox 142+.

## 2.0.2
- New icon: bolder, easier to spot in the toolbar and on addons.mozilla.org.

## 2.0.1
- Performance: the background script now only wakes up on URL changes, instead of on every tab update (title, favicon, loading state…).

## 2.0.0
- First public release.
