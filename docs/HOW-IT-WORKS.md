# How Page QA Checker works

## Flow
1. You click the icon. Chrome grants **activeTab** for that tab and opens `popup.html`.
2. `popup.js` injects `audit.js` with `chrome.scripting.executeScript({files:['audit.js']})`, then calls `window.__pqa.audit()` in the page and receives plain JSON.
3. The popup renders issues grouped by category, calculates the score, and keeps the data in memory for the reports. Nothing is stored or sent anywhere.

## Result format
```js
{
  url, title, timestamp, stats: { images, links, headings, fields, nodes },
  issues: [{
    id: 'img-alt', category: 'Images', severity: 'error',
    title: 'Images missing alt attribute', help: 'Add alt text ...',
    count: 3,
    elements: [{ sel: 'main > img:nth-of-type(2)', snip: '<img src="...">' }]   // max 25
  }]
}
```

## Element selectors and highlighting
`selectorFor()` builds a short CSS path (stable ids, up to two stable classes, `:nth-of-type`). Clicking a snippet calls `__pqa.highlight(selector)`: the element scrolls into view and a fixed red outline box is shown for about 2.5 seconds.

## Accessible name logic
For links and buttons, `accName()` follows the common order: `aria-label`, `aria-labelledby`, text content, `img[alt]` inside, `svg title`, `title`, then `value` for inputs. This is a practical approximation, not the full accessible-name algorithm.

## Link checking
- `collectLinks()` gathers unique `http(s)` links without hash fragments, skipping `mailto:`, `tel:`, `javascript:` and `#` links.
- **Internal** (same origin) links are probed inside the page with `fetch`, HEAD first, GET if the server answers 405, 501 or 403. Six requests run in parallel, up to 120 links.
- **External** links are probed from the popup. Before that, `chrome.permissions.request({origins})` is called with only the linked origins (declared as `optional_host_permissions`). 8 second timeout, up to 60 links.
- 404 and 410 are **errors**; other 4xx/5xx and network failures are **warnings** because many sites block bots.

## Reports
`markdown()` and `jira()` in `popup.js` turn the same issue list into text, sorted by severity then category, with up to 5 selectors per issue.
