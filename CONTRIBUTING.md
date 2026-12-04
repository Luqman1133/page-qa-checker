# Contributing

Thanks for helping improve Page QA Checker!

## Quick start
1. Fork the repo and clone it.
2. Create a branch: `git checkout -b feature/my-change`
3. Make your change. Keep it dependency-free (plain JS).
4. Check syntax: `node --check popup.js audit.js`
5. Load the folder via `chrome://extensions` → Load unpacked, then test on a few real sites (each check, highlight, link check, reports).
6. Open a pull request describing what and why.

## Good first issues
- Colour contrast check
- `target="_blank"` without `rel` check
- HTML export of the report
- More Open Graph / Twitter card checks

## Rules
- Request the minimum permissions. Explain any new permission in the PR.
- Every new check needs a clear `help` message that says how to fix it.
- No remote code, no analytics.
