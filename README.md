# Playlist Multi-Save

A Chrome and Firefox extension that adds a **Save+** button next to Like / Share on YouTube videos, and in the column of buttons beside a Short. It opens a wide grid of all your playlists so you can tick several and save to all of them at once.

- Tick or untick any number of playlists, then **Save** applies them all in one go
- While it saves, a spinner on each playlist shows the one being added or removed ("Waiting…" for the next ones, "Added" / "Removed" when done), and a bar above the buttons fills as it goes. If some fail, they're marked and **Save** retries them
- Each playlist shows its cover image (empty playlists get a placeholder), or switch thumbnails off for a compact list
- Columns: **Auto** (fits the window) or a fixed **3–6**
- Card size: **Small**, **Medium** or **Large**
- Sort by **Recently saved to** (YouTube's order), **Name A → Z** or **Name Z → A**. Watch Later always stays first, after any starred playlists.
- **Star** a playlist (the ☆ in its tile's top-right corner, shown on hover) to keep it at the top of the grid. Starred playlists keep the chosen sort among themselves. Stars are stored with the other settings (up to 150), so they sync too. **Starred first** (in the grid and the popup) switches the pinning off and on.
- **Categories** (Music, Tutorials, anything): the tag in a tile's bottom-right corner opens a menu to pick the playlist's category, take it out of one, or type a new one. One category per playlist; up to 20 categories, 200 playlists each. Each category gets one of 8 muted colors, shown as a stripe down its playlists' tiles.
  - With **Categories** on (in the grid and the popup), the grid is grouped under headings: **Starred** (when Starred first is on), then each category in your order, then **Other**. Every group keeps the chosen sort, so with Recently saved to, the playlist you used last comes first in its group. Categories keep their place rather than moving with use, so they're where you left them. Starred playlists show only under Starred, with their category's name on the tile.
  - A category's heading: click the dot to change its color, the name to rename it; on hover, move it up or down, or delete it (its playlists go to Other).
  - **Categories as** (in the popup) picks how grouped categories show: **Rows** (the headings above) or **Folders**: a card per category in the grid, tinted in its color, between the starred playlists and the rest. Clicking a folder opens it in place: its playlists follow the card, with a faint wash of its color. Its line says how many playlists it has and how many the video is in, and it's outlined while a tick inside hasn't been saved. Its ⋯ has the colors, Rename, Move earlier or later, and Delete. Which folders are open is remembered on that computer (youtube.com's localStorage). While searching, folders with matches open by themselves.
  - A category with nothing to show is hidden, such as one whose playlists are all starred. Only a category with no playlists at all stays, saying how to fill it, so it can still be renamed or deleted.
  - With Categories off, the grid is one list again, with each playlist's category name on its tile.
  - Categories sync like the settings. `bridge.js` keeps each in its own sync storage item (`cat:<id>`, with its name, color, position and playlist ids), because one item holds at most 8 KB.
- **Shorts**: Save+ is a round button right under YouTube's own Save, in YouTube's colors there (in a low window, beside it). You can swipe on while it saves.
- **Keyboard shortcut**: **Alt+Shift+S** opens the grid for the video or Short, and closes it again. The popup shows the current shortcut, and **Change** opens the browser's shortcuts page (`chrome://extensions/shortcuts`, or Firefox's add-ons page), where it can be set to anything else.
- Search box to filter (`Enter` toggles the top match, `Ctrl+Enter` saves, `Esc` closes)
- **Unsaved ticks** (in the popup, under Closing) picks what closing the grid does with ticks you haven't saved yet (clicking outside it, the close button or `Esc`): **Save** them in the background (the default), **Discard** them, or **Ask** first. Cancel always discards. (It replaced the switch "Ask before discarding changes" in 1.5.1: `settings.js` turns a stored "on" into Ask. Before 1.3.4 asking was the default, and settings from then move to Save.)
- **Hide YouTube's Save button** (in the popup, off by default) hides YouTube's own Save button under the video, and its item in the ⋯ menu there when the window is narrow, leaving Save+. It's found by its icon in YouTube's data (PLAYLIST_ADD), not its label, so it works in every language; other ⋯ menus (on thumbnails) keep their Save. On Shorts it hides Save in the column (its icon there is BOOKMARK).
- **Save** (or `Ctrl+Enter`) closes the grid straight away and the save goes on in the background, so there's nothing to wait for. Saving also goes on in the background if you close the grid before it's done (clicking outside, the close button or `Esc`): a spinner on the Save+ button counts the playlists done (1/4, 2/4…) and turns into a check, and a short message at the bottom of the page then says what was saved, or what couldn't be. The tab has to stay open until then; leaving or reloading the page asks first.
- Create a new playlist (saves the video to it straight away)
- Follows YouTube's light/dark theme
- YouTube's own Save button is left alone unless you hide it, so it still works as a fallback

The view settings can be changed in the grid itself or in the extension's popup; the closing behaviour is in the popup (click the toolbar icon). They sync across your Chrome profile, and changes apply live, even to an open grid.

## Install

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and pick this folder
4. Reload any open YouTube tabs

After editing the code, click the reload icon on the extension's card and refresh YouTube. Chrome leaves the old code running in tabs that were already open, so the extension takes the Save+ button off those tabs; it comes back, up to date, when you refresh them.

## Donate, website and contact links

The popup's **Support the creator** (the donate page: Ko-fi and crypto), **Visit creator website** and **Contact the creator on X** buttons. They're set at the top of `popup.js`:

```js
const LINKS = {
  donate: 'https://nikma.xyz/donate/',
  website: 'https://nikma.xyz',
  contact: 'https://x.com/xnikma',
};
```

While a link is `null`, its button in the popup shows "Coming soon".

## Files

| File | What it does |
| --- | --- |
| `content.js` | The Save+ button and the grid. Runs in YouTube's page context (`"world": "MAIN"`). |
| `bridge.js` | Relays settings between `chrome.storage.sync` and `content.js`, which can't reach extension storage from the page context. Also tells `content.js` when the extension has been reloaded, updated or switched off, and passes on the keyboard shortcut. |
| `background.js` | Sends the keyboard shortcut (`commands` in `manifest.json`) to the tab. A service worker in Chrome, a background script in Firefox. |
| `settings.js` | The settings schema, shared by all three scripts |
| `popup.html/.css/.js` | The toolbar popup |
| `icons/logo.svg` | Master logo; `icons/logo-16.svg` is the pixel-aligned toolbar version. The PNGs are rendered from these. |

## Download page

`site/` is a one-page website for the extension: a looping demo video (`demo.mp4`, with `poster.webp` as its first frame), the logo (`icon.png`) and name, a short description, a download link and the install tutorial. The hub's card plays `card.mp4`, a smaller copy of the demo (see `../extensions-site/README.md`). `screenshot.webp` is a still picture of the extension; the pages don't use it. It's plain static files, so any static host can serve the folder as-is (GitHub Pages, Netlify, your own server). After changing the extension, rebuild the download, which also updates the size shown on the page:

```powershell
powershell -ExecutionPolicy Bypass -File site\make-zip.ps1
```

The zip holds everything in this folder except `site/` and `store/`. Loading the folder unpacked still works with those two in it; the extension just doesn't use their files.

The page is also linked from the hub site in `../extensions-site`, which copies it in. The install tutorial at the bottom of the page comes from `../extensions-site/install.html`: edit it there, and its `build.ps1` updates this page.

## Chrome Web Store

`make-zip.ps1` also writes the store upload, `store/*.zip`, with `manifest.json` at the top of the zip as the store requires. `store/listing.md` has the text for each tab of the store's developer dashboard, and `store/` holds the 1280x800 screenshot and the 440x280 promo tile.

Keep "YouTube" and "YT" out of the extension's name. YouTube's branding rules don't allow its name or any abbreviation of it in an app's name, which is why this is Playlist Multi-Save. The description can still say it works with YouTube.

## Firefox

The same code runs in Firefox 140 and later. `make-zip.ps1` also writes `store/playlist-multi-save-firefox.zip` for addons.mozilla.org: the store zip with Firefox's settings added to `manifest.json` (its add-on ID `playlist-multi-save@nikma.xyz`, which must never change once published, the minimum version, and the statement that it collects no data), Chrome's `minimum_chrome_version` left out, and `background.js` as a background script (`"scripts"`) rather than Chrome's service worker. The scripts call the extension API through `browser` where it exists (Firefox) and `chrome` otherwise, so nothing else differs.

To try it: in Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `manifest.json` inside the unzipped Firefox zip (Firefox removes temporary add-ons when it closes).

## How it works

`content.js` calls the same internal endpoints YouTube's Save dialog uses, signed in as you:

| What | Endpoint |
| --- | --- |
| List playlists and which ones contain the video | `youtubei/v1/playlist/get_add_to_playlist` |
| Add / remove the video | `youtubei/v1/browse/edit_playlist` |
| Create a playlist | `youtubei/v1/playlist/create` |
| Playlist covers (your Library → Playlists page) | `youtubei/v1/browse` with `FEplaylist_aggregation` |

Covers are cached in youtube.com's localStorage so they appear instantly next time, then refreshed in the background. With thumbnails switched off, they aren't fetched at all.

Right after a save, YouTube can still report the old state for a while: the playlist already moves to the top of "Recently saved to", but without its tick. So each change is also kept in youtube.com's localStorage (`ytms:recent`) for 5 minutes and shown over what YouTube sends, until YouTube agrees (`withRecentChanges()`).

The only permission is `storage` (for the settings). Nothing is sent anywhere except youtube.com.

## If it breaks

YouTube changes its internals from time to time. If the grid says it "doesn't recognise" the response, open DevTools → Console on YouTube: the raw response is logged under `[Playlist Multi-Save]`, and the parser in `parsePlaylists()` probably needs to be updated to match. If the **Save+** button goes missing, the selectors in `ensureButton()` need updating. If covers stop showing (placeholders everywhere), `collectThumbnails()` needs updating; saving still works without them. If it says YouTube didn't accept your sign-in while you are signed in, YouTube answered 401 twice (it's asked again once, after a second): the console says what there was to sign the request with, as names and yes or no, never the values. `authHeader()` follows the `Authorization` header of YouTube's own web client, so compare the two (DevTools → Network → any `youtubei` request).

## Source and license

The source is on GitHub: https://github.com/lewandowski1/Youtube-Multi-Playlist-Saver

The code is under the MIT license (see `LICENSE`). The zips that `site\make-zip.ps1` builds aren't in the repository; run the script to make them.
