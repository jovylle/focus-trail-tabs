# Focus Trail Tabs

Chrome / Edge (Manifest V3) extension that marks your **last two visited tabs** in the tab title so you can see where you came from while multitasking.

| Marker | Meaning |
|--------|---------|
| 🟢 | Tab you just left (immediate previous) |
| 🟠 | Tab before that (second previous) |

**Example:** Dashboard → Messenger → GitHub

| Tab | Title prefix |
|-----|----------------|
| Dashboard | 🟠 |
| Messenger | 🟢 |
| GitHub | *(none — active tab)* |

## Project layout

```
focus-trail-tabs/
├── manifest.json   # MV3 manifest (tabs, scripting, <all_urls>)
├── background.js   # Service worker: trail state + title injection
└── README.md
```

## Load the extension (unpacked)

### Google Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this folder (`focus-trail-tabs`)

### Microsoft Edge

1. Open `edge://extensions`
2. Enable **Developer mode** (left sidebar)
3. Click **Load unpacked**
4. Select this folder (`focus-trail-tabs`)

### Verify

1. Open three normal sites (e.g. three http(s) tabs — not `chrome://` or `edge://`)
2. Switch A → B → C
3. You should see 🟠 on A, 🟢 on B, and no marker on C (active)

Restricted pages (`chrome://`, `edge://`, extension pages) are skipped safely.

## How it works

- `chrome.tabs.onActivated` detects tab switches
- `chrome.scripting.executeScript` updates `document.title` in the page
- Markers are stripped before re-applying so titles are never duplicated
- Only two markers exist at once; the oldest is restored automatically

## Future TODO (optional enhancements)

- [ ] **Favicon indicators** — overlay 🟢/🟠 on the tab favicon when title space is tight or SPAs rewrite titles
- [ ] **Keyboard shortcut return** — e.g. Alt+` to jump back to 🟢 then 🟠
- [ ] **Temporary work-tab pinning** — pin a “working” tab while triaging others
- [ ] **Heatmap / recent workflow tracking** — optional panel showing visit frequency and switch paths

## License

MIT (or your choice — add a LICENSE file if you publish)
