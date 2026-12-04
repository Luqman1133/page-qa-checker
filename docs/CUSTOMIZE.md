# Customize and extend

## Add a new check (example: links opening in a new tab without rel)
In `audit.js`, inside `audit()`, add:

```js
add('blank-noopener', 'Best practice', 'info',
  'target="_blank" links without rel="noopener"',
  'Add rel="noopener noreferrer" to external links that open in a new tab.',
  Array.prototype.filter.call(document.querySelectorAll('a[target="_blank"]'), function (a) {
    return !/noopener/i.test(a.getAttribute('rel') || '');
  }));
```
`add(id, category, severity, title, help, elements)`:
- `severity` is `'error'`, `'warn'` or `'info'`
- `elements` is an array or NodeList; pass `null` (via the `page(...)` helper) for page-level issues
- the issue is skipped automatically when the list is empty

## Add a category
Add its name to `CATS` in `popup.js` and use it in `add(...)`.

## Change the score
`score()` in `popup.js`:

```js
var base = i.severity === 'error' ? 6 : i.severity === 'warn' ? 3 : 1;
```

## Change the report
Edit `markdown()` or `jira()` in `popup.js`. Add a new button in `popup.html` and a click handler at the bottom of `popup.js`.

## Test your change
1. Edit the code.
2. `chrome://extensions` and click the reload icon on the extension.
3. Reload the page you are testing, then click the extension icon.
4. For debugging you can open `popup.html?tabId=<id>` in a normal tab (needs host access for that tab).

## Build a release ZIP
`manifest.json` must be at the root of the ZIP:
```bash
zip -r page-qa-checker-1.0.0.zip manifest.json popup.html popup.css popup.js audit.js icons LICENSE PRIVACY.md
```
Publishing: see [PUBLISHING.md](PUBLISHING.md).
