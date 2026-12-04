# Publishing to the Chrome Web Store

1. Create a developer account at https://chrome.google.com/webstore/devconsole (one-time $5 fee).
2. Upload `page-qa-checker-1.0.0.zip`.
3. Add 1 to 5 screenshots (1280x800 or 640x400). Resize the images in `docs/screenshots/`.
4. Privacy: link `PRIVACY.md` and declare that no user data is collected.
5. Permission justifications:
   - `activeTab`: read the current page only after the user clicks the icon.
   - `scripting`: inject the audit script into that page.
   - Optional host permissions: requested at runtime only when the user chooses to check external links, and only for the linked sites.
6. Submit for review. Minimal permissions usually mean a faster review.

## Suggested listing

**Name:** Page QA Checker: SEO, Accessibility and Broken Links

**Short description:** One-click page audit for SEO, accessibility, images, headings and broken links, with a copy-ready bug report.

**Description:**
Page QA Checker scans the page you are on and tells you what to fix. See a 0-100 score, click any problem to highlight the element on the page, check broken links, and copy a ready-made report as Markdown or Jira markup. Minimal permissions, no tracking, nothing leaves your browser.
