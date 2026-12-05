# Page QA Checker

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-16a34a.svg)](https://github.com/Luqman1133/page-qa-checker/raw/main/releases/page-qa-checker-1.0.0.zip)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-orange.svg)](#how-it-works-for-developers)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

**One click, one score, one copy-ready bug report.** Page QA Checker audits the page you are on for SEO, accessibility, image, heading, form and broken-link problems, shows you exactly which elements are wrong, and lets you paste the report straight into Jira, GitHub or an email to your client.

Made for QA testers, developers, agencies and freelancers.

![Results](docs/screenshots/results.png)

## Download

| Option | Link |
|---|---|
| **Extension ZIP (recommended)** | [⬇ Download page-qa-checker-1.0.0.zip](https://github.com/Luqman1133/page-qa-checker/raw/main/releases/page-qa-checker-1.0.0.zip) |
| Clone the source | `git clone https://github.com/Luqman1133/page-qa-checker.git` |

Chrome Web Store: *coming soon*.

## Install (Developer mode, 1 minute)

1. Download and **unzip** the ZIP (keep the folder somewhere permanent).
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the unzipped folder.
4. Open any website and click the extension icon. The scan runs instantly.

Works in Chrome, Edge, Brave and other Chromium browsers.

## What it checks

| Category | Checks |
|---|---|
| **SEO** | Missing or badly sized title, missing / badly sized meta description, missing or multiple `<h1>`, missing canonical, missing Open Graph tags, accidental `noindex` |
| **Accessibility** | Missing `lang`, skipped heading levels, form fields without labels, buttons without names, duplicate IDs, positive `tabindex`, iframes without titles, missing `<main>` |
| **Images** | Missing `alt`, broken images, images far larger than displayed, images without width/height (layout shift) |
| **Links** | Empty links, `href="#"` placeholders, `javascript:` links, **broken internal links (404/410)**, optional **broken external links** |
| **Mobile** | Missing viewport meta tag |
| **Best practice** | Mixed content on https pages, deprecated tags (`<font>`, `<center>`, ...) |
| **Performance** | Render-blocking scripts in `<head>`, very large DOM |

Each problem is rated **Error**, **Warning** or **Info** and shows the real HTML of the offending elements.

## Features

- **Instant scan** when you open the popup, plus a 0-100 score
- **Click an element to highlight it** on the page (it scrolls into view and gets a red outline)
- **Filter** by Errors / Warnings / Info
- **Broken link checker**: internal links need no extra permission; external links ask for permission only for the sites that are linked
- **Copy report as Markdown** (GitHub, Notion, email) or **as Jira markup**
- Light and dark mode
- **No tracking, no accounts, nothing leaves your browser** (external link checking contacts only the sites you linked to, and only after you approve it)

![Highlight on the page](docs/screenshots/highlight-on-page.png)

## How to use

1. Open the page you want to test, click the extension icon.
2. Read the score and open the categories. Click any code snippet to see the element on the page.
3. Press **Check links** for broken internal links. If the page links to other sites, **Also check external links** appears. Chrome shows its own permission prompt.
4. Press **Copy report (Markdown)** or **Copy for Jira** and paste it into your ticket or message.

![Broken links](docs/screenshots/broken-links.png)

## How the score works

Start at 100. Each distinct problem subtracts points: **error 6, warning 3, info 1**. A problem affecting 5 or more elements counts 1.5x, 10 or more counts 2x. The score never goes below 0. It is a quick health indicator, not an official metric. Edit `score()` in `popup.js` to change the weights.

## How it works (for developers)

```
page-qa-checker/
├── manifest.json   # MV3, permissions: activeTab + scripting; optional host permissions
├── popup.html/.css # The UI
├── popup.js        # Runs scans, renders results, link checking, reports, score
├── audit.js        # Injected into the page on demand; the audit engine
└── icons/
```

- **Minimal permissions.** `activeTab` + `scripting` only. The extension can read a page only after you click its icon. There are no always-on content scripts and no background page.
- `audit.js` is injected into the active tab and exposes `window.__pqa` with `audit()`, `checkInternalLinks()` and `highlight()`.
- **Internal links** are checked from inside the page (same origin), so they need no extra permission.
- **External links** are checked from the popup after `chrome.permissions.request` for exactly the linked origins (optional host permissions). Requests use HEAD and fall back to GET, with an 8 s timeout and 6 in parallel.

More detail: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)

## Improve it yourself

| I want to... | Edit |
|---|---|
| Add a new check | `audit()` in `audit.js`, use `add(id, category, severity, title, help, elements)` |
| Change severity or wording | The same `add(...)` call |
| Change the score weights | `score()` in `popup.js` |
| Add or reorder categories | `CATS` in `popup.js` |
| Change the report format | `markdown()` / `jira()` in `popup.js` |
| Change colors | CSS variables at the top of `popup.css` |

Full guide with a worked example: [docs/CUSTOMIZE.md](docs/CUSTOMIZE.md)

## Known limitations

- Browser pages (`chrome://`), the Chrome Web Store and other protected pages cannot be scanned.
- It checks the DOM as it is right now. Content that loads later (lazy sections, popups) needs a re-scan (press the refresh button).
- Console errors and runtime JavaScript failures are not captured.
- Accessibility checks cover common problems; they are **not** a full WCAG audit. Colour contrast and keyboard-trap testing are not included yet.
- Some sites block automated requests, so a link marked "unreachable" or 403 may work in a browser. Open it manually to confirm.
- Only the first 120 internal and 60 external links are checked.

## Roadmap

- [ ] Colour contrast check
- [ ] Export report as HTML / PDF
- [ ] Save scans and compare before / after
- [ ] Console error capture
- [ ] Custom rule sets per client
- [ ] Chrome Web Store release

## Permissions explained

| Permission | Why |
|---|---|
| `activeTab` | Read the page you clicked the icon on, only at that moment |
| `scripting` | Inject the audit script into that page |
| Optional host access | Requested only when you press "Also check external links", and only for the linked sites |

See [PRIVACY.md](PRIVACY.md).

## Tested

Tested in real Chromium on a deliberately broken page (all checks above fire correctly, element highlight and the internal and external link checks work, Markdown and Jira reports are generated) and on a clean page (score 100, zero false positives). The automated browser cannot click the toolbar icon, so the test build granted host access in place of the `activeTab` permission a real click gives; the shipped manifest uses `activeTab` only. Not yet tested across many real-world sites. Please [open an issue](https://github.com/Luqman1133/page-qa-checker/issues) with the URL of any false positive.

## License

MIT. See [LICENSE](LICENSE).
