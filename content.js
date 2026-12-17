// Playlist Multi-Save
// Runs in the page's MAIN world (see manifest.json) so it can read YouTube's `ytcfg`
// and call the same internal API ("InnerTube") that YouTube's own Save dialog uses.
// YouTube enforces Trusted Types, so all DOM is built with createElement/textContent, never innerHTML.
(() => {
  'use strict';
  if (window.__ytMultiSave) return;
  window.__ytMultiSave = true;

  const BTN_ID = 'ytms-btn';
  const ROOT_ID = 'ytms-root';
  const THUMBS_KEY = 'ytms:thumbs';
  const WATCH_LATER = 'WL';
  const SETTINGS = window.YTMS_SETTINGS; // from settings.js
  const ICONS = {
    grid: 'M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm13-2h2v3h3v2h-3v3h-2v-3h-3v-2h3v-3z',
    check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z',
    close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    playlist: 'M3 10h11v2H3v-2zm0-4h11v2H3V6zm0 8h7v2H3v-2zm13-1v8l6-4-6-4z',
    image: 'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
    star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
    label: 'M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16z',
    labelOutline: 'M17.63 5.84C17.27 5.33 16.67 5 16 5L5 5.01C3.9 5.01 3 5.9 3 7v10c0 1.1.9 1.99 2 1.99L16 19c.67 0 1.27-.33 1.63-.84L22 12l-4.37-6.16zM16 17H5V7h11l3.55 5L16 17z',
    up: 'M7.41 15.41 12 10.83l4.59 4.58L18 14l-6-6-6 6z',
    down: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z',
    folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
    chevron: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z',
    more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
    trash: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    starOutline: 'm22 9.24-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
  };
  // The categories' colors (settings.js COLORS), as [light theme, dark theme]: muted, so they mark
  // a group without shouting.
  const CAT_COLORS = {
    blue: ['#3b74d9', '#73a6f5'], green: ['#2e9455', '#62c98a'], amber: ['#c0841f', '#e6b45a'], red: ['#cf4f4b', '#f08a85'],
    purple: ['#8058d0', '#b394f2'], teal: ['#1f8f8b', '#57c9c3'], pink: ['#c4518a', '#ec93bf'], slate: ['#66717f', '#a3adba'],
  };
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

  // ---------- settings (chrome.storage.sync, relayed by bridge.js because MAIN world can't reach it) ----------

  const getSettings = () => {
    try {
      return SETTINGS.normalize(JSON.parse(document.documentElement.getAttribute(SETTINGS.ATTR)));
    } catch {
      return SETTINGS.normalize(null);
    }
  };

  function saveSettings(patch) {
    const next = { ...getSettings(), ...patch };
    document.documentElement.setAttribute(SETTINGS.ATTR, JSON.stringify(next)); // apply now, bridge persists it
    window.postMessage({ ytms: 'save-settings', settings: next }, location.origin);
  }

  // Changes from the popup (or another tab) arrive as attribute updates from the bridge.
  const settingsListeners = new Set();
  new MutationObserver(() => {
    const s = getSettings();
    applyPageSettings(s);
    for (const fn of settingsListeners) fn(s);
  }).observe(document.documentElement, { attributes: true, attributeFilter: [SETTINGS.ATTR] });

  // ---------- categories (chrome.storage.sync too, relayed by bridge.js through their own attribute) ----------

  const getCategories = () => {
    try {
      return SETTINGS.normalizeCategories(JSON.parse(document.documentElement.getAttribute(SETTINGS.CATS_ATTR)));
    } catch {
      return SETTINGS.normalizeCategories(null);
    }
  };

  // Applied at once; sent to the bridge a moment later, so quick changes go out as one write (sync
  // storage takes 120 writes a minute). Until then the pending copy wins over anything the bridge
  // publishes, such as the echo of an earlier save.
  let pendingCats = null;
  let saveCatsTimer = 0;
  function saveCategories(next) {
    pendingCats = SETTINGS.normalizeCategories(next);
    document.documentElement.setAttribute(SETTINGS.CATS_ATTR, JSON.stringify(pendingCats));
    clearTimeout(saveCatsTimer);
    saveCatsTimer = setTimeout(() => {
      window.postMessage({ ytms: 'save-categories', categories: pendingCats }, location.origin);
      pendingCats = null;
    }, 600);
  }

  const categoryListeners = new Set();
  new MutationObserver(() => {
    const raw = document.documentElement.getAttribute(SETTINGS.CATS_ATTR);
    if (pendingCats && raw !== JSON.stringify(pendingCats)) {
      document.documentElement.setAttribute(SETTINGS.CATS_ATTR, JSON.stringify(pendingCats));
      return;
    }
    const cats = getCategories();
    for (const fn of categoryListeners) fn(cats);
  }).observe(document.documentElement, { attributes: true, attributeFilter: [SETTINGS.CATS_ATTR] });

  // Settings for the page itself, not the dialog: hiding YouTube's own Save button.
  function applyPageSettings(s) {
    document.documentElement.classList.toggle('ytms-hide-yt-save', s.hideYtSave);
  }

  // ---------- cache (youtube.com's localStorage) ----------

  function readStore(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // storage blocked; it just won't persist
    }
  }

  // Playlist id -> cover URL, so covers show instantly next time while fresh ones load.
  let thumbCache = new Map(Object.entries(readStore(THUMBS_KEY) || {}));

  // ---------- changes YouTube may not show yet ----------
  // Right after a save, YouTube's list can lag behind: the playlist already moves to the top of
  // "Recently saved to", but for a while it's still reported without the video (or with it, after
  // a removal). So each change made here is remembered for a few minutes, per video and playlist,
  // and laid over what YouTube sends until YouTube agrees. Kept in youtube.com's localStorage, so
  // a page reload in that time doesn't bring the stale state back either.
  const RECENT_KEY = 'ytms:recent';
  const RECENT_MS = 5 * 60 * 1000;

  function recentChanges() {
    const all = readStore(RECENT_KEY) || {};
    for (const [key, change] of Object.entries(all)) if (!(Date.now() - change.at < RECENT_MS)) delete all[key];
    return all;
  }

  function rememberChange(videoId, p, created = false) {
    const all = recentChanges();
    all[`${videoId} ${p.id}`] = { at: Date.now(), inPlaylist: p.inPlaylist, ...(created && { title: p.title, privacy: p.privacy }) };
    writeStore(RECENT_KEY, all);
  }

  function withRecentChanges(videoId, list) {
    const all = recentChanges();
    const byId = new Map(list.map((p) => [p.id, p]));
    for (const [key, change] of Object.entries(all)) {
      const [video, id] = key.split(' ');
      if (video !== videoId) continue;
      const p = byId.get(id);
      if (!p) {
        // A playlist created here that YouTube doesn't list yet.
        if (change.title) {
          list.push({
            id, title: change.title, privacy: change.privacy, inPlaylist: true,
            thumb: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, pending: null, status: null,
            index: Math.min(0, ...list.map((x) => x.index)) - 1,
          });
        }
      } else if (p.inPlaylist === change.inPlaylist) {
        delete all[key]; // YouTube has caught up
      } else {
        p.inPlaylist = change.inPlaylist;
      }
    }
    writeStore(RECENT_KEY, all);
    return list;
  }

  // ---------- InnerTube ----------

  const cfg = (key) => window.ytcfg?.get?.(key) ?? window.ytcfg?.data_?.[key];

  function getCookie(name) {
    const prefix = `${name}=`;
    return document.cookie.split('; ').find((c) => c.startsWith(prefix))?.slice(prefix.length) ?? null;
  }

  async function sha1Hex(text) {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // The header YouTube's own web client sends, built the same way: per cookie variant,
  // "<label> <ts>_<SHA1 of '<user> <ts> <cookie> <origin>'>_u". The signed-in user's session id
  // (ytcfg's USER_SESSION_ID, the "_u") is part of the hash when the page has one, and left out
  // with the "_u" when it doesn't. SAPISIDHASH falls back to the 3P cookie, as YouTube's does.
  async function authHeader() {
    const ts = Math.floor(Date.now() / 1000);
    const user = cfg('USER_SESSION_ID');
    const bound = user != null;
    const parts = [];
    for (const [label, cookies] of [
      ['SAPISIDHASH', ['SAPISID', '__Secure-3PAPISID']],
      ['SAPISID1PHASH', ['__Secure-1PAPISID']],
      ['SAPISID3PHASH', ['__Secure-3PAPISID']],
    ]) {
      const value = cookies.map(getCookie).find(Boolean);
      if (!value) continue;
      const hash = await sha1Hex(`${bound ? `${user} ` : ''}${ts} ${value} ${location.origin}`);
      parts.push(`${label} ${ts}_${hash}${bound ? '_u' : ''}`);
    }
    return parts.join(' ');
  }

  async function innertube(path, body) {
    let { res, json, sent } = await request(path, body);
    // 401: YouTube didn't accept the request as signed in, so it did nothing with it. Ask once
    // more with a fresh signature, since the session can have been renewed meanwhile.
    if (res.status === 401) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      ({ res, json, sent } = await request(path, body));
    }
    if (res.status === 401) {
      // What was there to sign with, as yes or no only: never the values.
      console.warn('[Playlist Multi-Save] YouTube answered 401 twice:', path, sent);
      throw new Error("YouTube didn't accept your sign-in. Reload the page, or sign in to YouTube again if that doesn't help.");
    }
    if (!res.ok) throw new Error(json?.error?.message || `HTTP ${res.status}`);
    return json ?? {};
  }

  async function request(path, body) {
    const context = cfg('INNERTUBE_CONTEXT');
    if (!context) throw new Error('YouTube is not ready yet, try reloading the page');

    const headers = {
      'Content-Type': 'application/json',
      'X-Origin': location.origin,
      'X-Goog-AuthUser': String(cfg('SESSION_INDEX') ?? 0),
      'X-Youtube-Client-Name': String(cfg('INNERTUBE_CONTEXT_CLIENT_NAME') ?? 1),
      'X-Youtube-Client-Version': String(cfg('INNERTUBE_CLIENT_VERSION') ?? context.client?.clientVersion ?? ''),
    };
    const auth = await authHeader();
    if (auth) headers.Authorization = auth;
    const pageId = cfg('DELEGATED_SESSION_ID'); // set when acting as a brand account
    if (pageId) headers['X-Goog-PageId'] = pageId;
    const visitor = cfg('VISITOR_DATA');
    if (visitor) headers['X-Goog-Visitor-Id'] = visitor;

    const key = cfg('INNERTUBE_API_KEY');
    const url = `/youtubei/v1/${path}?prettyPrint=false${key ? `&key=${encodeURIComponent(key)}` : ''}`;
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ context, ...body }),
    });
    let json = null;
    try {
      json = await res.json();
    } catch {
      // empty or non-JSON body
    }
    const sent = {
      signature: Boolean(auth),
      userSession: cfg('USER_SESSION_ID') != null,
      brandAccount: Boolean(pageId),
      loggedIn: cfg('LOGGED_IN') ?? 'unknown',
      cookies: ['SAPISID', '__Secure-1PAPISID', '__Secure-3PAPISID'].filter((name) => getCookie(name)),
    };
    return { res, json, sent };
  }

  // ---------- parsing the get_add_to_playlist response ----------
  // YouTube has served two shapes: the classic `playlistAddToOptionRenderer` list, and newer
  // `toggleableListItemViewModel` / `listItemViewModel` items. Both are handled; the newer one
  // is read defensively because its exact layout isn't documented anywhere.

  // Depth-first walk; returning false from `visit` skips that node's children.
  function walk(node, visit) {
    if (!node || typeof node !== 'object') return;
    if (visit(node) === false) return;
    for (const child of Array.isArray(node) ? node : Object.values(node)) walk(child, visit);
  }

  function findNode(root, pred) {
    let hit = null;
    walk(root, (n) => {
      if (hit) return false;
      if (!pred(n)) return undefined;
      hit = n;
      return false;
    });
    return hit;
  }

  // First image under `node`, at a size that stays sharp in an 80×45 slot on hi-DPI screens.
  function pickImage(node) {
    const hasUrl = (list) => Array.isArray(list) && list.some((s) => s?.url);
    const holder = findNode(node, (n) => hasUrl(n.sources) || hasUrl(n.thumbnails));
    if (!holder) return null;
    const list = (hasUrl(holder.sources) ? holder.sources : holder.thumbnails)
      .filter((s) => s?.url)
      .sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
    const { url } = list.find((s) => (s.width ?? 0) >= 160) ?? list[list.length - 1];
    return url.startsWith('//') ? `https:${url}` : url;
  }

  function textOf(t) {
    if (!t) return '';
    if (typeof t === 'string') return t;
    return t.simpleText ?? t.content ?? t.runs?.map((r) => r.text).join('') ?? '';
  }

  function privacyLabel(value) {
    const v = String(value || '').replace(/^PRIVACY_/, '').toLowerCase();
    return ['private', 'public', 'unlisted'].includes(v) ? v[0].toUpperCase() + v.slice(1) : '';
  }

  const isAddEdit = (ep) => ep?.actions?.some((a) => a.action === 'ACTION_ADD_VIDEO');
  const isRemoveEdit = (ep) => ep?.actions?.some((a) => a.action?.startsWith('ACTION_REMOVE_VIDEO'));

  function fromLegacy(r) {
    return {
      id: r.playlistId,
      title: textOf(r.title) || r.playlistId,
      privacy: privacyLabel(r.privacy || r.privacyIcon?.iconType),
      inPlaylist: r.containsSelectedVideos === 'ALL',
      thumb: null, // this format has no covers; they come from fetchThumbnails()
      addEndpoint: r.addToPlaylistServiceEndpoint?.playlistEditEndpoint,
      removeEndpoint: r.removeFromPlaylistServiceEndpoint?.playlistEditEndpoint,
    };
  }

  function fromViewModel(vm) {
    const edits = [];
    let title = '';
    let subtitle = '';
    let flag;
    walk(vm, (n) => {
      if (n.playlistEditEndpoint) edits.push(n.playlistEditEndpoint);
      if (!title && n.title) title = textOf(n.title);
      if (!subtitle && n.subtitle) subtitle = textOf(n.subtitle);
      if (flag === undefined) {
        flag = [n.isToggled, n.isSelected, n.toggled, n.selected].find((v) => typeof v === 'boolean');
      }
    });
    const id = edits.find((e) => e.playlistId)?.playlistId;
    if (!id) return null; // e.g. the "New playlist" row
    return {
      id,
      title: title || id,
      privacy: privacyLabel(subtitle) || subtitle,
      // No explicit flag: the first action offered tells us the current state.
      inPlaylist: flag ?? isRemoveEdit(edits[0]),
      thumb: pickImage(vm),
      addEndpoint: edits.find(isAddEdit),
      removeEndpoint: edits.find(isRemoveEdit),
    };
  }

  function parsePlaylists(json) {
    const byId = new Map();
    walk(json, (n) => {
      let p;
      if (n.playlistAddToOptionRenderer) p = fromLegacy(n.playlistAddToOptionRenderer);
      else if (n.toggleableListItemViewModel) p = fromViewModel(n.toggleableListItemViewModel);
      else if (n.listItemViewModel) p = fromViewModel(n.listItemViewModel);
      else return undefined;
      if (p?.id && !byId.has(p.id)) byId.set(p.id, { ...p, index: byId.size, pending: null, status: null });
      return false;
    });
    return [...byId.values()];
  }

  // ---------- API ----------

  async function fetchPlaylists(videoId) {
    if (cfg('LOGGED_IN') === false) throw new Error('you need to be signed in to YouTube');
    const json = await innertube('playlist/get_add_to_playlist', { videoIds: [videoId], excludeWatchLater: false });
    const list = parsePlaylists(json);
    if (!list.length) {
      console.warn('[Playlist Multi-Save] No playlists found in response:', json);
      throw new Error("YouTube answered in a format this extension doesn't recognise (response logged to the console)");
    }
    return list;
  }

  async function editPlaylist(p, videoId, add) {
    // Prefer the exact endpoint YouTube handed us; fall back to building it.
    const ep = (add ? p.addEndpoint : p.removeEndpoint) ?? {
      playlistId: p.id,
      actions: [
        add
          ? { action: 'ACTION_ADD_VIDEO', addedVideoId: videoId }
          : { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: videoId },
      ],
    };
    const json = await innertube('browse/edit_playlist', {
      playlistId: ep.playlistId ?? p.id,
      actions: ep.actions,
      ...(ep.params && { params: ep.params }),
    });
    if (json.status && json.status !== 'STATUS_SUCCEEDED') throw new Error(json.status.replace(/^STATUS_/, '').toLowerCase());
  }

  // The Save dialog's data has no playlist covers, so read them from the library's
  // Playlists page (youtube.com/feed/playlists), following its "load more" pages.
  async function fetchThumbnails() {
    const thumbs = new Map();
    const seen = new Set();
    let json = await innertube('browse', { browseId: 'FEplaylist_aggregation' });
    for (let page = 0; json && page < 30; page++) {
      collectThumbnails(json, thumbs);
      const token = findContinuation(json);
      if (!token || seen.has(token)) break;
      seen.add(token);
      json = await innertube('browse', { continuation: token });
    }
    return thumbs;
  }

  function collectThumbnails(json, out) {
    walk(json, (n) => {
      const lockup = n.lockupViewModel;
      const renderer = n.gridPlaylistRenderer ?? n.playlistRenderer;
      const id = lockup?.contentId ?? renderer?.playlistId;
      if (!id) return undefined;
      const url = pickImage(lockup ? lockup.contentImage ?? lockup : renderer.thumbnailRenderer ?? renderer.thumbnail ?? renderer);
      if (url) out.set(id.replace(/^VL(?=..)/, ''), url);
      return false;
    });
  }

  // Only "load more" items count; sort chips etc. also carry continuation tokens.
  function findContinuation(json) {
    const item = findNode(json, (n) => n.continuationItemRenderer || n.nextContinuationData);
    if (!item) return null;
    if (item.nextContinuationData) return item.nextContinuationData.continuation ?? null;
    return findNode(item.continuationItemRenderer, (n) => n.continuationCommand?.token)?.continuationCommand.token ?? null;
  }

  async function createPlaylist(title, privacyStatus, videoId) {
    const json = await innertube('playlist/create', { title, privacyStatus, videoIds: [videoId] });
    if (!json.playlistId) throw new Error('YouTube did not return the new playlist');
    return json.playlistId;
  }

  // ---------- DOM helpers ----------

  function h(tag, props = {}, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value == null || value === false) continue;
      if (key === 'class') el.className = value;
      else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value === true ? '' : value);
    }
    el.append(...children.flat().filter((c) => c != null && c !== false));
    return el;
  }

  function icon(d) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }

  // A spinning ring in the text colour. Buttons show theirs while they're working (.is-busy),
  // tiles while their playlist is being changed.
  const spinner = () => h('span', { class: 'ytms-spinner', 'aria-hidden': 'true' });

  function toast(text, { ms = 3500 } = {}) {
    let el = document.getElementById('ytms-toast');
    if (!el) {
      el = h('div', { id: 'ytms-toast', role: 'status' });
      document.body.append(el);
    }
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove('show'), ms);
  }

  // The saves running right now, by video: { done, total } (the dialog's own progress). Closing the
  // dialog doesn't stop a save: it carries on in the background, with a ring on the Save+ button
  // that fills as each playlist is done, then a check. Leaving or reloading the page would stop
  // it, so the browser asks first while one is running.
  const saving = new Map();
  addEventListener('beforeunload', (e) => {
    if (!saving.size) return;
    e.preventDefault();
    e.returnValue = '';
  });

  let savedTimer = 0;
  // Shows the saves' progress on the Save+ button; "saved" also shows a check for a moment.
  function showSaving(finished) {
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;
    let done = 0;
    let total = 0;
    for (const p of saving.values()) {
      done += p.done;
      total += p.total;
    }
    const busy = total > 0;
    btn.classList.toggle('is-saving', busy);
    const count = btn.querySelector('.ytms-count');
    if (count && busy) {
      count.textContent = `${done}/${total}`;
      count.classList.toggle('is-long', total >= 10);
    }
    const label = busy ? `Saving to playlists… ${done} of ${total}` : 'Save to multiple playlists';
    if (btn.title !== label) {
      btn.title = label;
      btn.setAttribute('aria-label', label);
    }
    if (finished === 'saved' && !busy) {
      btn.classList.add('is-saved');
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => btn.classList.remove('is-saved'), 1800);
    }
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  function describeChanges(added, removed) {
    const text = [added && `added to ${plural(added, 'playlist')}`, removed && `removed from ${plural(removed, 'playlist')}`]
      .filter(Boolean)
      .join(', ');
    return text[0].toUpperCase() + text.slice(1);
  }

  async function runPool(items, limit, fn) {
    const queue = [...items];
    const worker = async () => {
      while (queue.length) await fn(queue.shift());
    };
    await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, worker));
  }

  function sortPlaylists(list, sort, favorites) {
    const cmp =
      sort === 'az' ? (a, b) => collator.compare(a.title, b.title)
      : sort === 'za' ? (a, b) => collator.compare(b.title, a.title)
      : (a, b) => a.index - b.index; // YouTube's own order: most recently saved-to first
    // Starred playlists go first, then Watch Later, like in YouTube's dialog, then the rest. Each
    // group keeps the chosen order.
    const fav = new Set(favorites);
    return [...list].sort((a, b) => fav.has(b.id) - fav.has(a.id) || (b.id === WATCH_LATER) - (a.id === WATCH_LATER) || cmp(a, b));
  }

  function currentVideoId() {
    if (location.pathname === '/watch') return new URLSearchParams(location.search).get('v');
    return location.pathname.match(/^\/shorts\/([\w-]{11})/)?.[1] ?? null;
  }

  function currentVideoTitle() {
    // Only on a watch page: YouTube keeps the last one around, hidden, when you go on to Shorts.
    const el = location.pathname === '/watch' ? document.querySelector('ytd-watch-metadata #title h1') : null;
    return el?.textContent.trim() || document.title.replace(/^\(\d+\) /, '').replace(/ - YouTube$/, '');
  }

  // Our own dark-mode switch (html.ytms-dark), since YouTube's theme hooks keep changing:
  // trust <html dark> when present, otherwise look at the page's actual background colour.
  function syncTheme() {
    document.documentElement.classList.toggle('ytms-dark', isDarkTheme());
  }

  function isDarkTheme() {
    if (document.documentElement.hasAttribute('dark')) return true;
    for (const el of [document.querySelector('ytd-app'), document.body]) {
      if (!el) continue;
      const [r, g, b, a = 1] = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      if (r !== undefined && a > 0) return 0.299 * r + 0.587 * g + 0.114 * b < 128;
    }
    return false;
  }

  // ---------- the dialog ----------

  // The open dialog's requestClose, so the keyboard shortcut can close what it opened.
  let closeOpenModal = null;

  function toggleModal() {
    if (closeOpenModal) closeOpenModal();
    else openModal();
  }

  function openModal() {
    const videoId = currentVideoId();
    if (!videoId) {
      toast('Open a video first');
      return;
    }
    if (document.getElementById(ROOT_ID)) return;
    if (saving.has(videoId)) {
      toast('Still saving your last changes to this video, one moment…');
      return;
    }
    syncTheme();

    const state = {
      playlists: [],
      query: '',
      settings: null, // set by applySettings()
      loaded: false,
      busy: false,
      background: false, // closed while saving: the save goes on, shown at the bottom of the page
      needCovers: false, // the dialog data lacked covers, so fetch them from the library
      coversRequested: false,
    };
    const prevFocus = document.activeElement;

    const desired = (p) => (p.pending ? p.pending === 'add' : p.inPlaylist);
    const pendingCount = () => state.playlists.filter((p) => p.pending).length;

    // header
    const search = h('input', {
      class: 'ytms-field ytms-grow',
      type: 'search',
      placeholder: 'Search playlists…',
      'aria-label': 'Search playlists',
      autocomplete: 'off',
      oninput: () => {
        state.query = search.value.trim().toLowerCase();
        if (state.loaded) layout();
      },
    });
    // View controls only save; applySettings() reacts, same as for changes made in the popup.
    const settingSelect = (label, key, format) => {
      const el = h(
        'select',
        { class: 'ytms-field', 'aria-label': label, onchange: () => saveSettings({ [key]: el.value }) },
        SETTINGS.OPTIONS[key].map(([value, text]) => h('option', { value }, format(value, text))),
      );
      return el;
    };
    const sortSelect = settingSelect('Sort playlists', 'sort', (v, text) => text);
    const columnsSelect = settingSelect('Columns', 'columns', (v) => (v === 'auto' ? 'Auto columns' : `${v} columns`));
    const sizeSelect = settingSelect('Card size', 'size', (v, text) => `${text} cards`);
    const thumbsToggle = h(
      'button',
      { class: 'ytms-btn ytms-toggle', type: 'button', onclick: () => saveSettings({ thumbnails: !state.settings.thumbnails }) },
      icon(ICONS.image),
      'Thumbnails',
    );
    const starToggle = h(
      'button',
      { class: 'ytms-btn ytms-toggle', type: 'button', onclick: () => saveSettings({ pinStarred: !state.settings.pinStarred }) },
      icon(ICONS.star),
      'Starred first',
    );
    const groupToggle = h(
      'button',
      { class: 'ytms-btn ytms-toggle', type: 'button', onclick: () => saveSettings({ groupByCategory: !state.settings.groupByCategory }) },
      icon(ICONS.label),
      'Categories',
    );
    // The tag and color menus: one at a time, positioned next to the button that opened it.
    const menu = h('div', { class: 'ytms-menu', role: 'menu', hidden: true });

    const createName = h('input', {
      class: 'ytms-field ytms-grow',
      placeholder: 'New playlist name',
      'aria-label': 'New playlist name',
      maxlength: '150',
      autocomplete: 'off',
    });
    const createPrivacy = h(
      'select',
      { class: 'ytms-field', 'aria-label': 'New playlist visibility' },
      ['PRIVATE', 'UNLISTED', 'PUBLIC'].map((v) => h('option', { value: v }, privacyLabel(v))),
    );
    const createLabel = h('span', {}, 'Create & save');
    const createGo = h('button', { class: 'ytms-btn ytms-primary', type: 'button', onclick: () => doCreate() }, spinner(), createLabel);
    const createError = h('div', { class: 'ytms-create-error', hidden: true });
    const createRow = h(
      'div',
      { class: 'ytms-create', hidden: true },
      h('div', { class: 'ytms-row' }, createName, createPrivacy, createGo,
        h('button', { class: 'ytms-btn', type: 'button', onclick: () => hideCreate() }, 'Cancel')),
      createError,
    );

    // body
    const grid = h('div', { class: 'ytms-grid', role: 'group', 'aria-label': 'Playlists' });
    const message = h('div', { class: 'ytms-message is-loading' }, 'Loading your playlists…');

    // footer
    const counts = h('span', { class: 'ytms-counts' });
    const summary = h('span', { class: 'ytms-summary', 'aria-live': 'polite' });
    const saveLabel = h('span', {}, 'Save');
    const saveBtn = h('button', { class: 'ytms-btn ytms-primary', type: 'button', disabled: true, onclick: () => save() }, spinner(), saveLabel);
    const cancelBtn = h('button', { class: 'ytms-btn', type: 'button', onclick: () => close() }, 'Cancel');
    const newBtn = h('button', { class: 'ytms-btn', type: 'button', disabled: true, onclick: () => showCreate() }, icon(ICONS.plus), 'New playlist');
    // While saving: a bar along the top of the footer that fills as each change is done.
    const progressFill = h('span');
    const progress = h('div', { class: 'ytms-progress', role: 'progressbar', 'aria-label': 'Saving', 'aria-valuemin': '0', hidden: true }, progressFill);

    const dialog = h(
      'div',
      { class: 'ytms-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ytms-heading' },
      h(
        'div',
        { class: 'ytms-head' },
        h('div', { class: 'ytms-row' },
          h('h2', { id: 'ytms-heading' }, 'Save to playlists'),
          h('button', { class: 'ytms-btn ytms-icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => requestClose() }, icon(ICONS.close))),
        h('div', { class: 'ytms-video' }, currentVideoTitle()),
        h('div', { class: 'ytms-row' }, search, sortSelect, columnsSelect, sizeSelect, thumbsToggle, starToggle, groupToggle),
        createRow,
      ),
      h('div', { class: 'ytms-body' }, message, grid),
      h(
        'div',
        { class: 'ytms-foot' },
        progress,
        newBtn,
        counts,
        h('span', { class: 'ytms-hint' }, 'Enter toggles the top match · Ctrl+Enter saves'),
        h('span', { class: 'ytms-spacer' }),
        summary,
        cancelBtn,
        saveBtn,
      ),
    );

    // Focusable, so that a click on an empty part of it keeps the keyboard here: otherwise the next
    // arrow key would go to YouTube, and on Shorts swipe to another video behind the grid.
    const root = h('div', { id: ROOT_ID, tabindex: '-1' }, dialog, menu);
    // Close on backdrop press (mousedown, so a drag that ends outside the dialog doesn't close it).
    root.addEventListener('mousedown', (e) => {
      if (!menu.hidden && !menu.contains(e.target)) {
        if (!menuAnchor?.contains(e.target)) closeMenu();
        if (e.target === root) return;
      }
      if (e.target === root) requestClose();
    });
    // Keep YouTube's hotkeys (k, j, l, f, m, space, numbers…) from firing while the dialog has focus.
    root.addEventListener('keydown', onKey);
    root.addEventListener('keyup', (e) => e.stopPropagation());
    root.addEventListener('keypress', (e) => e.stopPropagation());

    state.cats = getCategories();
    applySettings(getSettings());
    settingsListeners.add(applySettings);
    categoryListeners.add(applyCategories);
    closeOpenModal = () => requestClose();
    document.body.append(root);
    document.documentElement.classList.add('ytms-lock');
    search.focus();

    fetchPlaylists(videoId).then(
      (list) => {
        if (!root.isConnected) return;
        message.classList.remove('is-loading');
        state.playlists = withRecentChanges(videoId, list);
        state.loaded = true;
        state.needCovers = list.some((p) => !p.thumb);
        for (const p of list) makeTile(p);
        layout();
        updateFooter();
        if (state.settings.thumbnails) loadCovers();
      },
      (err) => {
        if (!root.isConnected) return;
        message.classList.remove('is-loading');
        message.textContent = `Couldn't load your playlists: ${err.message}`;
        message.classList.add('is-error');
      },
    );

    function makeTile(p) {
      p.metaEl = h('span', { class: 'ytms-tile-meta' });
      p.catEl = h('span', { class: 'ytms-tile-cat', hidden: true });
      p.imgEl = h('img', {
        alt: '',
        loading: 'lazy',
        decoding: 'async',
        onload: () => p.imgEl.classList.add('is-loaded'),
        onerror: () => p.imgEl.classList.remove('is-loaded'),
      });
      if (p.thumb) p.imgEl.src = p.thumb;
      p.tile = h(
        'button',
        { class: 'ytms-tile', type: 'button', role: 'checkbox', title: p.title, onclick: () => toggle(p) },
        h('span', { class: 'ytms-thumb' }, icon(ICONS.playlist), p.imgEl, h('span', { class: 'ytms-check' }, icon(ICONS.check)), spinner()),
        h('span', { class: 'ytms-tile-text' }, h('span', { class: 'ytms-tile-title' }, p.title), p.metaEl, p.catEl),
      );
      // The star sits in the tile's top-right corner, beside the tile rather than in it (a button
      // can't hold another button). It shows on hover, and stays on once the playlist is starred.
      const outline = icon(ICONS.starOutline);
      outline.classList.add('ytms-i-off');
      const filled = icon(ICONS.star);
      filled.classList.add('ytms-i-on');
      p.starEl = h('button', { class: 'ytms-star', type: 'button', onclick: () => toggleFavorite(p) }, outline, filled);
      // The tag, in the bottom-right corner, picks the playlist's category (shown on hover too).
      p.tagEl = h('button', { class: 'ytms-tag', type: 'button', 'aria-haspopup': 'menu', onclick: () => openCategoryMenu(p) }, icon(ICONS.labelOutline));
      p.el = h('div', { class: 'ytms-cell' }, p.tile, p.starEl, p.tagEl);
      updateTile(p);
      updateStar(p);
      updateCategory(p, false);
    }

    const isFavorite = (p) => state.settings.favorites.includes(p.id);

    function updateStar(p) {
      const on = isFavorite(p);
      p.starEl.classList.toggle('is-on', on);
      p.starEl.setAttribute('aria-pressed', String(on));
      const label = on ? `Unstar “${p.title}”` : `Star “${p.title}” to keep it at the top`;
      p.starEl.title = on ? 'Starred. Click to unstar' : 'Star: keep it at the top';
      p.starEl.setAttribute('aria-label', label);
    }

    // Saved like the other settings; applySettings() then moves the tile, here and in other tabs.
    function toggleFavorite(p) {
      const favorites = state.settings.favorites.filter((id) => id !== p.id);
      if (!isFavorite(p)) {
        if (favorites.length >= SETTINGS.MAX_FAVORITES) {
          toast(`You can star up to ${SETTINGS.MAX_FAVORITES} playlists`);
          return;
        }
        favorites.unshift(p.id);
      }
      saveSettings({ favorites });
      p.starEl.focus({ preventScroll: true });
    }

    function applySettings(s) {
      const was = state.settings;
      const resort = s.sort !== was?.sort || String(s.favorites) !== String(was?.favorites)
        || s.pinStarred !== was?.pinStarred || s.groupByCategory !== was?.groupByCategory || s.categoryStyle !== was?.categoryStyle;
      state.settings = s;
      sortSelect.value = s.sort;
      columnsSelect.value = s.columns;
      sizeSelect.value = s.size;
      thumbsToggle.setAttribute('aria-pressed', String(s.thumbnails));
      thumbsToggle.title = s.thumbnails ? 'Hide playlist thumbnails' : 'Show playlist thumbnails';
      starToggle.setAttribute('aria-pressed', String(s.pinStarred));
      starToggle.title = s.pinStarred ? 'Starred playlists come first. Click to sort them with the rest' : 'Put starred playlists first';
      groupToggle.setAttribute('aria-pressed', String(s.groupByCategory));
      groupToggle.title = s.groupByCategory ? 'Playlists are grouped by category. Click to show one list' : 'Group playlists by category';
      dialog.dataset.size = s.size;
      dialog.dataset.columns = s.columns;
      dialog.style.setProperty('--cols', s.columns === 'auto' ? '' : s.columns);
      dialog.classList.toggle('no-thumbs', !s.thumbnails);
      if (!state.loaded) return;
      if (resort) {
        for (const p of state.playlists) updateStar(p);
        layout();
      }
      if (s.thumbnails) loadCovers();
    }

    // Covers load only while thumbnails are switched on, and at most once per dialog.
    function loadCovers() {
      if (state.coversRequested) return;
      state.coversRequested = true;
      showThumbs(thumbCache);
      if (!state.needCovers) return;
      fetchThumbnails().then(
        (thumbs) => {
          if (!thumbs.size) return;
          thumbCache = thumbs;
          writeStore(THUMBS_KEY, Object.fromEntries(thumbs));
          if (root.isConnected) showThumbs(thumbs);
        },
        (err) => console.debug('[Playlist Multi-Save] Could not load playlist covers:', err),
      );
    }

    function showThumbs(thumbs) {
      for (const p of state.playlists) {
        const url = thumbs.get(p.id);
        if (url && url !== p.thumb) {
          p.thumb = url;
          p.imgEl.src = url;
        }
      }
    }

    function updateTile(p) {
      const on = desired(p);
      const el = p.tile;
      el.setAttribute('aria-checked', String(on));
      el.classList.toggle('is-on', on);
      el.classList.toggle('will-add', p.pending === 'add');
      el.classList.toggle('will-remove', p.pending === 'remove');
      // While saving, each change is queued (waiting for its turn), busy (being sent) or done.
      el.classList.toggle('is-queued', p.status === 'queued');
      el.classList.toggle('is-busy', p.status === 'busy');
      el.classList.toggle('is-done', p.status === 'done');
      el.classList.toggle('is-error', p.status === 'error');
      el.disabled = state.busy;
      const meta =
        p.status === 'queued' ? 'Waiting…'
        : p.status === 'busy' ? (p.pending === 'add' ? 'Adding…' : 'Removing…')
        : p.status === 'done' ? (p.inPlaylist ? 'Added' : 'Removed')
        : p.status === 'error' ? `Failed: ${p.error}`
        : p.pending === 'add' ? 'Will be added'
        : p.pending === 'remove' ? 'Will be removed'
        : p.privacy;
      p.metaEl.textContent = meta;
      p.metaEl.hidden = !meta;
    }

    function toggle(p) {
      if (state.busy) return;
      p.pending = p.pending ? null : p.inPlaylist ? 'remove' : 'add';
      if (p.status === 'error') p.status = null;
      updateTile(p);
      updateFooter();
      updateFolders();
    }

    // ---------- categories in the grid ----------
    // With "Categories" on (and categories made), the grid shows: Starred (when "Starred first" is on),
    // then each category in the user's order, then Other. Every group keeps the chosen sort, so with
    // "Recently saved to" the playlist used last comes first in its group. Starred playlists show only
    // under Starred, with their category's color and name.

    const catOf = (p) => state.cats.list.find((c) => c.id === state.cats.of[p.id]) ?? null;

    function applyCategories(cats) {
      state.cats = cats;
      if (state.loaded) layout();
    }

    function updateCategory(p, underItsHeading, inFolder = false) {
      const c = catOf(p);
      p.el.className = c ? `ytms-cell has-cat cat-${c.color}${inFolder ? ' in-folder' : ''}` : 'ytms-cell';
      p.catEl.textContent = c && !underItsHeading ? c.name : '';
      p.catEl.hidden = !p.catEl.textContent;
      p.tagEl.classList.toggle('is-on', Boolean(c));
      p.tagEl.title = c ? `Category: ${c.name}` : 'Add to a category';
      p.tagEl.setAttribute('aria-label', c ? `Category of “${p.title}”: ${c.name}` : `Add “${p.title}” to a category`);
    }

    function groupsFor(list) {
      const s = state.settings;
      if (!s.groupByCategory || !state.cats.list.length) return [{ key: null, items: list }];
      const starred = new Set(s.pinStarred ? s.favorites : []);
      const groups = [{ key: 'starred', title: 'Starred', items: [] }];
      const byCat = new Map();
      for (const c of state.cats.list) {
        const g = { key: c.id, cat: c, items: [] };
        byCat.set(c.id, g);
        groups.push(g);
      }
      const other = { key: 'other', title: 'Other', items: [] };
      groups.push(other);
      for (const p of list) {
        const g = byCat.get(catOf(p)?.id);
        if (g) g.members = (g.members ?? 0) + 1; // starred ones too
        (starred.has(p.id) ? groups[0] : g ?? other).items.push(p);
      }
      return groups;
    }

    function layout() {
      const s = state.settings;
      const list = sortPlaylists(state.playlists, s.sort, s.pinStarred ? s.favorites : []);
      const focused = grid.contains(document.activeElement) ? document.activeElement : null;
      const nodes = [];
      let shown = 0;
      folders.clear();
      if (s.groupByCategory && state.cats.list.length && s.categoryStyle === 'folders') {
        shown = layoutFolders(list, nodes);
      } else for (const g of groupsFor(list)) {
        let visible = 0;
        for (const p of g.items) {
          p.el.hidden = Boolean(state.query) && !p.title.toLowerCase().includes(state.query);
          if (!p.el.hidden) visible++;
          updateCategory(p, Boolean(g.cat));
        }
        shown += visible;
        g.count = state.query ? visible : g.items.length; // while searching: the matches
        if (g.key) {
          const head = groupHeader(g);
          // A group with nothing to show is hidden, such as a category whose playlists are all starred.
          // Only a category with no playlists at all stays, saying how to fill it, so it can still be
          // renamed or deleted.
          head.hidden = state.query ? !visible : !g.items.length && !(g.cat && !g.members);
          nodes.push(head);
        }
        nodes.push(...g.items.map((p) => p.el));
      }
      grid.replaceChildren(...nodes);
      updateFolders();
      if (focused?.isConnected) focused.focus({ preventScroll: true });
      message.hidden = shown > 0;
      if (!shown) message.textContent = `No playlists match “${search.value.trim()}”`;
    }

    // ---------- categories as folders ----------
    // "Categories as: Folders" in the popup. The grid shows the starred playlists, then a folder card per
    // category (in the user's order), then the playlists without one. A folder opens in place: its
    // playlists follow its card, tinted in its color. Which folders are open is remembered on this
    // computer (youtube.com's localStorage). While searching, folders with matches open by themselves.
    const OPEN_KEY = 'ytms:open-folders';
    const folders = new Map(); // category id -> { meta, card, items }

    function layoutFolders(list, nodes) {
      const starred = new Set(state.settings.pinStarred ? state.settings.favorites : []);
      const open = new Set(readStore(OPEN_KEY) || []);
      const matches = (p) => !state.query || p.title.toLowerCase().includes(state.query);
      const inside = new Map(state.cats.list.map((c) => [c.id, []]));
      const members = new Map();
      const top = [];
      const rest = [];
      for (const p of list) {
        const c = catOf(p);
        if (c) members.set(c.id, (members.get(c.id) ?? 0) + 1);
        if (starred.has(p.id)) top.push(p);
        else if (c) inside.get(c.id).push(p);
        else rest.push(p);
      }
      let shown = 0;
      const loose = (p) => {
        p.el.hidden = !matches(p);
        if (!p.el.hidden) shown++;
        updateCategory(p, false);
        nodes.push(p.el);
      };
      top.forEach(loose);
      for (const c of state.cats.list) {
        const items = inside.get(c.id);
        const found = items.filter(matches);
        const isOpen = state.query ? found.length > 0 : open.has(c.id);
        const card = folderCard(c, items, isOpen);
        // Hidden like a heading would be: no matches, or all its playlists starred. A category with
        // no playlists at all stays, so it can still be renamed or deleted.
        card.hidden = state.query ? !found.length : !items.length && Boolean(members.get(c.id));
        nodes.push(card);
        for (const p of items) {
          p.el.hidden = !isOpen || !matches(p);
          if (!p.el.hidden) shown++;
          updateCategory(p, true, true);
          nodes.push(p.el);
        }
      }
      rest.forEach(loose);
      return shown || nodes.some((n) => !n.hidden && n.matches('.ytms-folder-cell')) ? Math.max(shown, 1) : 0;
    }

    function folderCard(c, items, isOpen) {
      const meta = h('span', { class: 'ytms-tile-meta' });
      const chevron = icon(ICONS.chevron);
      chevron.classList.add('ytms-chevron');
      const more = h('button', {
        class: 'ytms-folder-more', type: 'button', title: 'Category options', 'aria-label': `Options for ${c.name}`, 'aria-haspopup': 'menu',
        onclick: (e) => openFolderMenu(c, e.currentTarget),
      }, icon(ICONS.more));
      const card = h('div', { class: `ytms-folder-cell cat-${c.color}` },
        h('button', {
          class: `ytms-tile ytms-folder${isOpen ? ' is-open' : ''}`, type: 'button', 'aria-expanded': String(isOpen),
          title: isOpen ? `Close ${c.name}` : `Open ${c.name}`, onclick: () => toggleFolder(c.id),
        },
        h('span', { class: 'ytms-thumb ytms-folder-icon' }, icon(ICONS.folder)),
        h('span', { class: 'ytms-tile-text' }, h('span', { class: 'ytms-tile-title' }, c.name), meta),
        chevron),
        more);
      folders.set(c.id, { meta, card, items });
      return card;
    }

    // A folder's line: how many playlists, how many the video is in (ticks included), and a mark when
    // a tick inside it hasn't been saved yet.
    function updateFolders() {
      for (const { meta, card, items } of folders.values()) {
        const saved = items.filter(desired).length;
        meta.textContent = items.length ? `${plural(items.length, 'playlist')}${saved ? ` · saved in ${saved}` : ''}` : 'Empty: add playlists with the tag in their corner';
        card.firstChild.classList.toggle('has-changes', items.some((p) => p.pending));
      }
    }

    function toggleFolder(id) {
      const open = new Set(readStore(OPEN_KEY) || []);
      if (open.has(id)) open.delete(id);
      else open.add(id);
      writeStore(OPEN_KEY, [...open]);
      layout();
    }

    function openFolderMenu(c, anchor) {
      const i = state.cats.list.findIndex((x) => x.id === c.id);
      const last = state.cats.list.length - 1;
      const action = (label, onpick, disabled = false) => h('button', {
        class: 'ytms-menu-item', type: 'button', role: 'menuitem', disabled,
        onclick: () => {
          closeMenu(true);
          onpick();
        },
      }, h('span', { class: 'ytms-menu-label' }, label));
      const swatches = SETTINGS.COLORS.map((color) => h('button', {
        class: `ytms-swatch cat-${color}`, type: 'button', role: 'menuitemradio', 'aria-checked': String(color === c.color),
        'aria-label': color, title: color[0].toUpperCase() + color.slice(1),
        onclick: () => {
          closeMenu(true);
          withCats({ list: state.cats.list.map((x) => (x.id === c.id ? { ...x, color } : x)) });
        },
      }));
      const rename = h('button', {
        class: 'ytms-menu-item', type: 'button', role: 'menuitem',
        onclick: () => {
          const input = h('input', { class: 'ytms-field', value: c.name, maxlength: String(SETTINGS.MAX_NAME), 'aria-label': 'Category name' });
          input.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const name = input.value.replace(/\s+/g, ' ').trim();
            closeMenu(true);
            if (name && name !== c.name) withCats({ list: state.cats.list.map((x) => (x.id === c.id ? { ...x, name } : x)) });
          });
          showMenu(anchor, [h('div', { class: 'ytms-menu-title' }, 'Rename'), input], false);
          input.focus();
          input.select();
        },
      }, h('span', { class: 'ytms-menu-label' }, 'Rename…'));
      showMenu(anchor, [
        h('div', { class: 'ytms-menu-title' }, c.name),
        h('div', { class: 'ytms-swatches' }, swatches),
        h('div', { class: 'ytms-menu-sep' }),
        rename,
        action('Move earlier', () => moveCategory(c, -1), i === 0),
        action('Move later', () => moveCategory(c, 1), i === last),
        action('Delete category', () => deleteCategory(c)),
      ]);
    }

    // A heading per group. A category's has its color dot (click: change the color), its name
    // (click: rename), the count, and, on hover, move up, move down and delete.
    const headers = new Map();
    function groupHeader(g) {
      const old = headers.get(g.key);
      if (old && state.renaming === g.key) return old; // being renamed: leave the text box alone
      const count = h('span', { class: 'ytms-group-count' }, String(g.count));
      let el;
      if (!g.cat) {
        el = h('div', { class: `ytms-group is-${g.key}`, role: 'heading', 'aria-level': '3' },
          g.key === 'starred' ? icon(ICONS.star) : null, h('span', { class: 'ytms-group-name' }, g.title), count);
      } else {
        const c = g.cat;
        const i = state.cats.list.findIndex((x) => x.id === c.id);
        const action = (label, d, onclick, disabled = false) => h('button', {
          class: 'ytms-group-btn', type: 'button', title: label, 'aria-label': `${label}: ${c.name}`, disabled, onclick,
        }, icon(d));
        el = h('div', { class: `ytms-group cat-${c.color}`, role: 'heading', 'aria-level': '3' },
          h('button', { class: 'ytms-group-dot', type: 'button', title: 'Change the color', 'aria-label': `Color of ${c.name}`, 'aria-haspopup': 'menu', onclick: (e) => openColorMenu(c, e.currentTarget) }),
          h('button', { class: 'ytms-group-name', type: 'button', title: 'Rename', onclick: (e) => startRename(c, e.currentTarget) }, c.name),
          count,
          g.items.length ? null : h('span', { class: 'ytms-group-empty' }, 'Empty: add playlists with the tag in their corner'),
          h('span', { class: 'ytms-group-actions' },
            action('Move up', ICONS.up, () => moveCategory(c, -1), i === 0),
            action('Move down', ICONS.down, () => moveCategory(c, 1), i === state.cats.list.length - 1),
            action('Delete category', ICONS.trash, () => deleteCategory(c))));
      }
      headers.set(g.key, el);
      return el;
    }

    const withCats = (patch) => saveCategories({ list: state.cats.list, of: state.cats.of, ...patch });

    function startRename(c, nameBtn) {
      const input = h('input', { class: 'ytms-field ytms-group-input', value: c.name, maxlength: String(SETTINGS.MAX_NAME), 'aria-label': 'Category name' });
      state.renaming = c.id;
      nameBtn.replaceWith(input);
      input.focus();
      input.select();
      let done = false;
      const finish = (keep) => {
        if (done) return;
        done = true;
        state.renaming = null;
        const name = input.value.replace(/\s+/g, ' ').trim();
        if (keep && name && name !== c.name) withCats({ list: state.cats.list.map((x) => (x.id === c.id ? { ...x, name } : x)) });
        else layout();
      };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          finish(false);
        }
      });
      input.addEventListener('blur', () => finish(true));
    }

    function moveCategory(c, by) {
      const list = [...state.cats.list];
      const i = list.findIndex((x) => x.id === c.id);
      const j = i + by;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      withCats({ list });
    }

    function deleteCategory(c) {
      const n = Object.values(state.cats.of).filter((id) => id === c.id).length;
      if (n && !window.confirm(`Delete the category “${c.name}”? Its ${plural(n, 'playlist')} move to Other.`)) return;
      withCats({
        list: state.cats.list.filter((x) => x.id !== c.id),
        of: Object.fromEntries(Object.entries(state.cats.of).filter(([, id]) => id !== c.id)),
      });
    }

    function assignCategory(p, id) {
      const of = { ...state.cats.of };
      if (id && of[p.id] !== id && Object.values(of).filter((x) => x === id).length >= SETTINGS.MAX_PER_CATEGORY) {
        toast(`A category can hold up to ${SETTINGS.MAX_PER_CATEGORY} playlists`);
        return;
      }
      if (id) of[p.id] = id;
      else delete of[p.id];
      withCats({ of });
    }

    function createCategory(name, p) {
      const existing = state.cats.list.find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        assignCategory(p, existing.id);
        return;
      }
      if (state.cats.list.length >= SETTINGS.MAX_CATEGORIES) {
        toast(`You can make up to ${SETTINGS.MAX_CATEGORIES} categories`);
        return;
      }
      const used = new Set(state.cats.list.map((c) => c.color));
      const color = SETTINGS.COLORS.find((x) => !used.has(x)) ?? SETTINGS.COLORS[state.cats.list.length % SETTINGS.COLORS.length];
      const id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      withCats({ list: [...state.cats.list, { id, name, color }], of: { ...state.cats.of, [p.id]: id } });
    }

    // ---------- the menus ----------

    let menuAnchor = null;
    function showMenu(anchor, children, focusFirst = true) {
      closeMenu();
      menuAnchor = anchor;
      anchor.setAttribute('aria-expanded', 'true');
      menu.replaceChildren(...children.filter(Boolean));
      menu.hidden = false;
      const a = anchor.getBoundingClientRect();
      const m = menu.getBoundingClientRect();
      const left = Math.min(Math.max(8, a.right - m.width), innerWidth - m.width - 8);
      const below = a.bottom + 4 + m.height <= innerHeight - 8;
      menu.style.left = `${left}px`;
      menu.style.top = `${below ? a.bottom + 4 : Math.max(8, a.top - 4 - m.height)}px`;
      if (focusFirst) menu.querySelector('button, input')?.focus({ preventScroll: true });
    }

    function closeMenu(refocus = false) {
      if (menu.hidden) return;
      menu.hidden = true;
      menuAnchor?.setAttribute('aria-expanded', 'false');
      if (refocus && menuAnchor?.isConnected) menuAnchor.focus({ preventScroll: true });
      menuAnchor = null;
    }

    function menuItem(label, color, checked, onpick) {
      return h('button', {
        class: 'ytms-menu-item', type: 'button', role: 'menuitemradio', 'aria-checked': String(checked),
        onclick: () => {
          closeMenu(true);
          onpick();
        },
      }, h('span', { class: `ytms-menu-dot${color ? ` cat-${color}` : ''}` }), h('span', { class: 'ytms-menu-label' }, label), checked ? icon(ICONS.check) : null);
    }

    function openCategoryMenu(p) {
      const current = catOf(p);
      const full = state.cats.list.length >= SETTINGS.MAX_CATEGORIES;
      const input = full ? null : h('input', {
        class: 'ytms-field', placeholder: 'New category…', maxlength: String(SETTINGS.MAX_NAME), 'aria-label': 'New category name',
      });
      input?.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const name = input.value.replace(/\s+/g, ' ').trim();
        if (!name) return;
        closeMenu(true);
        createCategory(name, p);
      });
      const items = state.cats.list.map((c) => menuItem(c.name, c.color, current?.id === c.id, () => assignCategory(p, c.id)));
      showMenu(p.tagEl, [
        h('div', { class: 'ytms-menu-title' }, 'Category'),
        ...items,
        items.length ? menuItem('No category', null, !current, () => assignCategory(p, null)) : null,
        items.length && input ? h('div', { class: 'ytms-menu-sep' }) : null,
        input,
        items.length ? null : h('div', { class: 'ytms-menu-hint' }, 'Type a name, like Music or Tutorials, and press Enter'),
      ]);
      if (!items.length) input?.focus();
    }

    function openColorMenu(c, anchor) {
      const swatches = SETTINGS.COLORS.map((color) => h('button', {
        class: `ytms-swatch cat-${color}`, type: 'button', role: 'menuitemradio', 'aria-checked': String(color === c.color),
        'aria-label': color, title: color[0].toUpperCase() + color.slice(1),
        onclick: () => {
          closeMenu(true);
          withCats({ list: state.cats.list.map((x) => (x.id === c.id ? { ...x, color } : x)) });
        },
      }));
      showMenu(anchor, [h('div', { class: 'ytms-menu-title' }, `Color of ${c.name}`), h('div', { class: 'ytms-swatches' }, swatches)]);
    }

    function updateFooter(note) {
      const added = state.playlists.filter((p) => p.pending === 'add').length;
      const removed = state.playlists.filter((p) => p.pending === 'remove').length;
      const savedIn = state.playlists.filter((p) => p.inPlaylist).length;
      counts.textContent = state.loaded ? `${plural(state.playlists.length, 'playlist')} · saved in ${savedIn}` : '';
      if (state.busy) {
        const { done, total } = state.progress;
        summary.textContent = total > 1 ? `${done} of ${total} done` : '';
        progressFill.style.width = `${(done / total) * 100}%`;
        progress.setAttribute('aria-valuemax', String(total));
        progress.setAttribute('aria-valuenow', String(done));
      } else {
        summary.textContent =
          note ?? [added && `+${added} to add`, removed && `−${removed} to remove`].filter(Boolean).join(' · ');
      }
      summary.classList.toggle('is-error', Boolean(note) && !state.busy);
      progress.hidden = !state.busy;
      dialog.classList.toggle('is-busy', state.busy);
      saveBtn.classList.toggle('is-busy', state.busy);
      saveBtn.disabled = state.busy || added + removed === 0;
      saveLabel.textContent = state.busy ? 'Saving…' : 'Save';
      cancelBtn.disabled = state.busy;
      newBtn.disabled = state.busy || !state.loaded;
    }

    function refresh(note) {
      for (const p of state.playlists) updateTile(p);
      updateFooter(note);
      updateFolders();
    }

    async function apply() {
      const changes = state.playlists.filter((p) => p.pending);
      if (!changes.length || state.busy) return;
      const added = changes.filter((p) => p.pending === 'add').length;
      state.busy = true;
      state.progress = { done: 0, total: changes.length };
      saving.set(videoId, state.progress);
      showSaving();
      for (const p of changes) p.status = 'queued';
      refresh();

      await runPool(changes, 3, async (p) => {
        const add = p.pending === 'add';
        p.status = 'busy';
        updateTile(p);
        try {
          await editPlaylist(p, videoId, add);
          p.inPlaylist = add;
          p.pending = null;
          p.status = 'done';
          rememberChange(videoId, p);
        } catch (err) {
          p.status = 'error';
          p.error = err.message;
        }
        state.progress.done++;
        updateTile(p);
        updateFooter();
        showSaving();
      });

      saving.delete(videoId);
      const failed = changes.filter((p) => p.status === 'error').length;
      showSaving(failed ? null : 'saved');
      if (state.background) {
        // The dialog is gone: say how it went at the bottom of the page.
        state.busy = false;
        const ok = changes.filter((p) => p.status === 'done');
        const okAdded = ok.filter((p) => p.inPlaylist).length;
        const parts = [];
        if (ok.length) parts.push(describeChanges(okAdded, ok.length - okAdded));
        if (failed) parts.push(`${plural(failed, 'change')} couldn't be saved. Open Save+ to try again`);
        toast(parts.join('. '), { ms: failed ? 9000 : 3500 });
        return;
      }
      // Leave the finished state (full bar, every tile "Added" / "Removed") up for a moment.
      if (!failed) await new Promise((resolve) => setTimeout(resolve, 400));
      state.busy = false;
      for (const p of changes) if (p.status === 'done') p.status = null;
      if (!failed) {
        close();
        toast(describeChanges(added, changes.length - added));
        return;
      }
      refresh(`${failed} of ${plural(changes.length, 'change')} failed. Press Save to retry`);
    }

    function showCreate() {
      createRow.hidden = false;
      createError.hidden = true;
      createName.value = search.value.trim();
      createName.focus();
    }

    function hideCreate() {
      createRow.hidden = true;
      search.focus();
    }

    async function doCreate() {
      const title = createName.value.trim();
      if (!title) {
        createName.focus();
        return;
      }
      createGo.disabled = true;
      createGo.classList.add('is-busy');
      createLabel.textContent = 'Creating…';
      createError.hidden = true;
      try {
        const id = await createPlaylist(title, createPrivacy.value, videoId);
        const p = {
          id,
          title,
          privacy: privacyLabel(createPrivacy.value),
          inPlaylist: true,
          thumb: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`, // its only video is this one
          pending: null,
          status: null,
          index: Math.min(0, ...state.playlists.map((x) => x.index)) - 1, // newest = most recent
        };
        state.playlists.push(p);
        rememberChange(videoId, p, true);
        makeTile(p);
        layout();
        updateFooter();
        createRow.hidden = true;
        toast(`Created “${title}” and saved the video to it`);
        p.tile.focus();
      } catch (err) {
        createError.textContent = `Couldn't create the playlist: ${err.message}`;
        createError.hidden = false;
      } finally {
        createGo.disabled = false;
        createGo.classList.remove('is-busy');
        createLabel.textContent = 'Create & save';
      }
    }

    // Backdrop, ✕ and Esc. (The Cancel button always discards.) While saving, they close the
    // dialog and the save carries on in the background.
    function requestClose() {
      if (state.busy) {
        toBackground();
        return;
      }
      const n = pendingCount();
      // Unsaved ticks: what the popup's "Closing the grid" says (save, discard or ask).
      if (n && state.settings.onClose === 'save') {
        apply(); // starts saving at once (state.busy), then goes on after the dialog is gone
        toBackground();
        return;
      }
      if (n && state.settings.onClose === 'ask' && !window.confirm(`Discard ${plural(n, 'unsaved change')}?`)) return;
      close();
    }

    // Save (and Ctrl+Enter): the grid closes at once and the save carries on behind it, shown on the
    // Save+ button, so there's nothing to wait for.
    function save() {
      if (state.busy || !pendingCount()) return;
      apply(); // starts at once (state.busy), then goes on after the dialog is gone
      toBackground();
    }

    // The ring on the Save+ button shows the rest (showSaving).
    function toBackground() {
      state.background = true;
      remove();
    }

    function close() {
      if (state.busy) return;
      remove();
    }

    function remove() {
      settingsListeners.delete(applySettings);
      categoryListeners.delete(applyCategories);
      closeOpenModal = null;
      root.remove();
      document.documentElement.classList.remove('ytms-lock');
      prevFocus?.focus?.();
    }

    function onKey(e) {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!menu.hidden) {
          closeMenu(true);
        } else if (e.target === search && search.value) {
          search.value = '';
          search.dispatchEvent(new Event('input'));
        } else if (!createRow.hidden) {
          hideCreate();
        } else {
          requestClose();
        }
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        save();
      } else if (e.key === 'Enter' && e.target === createName) {
        e.preventDefault();
        doCreate();
      } else if (e.key === 'Enter' && e.target === search && state.query) {
        e.preventDefault();
        grid.querySelector('.ytms-cell:not([hidden]) .ytms-tile')?.click();
      }
    }
  }

  // ---------- the "Save+" button: under a video, or beside a Short ----------

  const YT_SAVE = 'data-ytms-yt-save'; // marks YouTube's own Save button, for hiding it (see below)
  const SHORT_HEIGHT = 78; // a Shorts button with its name and the gap under it, like YouTube's

  // The visible watch-page metadata; YouTube can keep hidden copies around for other layouts.
  function watchMetadata() {
    return [...document.querySelectorAll('ytd-watch-metadata')].find((el) => el.getClientRects().length) ?? null;
  }

  // The button belongs in the row of main action buttons (where Like/Dislike lives).
  // While YouTube is still building that row there is no slot, and we wait rather than
  // fall back to a parent container, where the button would stretch across the page.
  function buttonSlot(meta) {
    const row = meta.querySelector('#top-level-buttons-computed');
    if (row) return { into: row };
    const like = meta.querySelector('segmented-like-dislike-button-view-model, ytd-segmented-like-dislike-button-renderer');
    return like ? { after: like } : null;
  }

  // A Short's column of round buttons: beside the video, or over it in a narrow window. Each Short has
  // a column of its own, so in the middle of a swipe there can be two: the one more in view counts.
  function shortsColumn() {
    let best = null;
    let most = 0;
    for (const column of document.querySelectorAll('reel-action-bar-view-model')) {
      const r = column.getBoundingClientRect();
      const shown = r.width ? Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) : 0;
      if (shown > most) {
        most = shown;
        best = column;
      }
    }
    return best;
  }

  // YouTube's own Save in that column, by the icon its data names, so in every language.
  function shortsSave(column) {
    return [...column.children].find((el) => {
      try {
        return el.id !== BTN_ID && JSON.stringify(el.data ?? null).includes('"BOOKMARK"');
      } catch {
        return false;
      }
    }) ?? null;
  }

  // Under the video it's a pill among YouTube's; on Shorts a round one with its name under it.
  function makeButton(short) {
    const grid = icon(ICONS.grid);
    grid.classList.add('ytms-i-grid');
    const check = icon(ICONS.check);
    check.classList.add('ytms-i-check');
    const face = [
      grid,
      h('span', { class: 'ytms-prog', 'aria-hidden': 'true' }, h('span', { class: 'ytms-ring' }), h('span', { class: 'ytms-count' })),
      check,
    ];
    const btn = h(
      'button',
      { id: BTN_ID, type: 'button', title: 'Save to multiple playlists', 'aria-label': 'Save to multiple playlists', onclick: () => openModal() },
      ...(short ? [h('span', { class: 'ytms-face' }, ...face)] : face),
      h('span', {}, 'Save+'),
    );
    btn.classList.toggle('ytms-short', short);
    return btn;
  }

  function ensureButton() {
    syncTheme();
    const btn = document.getElementById(BTN_ID);
    const short = location.pathname.startsWith('/shorts/');
    const place = short ? shortsColumn() : location.pathname === '/watch' ? watchMetadata() : null;
    if (btn && (!place || btn.classList.contains('ytms-short') !== short)) btn.remove();
    if (!place) return;
    const kept = btn?.isConnected ? btn : null;
    if (short) ensureShortsButton(place, kept);
    else ensureWatchButton(place, kept);
  }

  function ensureShortsButton(column, btn) {
    const others = [...column.children].filter((el) => el.id !== BTN_ID);
    const save = shortsSave(column);
    // Right under YouTube's Save; without one, last of the buttons (the sound's picture comes after).
    const before = save ?? others.filter((el) => el.tagName !== 'PIVOT-BUTTON-VIEW-MODEL').at(-1);
    if (!before) return;
    btn ??= makeButton(true);
    if (btn.previousElementSibling !== before) before.after(btn);
    if (saving.size && !btn.classList.contains('is-saving')) showSaving();
    for (const el of others) if ((el === save) !== el.hasAttribute(YT_SAVE)) el.toggleAttribute(YT_SAVE, el === save);

    // The colours of YouTube's own buttons there: dark on light, light on dark, or white on the video.
    const theirs = [...column.querySelectorAll(':scope > button-view-model button')].find((el) => el.offsetWidth);
    if (theirs) {
      const { backgroundColor, color } = getComputedStyle(theirs);
      const name = theirs.parentElement.querySelector(':scope > div:last-child');
      for (const [key, value] of [['--ytms-bg', backgroundColor], ['--ytms-fg', color], ['--ytms-name', name ? getComputedStyle(name).color : color]]) {
        if (btn.style.getPropertyValue(key) !== value) btn.style.setProperty(key, value);
      }
    }

    // In a low window there's no room for one more in the column: then it sits next to Save.
    const tall = others.reduce((sum, el) => sum + el.offsetHeight, 0) + SHORT_HEIGHT;
    const beside = tall > (column.parentElement?.clientHeight || Infinity);
    const side = beside ? (column.getBoundingClientRect().right + 60 <= innerWidth ? 'right' : 'left') : '';
    if ((btn.dataset.beside ?? '') !== side) {
      if (side) btn.dataset.beside = side;
      else delete btn.dataset.beside;
    }
  }

  // Swiping back on Shorts gets stuck halfway when a button in the column being left has the focus
  // (YouTube's own do it too), and closing the grid gives the focus back to Save+. So it lets go of it
  // the moment you swipe.
  function letGo(e) {
    if (e.type === 'keydown' && !/^(Arrow(Up|Down)|Page(Up|Down))$/.test(e.key)) return;
    const btn = document.activeElement;
    if (btn?.id === BTN_ID && btn.classList.contains('ytms-short')) btn.blur();
  }
  for (const type of ['keydown', 'wheel', 'touchmove']) addEventListener(type, letGo, { capture: true, passive: true });

  function ensureWatchButton(meta, btn) {
    const slot = buttonSlot(meta);
    if (!slot) return;
    btn ??= makeButton(false);
    // Also moves a button that YouTube's re-rendering left somewhere else.
    if (slot.into && btn.parentElement !== slot.into) slot.into.append(btn);
    if (slot.after && btn.previousElementSibling !== slot.after) slot.after.after(btn);
    // A button made anew (YouTube re-rendered the row) picks up a save that's still running.
    if (saving.size && !btn.classList.contains('is-saving')) showSaving();
    markYouTubeSave(meta);
    // Match the height of YouTube's own action buttons, which differs between layouts.
    if (!btn.style.getPropertyValue('--ytms-h')) {
      const height = meta.querySelector(`#actions button:not(#${BTN_ID})`)?.offsetHeight;
      if (height >= 28 && height <= 56) btn.style.setProperty('--ytms-h', `${height}px`);
    }
  }

  // ---------- YouTube's own Save button ----------
  // Marked so "Hide YouTube's Save button" can hide it (CSS, html.ytms-hide-yt-save). It's found by
  // what it does rather than by its label, so it works in every language: the menu under the video
  // lists its buttons in its data (flexibleItems) in the order they're drawn, and Save's has the
  // PLAYLIST_ADD icon. In a narrow window YouTube moves Save into that menu's ⋯ list, where it's an
  // item with the same icon; that list is shared with the page's other ⋯ menus (on thumbnails, say),
  // so only the one opened from under the video is touched.
  function markYouTubeSave(meta) {
    const menu = meta.querySelector('ytd-menu-renderer');
    const items = menu?.data?.flexibleItems ?? [];
    const kids = [...(menu?.querySelector('#flexible-item-buttons')?.children ?? [])];
    kids.forEach((el, i) => {
      let save = false;
      try {
        save = el.tagName !== 'YTD-DOWNLOAD-BUTTON-RENDERER' && JSON.stringify(items[i] ?? null).includes('"PLAYLIST_ADD"');
      } catch {}
      if (save !== el.hasAttribute(YT_SAVE)) el.toggleAttribute(YT_SAVE, save);
    });
  }

  function markMenuSave() {
    const meta = watchMetadata();
    for (const drop of document.querySelectorAll('ytd-popup-container tp-yt-iron-dropdown')) {
      const fromVideo = Boolean(meta && drop.positionTarget && meta.contains(drop.positionTarget));
      for (const item of drop.querySelectorAll('ytd-menu-service-item-renderer')) {
        const save = fromVideo && (item.data ?? item.__data?.data)?.icon?.iconType === 'PLAYLIST_ADD';
        if (save !== item.hasAttribute(YT_SAVE)) item.toggleAttribute(YT_SAVE, save);
      }
    }
  }

  // A ⋯ menu opens a moment after the click, and reuses its items for whichever menu it is, so
  // they're checked on every frame for a little while after each click.
  addEventListener('click', () => {
    if (!document.documentElement.classList.contains('ytms-hide-yt-save')) return;
    let frames = 45;
    const step = () => {
      markMenuSave();
      if (--frames > 0) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, true);

  // ---------- styles ----------

  const CSS = `
#${BTN_ID} {
  /* !important where YouTube's layout rules for the row's children could stretch or hide us */
  display: inline-flex !important; flex: none !important; width: auto !important; max-width: max-content !important;
  align-self: center !important; justify-self: start !important;
  align-items: center; justify-content: center; gap: 6px;
  box-sizing: border-box; height: var(--ytms-h, 36px); margin: 0 0 0 8px; padding: 0 16px 0 12px;
  border: 0; border-radius: 999px; cursor: pointer; white-space: nowrap; vertical-align: middle;
  background: rgba(0,0,0,.05); color: #0f0f0f;
  font: 500 14px/1 Roboto, Arial, sans-serif;
}
#${BTN_ID}:hover { background: rgba(0,0,0,.1); }
html.ytms-dark #${BTN_ID} { background: rgba(255,255,255,.1); color: #f1f1f1; }
html.ytms-dark #${BTN_ID}:hover { background: rgba(255,255,255,.2); }
#${BTN_ID} svg { width: 24px; height: 24px; fill: currentColor; }

/* On Shorts: round, with its name under it, like YouTube's in that column. Its colours are theirs
   (content.js reads them), so it fits beside the video and on top of it. */
#${BTN_ID}.ytms-short, html.ytms-dark #${BTN_ID}.ytms-short {
  flex-direction: column !important; align-self: center !important; justify-content: flex-start; gap: 4px;
  width: 48px !important; height: 70px; margin: 0 0 8px; padding: 0; border-radius: 0; background: none;
  color: var(--ytms-name, inherit); font: 400 12px/18px Roboto, Arial, sans-serif;
}
#${BTN_ID} .ytms-face {
  display: grid; place-items: center; flex: none; width: 48px; height: 48px; border-radius: 50%;
  background: var(--ytms-bg, rgba(0,0,0,.05)); color: var(--ytms-fg, currentColor);
}
#${BTN_ID}.ytms-short:hover .ytms-face { box-shadow: inset 0 0 0 24px color-mix(in srgb, currentColor 10%, transparent); }
#${BTN_ID}.ytms-short:focus-visible { outline: none; }
#${BTN_ID}.ytms-short:focus-visible .ytms-face { outline: 2px solid currentColor; outline-offset: 2px; }
/* No room for one more: beside YouTube's Save, taking no height of its own. */
#${BTN_ID}.ytms-short[data-beside] { height: 0; margin: 0; overflow: visible; transform: translate(56px, -78px); }
#${BTN_ID}.ytms-short[data-beside="left"] { transform: translate(-56px, -78px); }

/* Saving in the background: a spinning circle in place of the icon with the count inside it
   ("1/4"), then a check. 28px, held to the icon's 24px of width so the button doesn't grow. */
#${BTN_ID} .ytms-prog, #${BTN_ID} .ytms-i-check { display: none; }
#${BTN_ID}.is-saving .ytms-i-grid, #${BTN_ID}.is-saved .ytms-i-grid { display: none; }
#${BTN_ID}.is-saving .ytms-prog { display: block; }
#${BTN_ID}.is-saved:not(.is-saving) .ytms-i-check { display: block; color: #2ba640; animation: ytms-pop .3s ease-out; }
#${BTN_ID} .ytms-prog { position: relative; flex: none; width: 28px; height: 28px; margin: 0 -2px; }
#${BTN_ID} .ytms-ring {
  position: absolute; inset: 0; box-sizing: border-box; border-radius: 50%;
  border: 2.5px solid rgba(128,128,128,.3); border-top-color: currentColor;
  animation: ytms-spin .9s linear infinite;
}
#${BTN_ID} .ytms-count {
  position: absolute; inset: 0; display: grid; place-items: center;
  font: 700 9.5px/1 Roboto, Arial, sans-serif; letter-spacing: -.03em; font-variant-numeric: tabular-nums;
}
#${BTN_ID} .ytms-count.is-long { font-size: 7.5px; }

/* "Hide YouTube's Save button" (see markYouTubeSave). */
html.ytms-hide-yt-save [data-ytms-yt-save] { display: none !important; }
@keyframes ytms-pop { from { transform: scale(.4); opacity: 0; } }

#ytms-toast {
  position: fixed; left: 50%; bottom: 24px; z-index: 2147483001;
  transform: translate(-50%, 16px); opacity: 0; pointer-events: none;
  transition: opacity .2s, transform .2s;
  max-width: calc(100vw - 32px); padding: 12px 16px; border-radius: 8px;
  background: #0f0f0f; color: #fff; box-shadow: 0 4px 16px rgba(0,0,0,.3);
  font: 400 14px/20px Roboto, Arial, sans-serif;
}
html.ytms-dark #ytms-toast { background: #f1f1f1; color: #0f0f0f; }
#ytms-toast.show { opacity: 1; transform: translate(-50%, 0); }

html.ytms-lock, html.ytms-lock body { overflow: hidden !important; }

#${ROOT_ID} {
  --bg: #fff; --fg: #0f0f0f; --muted: #606060; --line: rgba(0,0,0,.1); --field: #fff; --field-line: rgba(0,0,0,.2);
  --tile: #f2f2f2; --tile-hover: #e5e5e5; --thumb: rgba(0,0,0,.08);
  --accent: #065fd4; --on-accent: #fff; --accent-bg: rgba(6,95,212,.1);
  --danger: #cc0000;
  position: fixed; inset: 0; z-index: 2147483000;
  display: flex; align-items: center; justify-content: center;
  padding: 24px; box-sizing: border-box; background: rgba(0,0,0,.55); outline: none;
  font: 400 14px/20px Roboto, Arial, sans-serif; color: var(--fg);
}
html.ytms-dark #${ROOT_ID} {
  --bg: #212121; --fg: #f1f1f1; --muted: #aaa; --line: rgba(255,255,255,.1); --field: #121212; --field-line: rgba(255,255,255,.2);
  --tile: #2e2e2e; --tile-hover: #3a3a3a; --thumb: rgba(255,255,255,.08);
  --accent: #3ea6ff; --on-accent: #0f0f0f; --accent-bg: rgba(62,166,255,.16);
  --danger: #ff6b6b;
}
#${ROOT_ID} *, #${ROOT_ID} *::before, #${ROOT_ID} *::after { box-sizing: border-box; }
#${ROOT_ID} [hidden] { display: none !important; }
#${ROOT_ID} svg { width: 20px; height: 20px; fill: currentColor; flex: none; }

#${ROOT_ID} .ytms-dialog {
  --tile-min: 210px; --tile-pad: 10px; --thumb-w: 80px; --thumb-h: 45px; --check: 18px; --title-size: 14px; --meta-size: 12px;
  display: flex; flex-direction: column; width: min(1320px, 100%); max-height: 100%;
  background: var(--bg); border-radius: 12px; overflow: hidden; box-shadow: 0 16px 48px rgba(0,0,0,.4);
}
#${ROOT_ID} .ytms-dialog[data-size="small"] {
  --tile-min: 170px; --tile-pad: 7px; --thumb-w: 56px; --thumb-h: 32px; --check: 14px; --title-size: 13px; --meta-size: 11px;
}
#${ROOT_ID} .ytms-dialog[data-size="large"] {
  --tile-min: 280px; --tile-pad: 12px; --thumb-w: 120px; --thumb-h: 68px; --title-size: 15px; --meta-size: 13px;
}
/* A fixed column count sizes the dialog to fit that many cards of the chosen size. */
#${ROOT_ID} .ytms-dialog:not([data-columns="auto"]) { width: min(calc(var(--cols) * (var(--tile-min) + 48px) + 40px), 100%); }
#${ROOT_ID} .ytms-head { display: flex; flex-direction: column; gap: 10px; padding: 16px 20px 14px; border-bottom: 1px solid var(--line); }
#${ROOT_ID} .ytms-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
#${ROOT_ID} h2 { flex: 1; margin: 0; font-size: 18px; line-height: 24px; font-weight: 600; color: var(--fg); }
#${ROOT_ID} .ytms-video { margin-top: -8px; color: var(--muted); font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

#${ROOT_ID} .ytms-field {
  height: 36px; padding: 0 12px; border: 1px solid var(--field-line); border-radius: 8px;
  background: var(--field); color: var(--fg); font: inherit; outline: none;
}
#${ROOT_ID} select.ytms-field { padding: 0 8px; cursor: pointer; }
#${ROOT_ID} .ytms-field:focus { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
#${ROOT_ID} .ytms-grow { flex: 1 1 240px; min-width: 0; }
#${ROOT_ID} .ytms-create { display: flex; flex-direction: column; gap: 6px; }
#${ROOT_ID} .ytms-create-error { color: var(--danger); font-size: 13px; }

#${ROOT_ID} .ytms-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 36px; padding: 0 16px; border: 0; border-radius: 18px; cursor: pointer; white-space: nowrap;
  background: var(--tile); color: var(--fg); font: 500 14px/36px Roboto, Arial, sans-serif;
}
#${ROOT_ID} .ytms-btn:hover { background: var(--tile-hover); }
#${ROOT_ID} .ytms-btn.ytms-primary { background: var(--accent); color: var(--on-accent); }
#${ROOT_ID} .ytms-btn.ytms-primary:hover { filter: brightness(1.08); }
#${ROOT_ID} .ytms-btn:disabled { opacity: .45; cursor: default; filter: none; }
#${ROOT_ID} .ytms-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
#${ROOT_ID} .ytms-icon-btn { width: 36px; padding: 0; background: transparent; }
#${ROOT_ID} .ytms-icon-btn svg { width: 24px; height: 24px; }
#${ROOT_ID} .ytms-btn.ytms-toggle {
  padding: 0 12px; border: 1px solid var(--field-line); border-radius: 8px;
  background: var(--field); color: var(--muted); font-weight: 400;
}
#${ROOT_ID} .ytms-btn.ytms-toggle[aria-pressed="true"] { border-color: var(--accent); background: var(--accent-bg); color: var(--fg); }
#${ROOT_ID} .ytms-toggle[aria-pressed="true"] svg { color: var(--accent); }

#${ROOT_ID} .ytms-body { flex: 1; min-height: 140px; overflow-y: auto; overscroll-behavior: contain; padding: 16px 20px; }
#${ROOT_ID} .ytms-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--tile-min), 1fr)); gap: 8px; }
#${ROOT_ID} .ytms-dialog:not([data-columns="auto"]) .ytms-grid { grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); }
#${ROOT_ID} .ytms-message { padding: 32px 0; text-align: center; color: var(--muted); }
#${ROOT_ID} .ytms-message.is-error { color: var(--danger); }

#${ROOT_ID} .ytms-tile {
  display: flex; align-items: center; gap: calc(var(--tile-pad) + 2px);
  min-height: calc(var(--thumb-h) + 2 * var(--tile-pad) + 2px); padding: var(--tile-pad);
  border: 1px solid transparent; border-radius: 10px; cursor: pointer; text-align: left;
  background: var(--tile); color: var(--fg); font: inherit;
  transition: background .12s, border-color .12s;
}
#${ROOT_ID} .ytms-tile:hover { background: var(--tile-hover); }
#${ROOT_ID} .ytms-tile:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
#${ROOT_ID} .ytms-tile:disabled { cursor: default; }
#${ROOT_ID} .ytms-tile.is-on { background: var(--accent-bg); }
#${ROOT_ID} .ytms-tile.will-add { border-color: var(--accent); }
#${ROOT_ID} .ytms-tile.will-remove, #${ROOT_ID} .ytms-tile.is-error { border-color: var(--danger); }
#${ROOT_ID} .ytms-tile.will-remove .ytms-tile-title { text-decoration: line-through; opacity: .7; }
#${ROOT_ID} .ytms-tile.is-queued { opacity: .6; }
#${ROOT_ID} .ytms-dialog.is-busy .ytms-tile { cursor: progress; }
#${ROOT_ID} .ytms-thumb {
  position: relative; display: flex; align-items: center; justify-content: center; flex: none;
  width: var(--thumb-w); height: var(--thumb-h); border-radius: 6px; overflow: hidden;
  background: var(--thumb); color: var(--muted);
}
#${ROOT_ID} .ytms-thumb > svg { width: 22px; height: 22px; opacity: .7; }
#${ROOT_ID} .ytms-thumb img {
  position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;
  opacity: 0; transition: opacity .15s;
}
#${ROOT_ID} .ytms-thumb img.is-loaded { opacity: 1; }
#${ROOT_ID} .ytms-check {
  position: absolute; top: 4px; left: 4px;
  display: flex; align-items: center; justify-content: center;
  width: var(--check); height: var(--check); border: 2px solid #fff; border-radius: 4px;
  background: rgba(0,0,0,.35); color: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.45);
}
#${ROOT_ID} .ytms-check svg { width: calc(var(--check) - 4px); height: calc(var(--check) - 4px); opacity: 0; }
#${ROOT_ID} .is-on .ytms-check { background: var(--accent); color: var(--on-accent); }
#${ROOT_ID} .is-on .ytms-check svg { opacity: 1; }
#${ROOT_ID} .ytms-tile-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding-right: max(0px, calc(26px - var(--tile-pad))); }

/* Each tile sits in a cell with its star, in the cell's top-right corner (clear of the text). */
#${ROOT_ID} .ytms-cell { position: relative; display: grid; min-width: 0; }
#${ROOT_ID} .ytms-cell > .ytms-tile { min-width: 0; }
#${ROOT_ID} .ytms-star {
  position: absolute; top: 2px; right: 2px; z-index: 1;
  display: flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%;
  background: transparent; color: var(--muted); cursor: pointer;
  opacity: 0; transition: opacity .12s, background .12s;
}
#${ROOT_ID} .ytms-star svg { width: 17px; height: 17px; }
#${ROOT_ID} .ytms-cell:hover .ytms-star, #${ROOT_ID} .ytms-star:focus-visible, #${ROOT_ID} .ytms-star.is-on { opacity: 1; }
#${ROOT_ID} .ytms-star:hover { background: var(--thumb); color: var(--fg); }
#${ROOT_ID} .ytms-star.is-on { color: #f2a900; }
#${ROOT_ID} .ytms-star:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
#${ROOT_ID} .ytms-star .ytms-i-on, #${ROOT_ID} .ytms-star.is-on .ytms-i-off { display: none; }
#${ROOT_ID} .ytms-star.is-on .ytms-i-on { display: block; }
@media (hover: none) { #${ROOT_ID} .ytms-star, #${ROOT_ID} .ytms-tag { opacity: 1; } }

/* ---------- categories ---------- */
${Object.entries(CAT_COLORS).map(([name, [light, dark]]) => `#${ROOT_ID} .cat-${name} { --c: ${light}; } html.ytms-dark #${ROOT_ID} .cat-${name} { --c: ${dark}; }`).join('\n')}
/* A playlist in a category: a stripe of its color down the tile's left edge. */
#${ROOT_ID} .ytms-cell.has-cat > .ytms-tile { box-shadow: inset 3px 0 0 var(--c); }
#${ROOT_ID} .ytms-tile-cat { font-size: var(--meta-size); line-height: 1.35; font-weight: 500; color: var(--c); }
#${ROOT_ID} .ytms-tag {
  position: absolute; right: 2px; bottom: 2px; z-index: 1;
  display: flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%;
  background: transparent; color: var(--muted); cursor: pointer;
  opacity: 0; transition: opacity .12s, background .12s;
}
#${ROOT_ID} .ytms-tag svg { width: 16px; height: 16px; }
#${ROOT_ID} .ytms-cell:hover .ytms-tag, #${ROOT_ID} .ytms-tag:focus-visible, #${ROOT_ID} .ytms-tag[aria-expanded="true"] { opacity: 1; }
#${ROOT_ID} .ytms-tag:hover, #${ROOT_ID} .ytms-tag[aria-expanded="true"] { background: var(--thumb); color: var(--fg); }
#${ROOT_ID} .ytms-tag.is-on { color: var(--c); }
#${ROOT_ID} .ytms-tag:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
/* Star and tag sit in opposite corners; a compact tile needs the room for both. */
#${ROOT_ID} .no-thumbs .ytms-tile { min-height: 52px; }

/* Group headings across the whole grid. */
#${ROOT_ID} .ytms-group {
  grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; min-height: 30px;
  margin-top: 10px; padding: 0 2px 4px;
  border-bottom: 1px solid color-mix(in srgb, var(--c, var(--muted)) 35%, transparent);
  color: var(--fg); font-size: 13px; font-weight: 600;
}
#${ROOT_ID} .ytms-group:first-child { margin-top: 0; }
#${ROOT_ID} .ytms-group > svg { width: 16px; height: 16px; color: #f2a900; }
#${ROOT_ID} .ytms-group-dot { flex: none; width: 12px; height: 12px; padding: 0; border: 0; border-radius: 50%; background: var(--c); cursor: pointer; }
#${ROOT_ID} .ytms-group-dot:hover { box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 30%, transparent); }
#${ROOT_ID} button.ytms-group-name { padding: 2px 6px; margin-left: -4px; border: 0; border-radius: 6px; background: none; color: var(--c); font: inherit; cursor: text; }
#${ROOT_ID} button.ytms-group-name:hover { background: var(--tile); }
#${ROOT_ID} .ytms-group-input { height: 28px; width: 220px; padding: 0 8px; font-weight: 600; }
#${ROOT_ID} .ytms-group-count { color: var(--muted); font-size: 12px; font-weight: 400; }
#${ROOT_ID} .ytms-group-empty { color: var(--muted); font-size: 12px; font-weight: 400; }
#${ROOT_ID} .ytms-group-actions { display: flex; gap: 2px; margin-left: auto; opacity: 0; transition: opacity .12s; }
#${ROOT_ID} .ytms-group:hover .ytms-group-actions, #${ROOT_ID} .ytms-group:focus-within .ytms-group-actions { opacity: 1; }
#${ROOT_ID} .ytms-group-btn {
  display: flex; align-items: center; justify-content: center; width: 26px; height: 26px; padding: 0;
  border: 0; border-radius: 50%; background: transparent; color: var(--muted); cursor: pointer;
}
#${ROOT_ID} .ytms-group-btn svg { width: 18px; height: 18px; }
#${ROOT_ID} .ytms-group-btn:hover { background: var(--tile); color: var(--fg); }
#${ROOT_ID} .ytms-group-btn:disabled { opacity: .3; cursor: default; background: none; }
@media (hover: none) { #${ROOT_ID} .ytms-group-actions { opacity: 1; } }

/* Categories as folders: a card in the grid, tinted in its color, that opens in place. */
#${ROOT_ID} .ytms-folder-cell { position: relative; display: grid; min-width: 0; }
#${ROOT_ID} .ytms-tile.ytms-folder { min-width: 0; box-shadow: inset 3px 0 0 var(--c); background: color-mix(in srgb, var(--c) 12%, var(--tile)); }
#${ROOT_ID} .ytms-tile.ytms-folder:hover { background: color-mix(in srgb, var(--c) 18%, var(--tile)); }
#${ROOT_ID} .ytms-tile.ytms-folder.has-changes { border-color: var(--accent); }
#${ROOT_ID} .ytms-folder .ytms-folder-icon { background: color-mix(in srgb, var(--c) 22%, transparent); color: var(--c); }
#${ROOT_ID} .ytms-folder .ytms-folder-icon > svg { width: 26px; height: 26px; opacity: 1; }
#${ROOT_ID} .ytms-folder .ytms-tile-title { font-weight: 600; }
#${ROOT_ID} .ytms-folder .ytms-chevron { width: 20px; height: 20px; margin-left: auto; color: var(--muted); transition: transform .15s; }
#${ROOT_ID} .ytms-folder.is-open .ytms-chevron { transform: rotate(180deg); }
#${ROOT_ID} .no-thumbs .ytms-folder .ytms-folder-icon { width: 20px; height: 20px; background: none; }
#${ROOT_ID} .no-thumbs .ytms-folder .ytms-folder-icon > svg { display: block; width: 20px; height: 20px; }
#${ROOT_ID} .ytms-folder-more {
  position: absolute; top: 2px; right: 2px; z-index: 1; display: flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--muted);
  cursor: pointer; opacity: 0; transition: opacity .12s, background .12s;
}
#${ROOT_ID} .ytms-folder-more svg { width: 18px; height: 18px; }
#${ROOT_ID} .ytms-folder-cell:hover .ytms-folder-more, #${ROOT_ID} .ytms-folder-more:focus-visible, #${ROOT_ID} .ytms-folder-more[aria-expanded="true"] { opacity: 1; }
#${ROOT_ID} .ytms-folder-more:hover, #${ROOT_ID} .ytms-folder-more[aria-expanded="true"] { background: var(--thumb); color: var(--fg); }
@media (hover: none) { #${ROOT_ID} .ytms-folder-more { opacity: 1; } }
/* The playlists of an open folder: a faint wash of its color, so they read as its contents. */
#${ROOT_ID} .ytms-cell.in-folder > .ytms-tile:not(.is-on) { background: color-mix(in srgb, var(--c) 6%, var(--tile)); }
#${ROOT_ID} .ytms-cell.in-folder > .ytms-tile:not(.is-on):hover { background: color-mix(in srgb, var(--c) 10%, var(--tile-hover)); }
#${ROOT_ID} .ytms-menu-item:disabled { opacity: .4; cursor: default; background: none; }

/* The tag and color menus. */
#${ROOT_ID} .ytms-menu {
  position: absolute; z-index: 2; display: flex; flex-direction: column; gap: 2px;
  min-width: 210px; max-width: 280px; max-height: min(360px, calc(100vh - 16px)); overflow-y: auto;
  padding: 6px; border: 1px solid var(--line); border-radius: 10px;
  background: var(--bg); color: var(--fg); box-shadow: 0 10px 32px rgba(0,0,0,.35);
}
#${ROOT_ID} .ytms-menu-title { padding: 4px 8px 6px; color: var(--muted); font-size: 12px; font-weight: 600; }
#${ROOT_ID} .ytms-menu-item {
  display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 8px; border: 0; border-radius: 6px;
  background: transparent; color: var(--fg); font: inherit; text-align: left; cursor: pointer;
}
#${ROOT_ID} .ytms-menu-item:hover, #${ROOT_ID} .ytms-menu-item:focus-visible { background: var(--tile); outline: none; }
#${ROOT_ID} .ytms-menu-item svg { width: 16px; height: 16px; margin-left: auto; color: var(--accent); }
#${ROOT_ID} .ytms-menu-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#${ROOT_ID} .ytms-menu-dot { flex: none; width: 10px; height: 10px; border-radius: 50%; box-sizing: border-box; border: 1.5px solid var(--muted); }
#${ROOT_ID} .ytms-menu-dot[class*="cat-"] { border: 0; background: var(--c); }
#${ROOT_ID} .ytms-menu-sep { height: 1px; margin: 4px 2px; background: var(--line); }
#${ROOT_ID} .ytms-menu .ytms-field { width: 100%; height: 34px; }
#${ROOT_ID} .ytms-menu-hint { padding: 6px 4px 2px; color: var(--muted); font-size: 12px; }
#${ROOT_ID} .ytms-swatches { display: grid; grid-template-columns: repeat(4, 30px); gap: 8px; padding: 4px 6px 6px; }
#${ROOT_ID} .ytms-swatch { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 50%; background: var(--c); cursor: pointer; }
#${ROOT_ID} .ytms-swatch[aria-checked="true"], #${ROOT_ID} .ytms-swatch:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--c); }
#${ROOT_ID} .ytms-tile-title {
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  font-size: var(--title-size); line-height: 1.4; font-weight: 500; overflow-wrap: anywhere;
}
#${ROOT_ID} .ytms-tile-meta { font-size: var(--meta-size); line-height: 1.35; color: var(--muted); }
#${ROOT_ID} .will-add .ytms-tile-meta, #${ROOT_ID} .is-done .ytms-tile-meta { color: var(--accent); }
#${ROOT_ID} .will-remove .ytms-tile-meta, #${ROOT_ID} .is-error .ytms-tile-meta { color: var(--danger); }

/* Working: spinners on the busy button and over the cover of each playlist being changed. */
@keyframes ytms-spin { to { transform: rotate(360deg); } }
#${ROOT_ID} .ytms-spinner, #${ROOT_ID} .ytms-message.is-loading::before {
  display: block; flex: none; width: 16px; height: 16px; border-radius: 50%;
  border: 2px solid currentColor; border-right-color: transparent;
  animation: ytms-spin .75s linear infinite;
}
#${ROOT_ID} .ytms-message.is-loading::before { content: ''; width: 24px; height: 24px; margin: 0 auto 12px; border-width: 3px; color: var(--accent); }
#${ROOT_ID} .ytms-btn .ytms-spinner { display: none; }
#${ROOT_ID} .ytms-btn.is-busy .ytms-spinner { display: block; }
#${ROOT_ID} .ytms-btn.is-busy:disabled { opacity: 1; cursor: progress; }
#${ROOT_ID} .ytms-thumb .ytms-spinner { display: none; position: absolute; inset: 0; z-index: 1; margin: auto; width: 22px; height: 22px; border-width: 3px; color: #fff; }
#${ROOT_ID} .ytms-tile.is-busy .ytms-thumb .ytms-spinner { display: block; }
#${ROOT_ID} .ytms-tile.is-busy .ytms-thumb::after { content: ''; position: absolute; inset: 0; background: rgba(0,0,0,.5); }
#${ROOT_ID} .ytms-tile.is-busy .ytms-check { visibility: hidden; }
#${ROOT_ID} .ytms-foot { position: relative; }
#${ROOT_ID} .ytms-progress { position: absolute; top: -1px; left: 0; right: 0; height: 3px; background: var(--accent-bg); overflow: hidden; }
#${ROOT_ID} .ytms-progress span { display: block; width: 0; height: 100%; background: var(--accent); transition: width .3s; }
@media (prefers-reduced-motion: reduce) {
  #${ROOT_ID} .ytms-spinner, #${ROOT_ID} .ytms-message.is-loading::before { animation-duration: 1.6s; }
  #${ROOT_ID} .ytms-progress span { transition: none; }
}

/* Thumbnails switched off: plain checkbox in place of the cover. */
#${ROOT_ID} .no-thumbs .ytms-tile { min-height: 0; align-items: flex-start; }
#${ROOT_ID} .no-thumbs .ytms-thumb { width: 20px; height: 20px; background: none; border-radius: 0; overflow: visible; }
#${ROOT_ID} .no-thumbs .ytms-thumb > svg, #${ROOT_ID} .no-thumbs .ytms-thumb img { display: none; }
#${ROOT_ID} .no-thumbs .ytms-check { --check: 20px; position: static; border-color: var(--muted); background: transparent; box-shadow: none; }
#${ROOT_ID} .no-thumbs .is-on .ytms-check { border-color: var(--accent); background: var(--accent); }
#${ROOT_ID} .no-thumbs .ytms-thumb .ytms-spinner { width: 18px; height: 18px; border-width: 2px; color: var(--accent); }
#${ROOT_ID} .no-thumbs .ytms-tile.is-busy .ytms-thumb::after { display: none; }

#${ROOT_ID} .ytms-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 12px 20px; border-top: 1px solid var(--line); }
#${ROOT_ID} .ytms-counts, #${ROOT_ID} .ytms-hint { color: var(--muted); font-size: 13px; }
#${ROOT_ID} .ytms-spacer { flex: 1; }
#${ROOT_ID} .ytms-summary { font-size: 13px; font-weight: 500; }
#${ROOT_ID} .ytms-summary.is-error { color: var(--danger); }

@media (max-width: 900px) { #${ROOT_ID} .ytms-hint { display: none; } }
@media (max-width: 600px) {
  #${ROOT_ID} { padding: 8px; }
  #${ROOT_ID} .ytms-head, #${ROOT_ID} .ytms-body, #${ROOT_ID} .ytms-foot { padding-left: 12px; padding-right: 12px; }
  #${ROOT_ID} .ytms-dialog[data-columns] .ytms-grid { grid-template-columns: 1fr; }
}
`;

  // ---------- boot ----------

  document.head.append(h('style', { id: 'ytms-style' }, CSS));
  applyPageSettings(getSettings());

  // YouTube is a single-page app that re-renders the action bar freely, so keep re-checking.
  let scheduled = false;
  let stopped = false;
  const schedule = () => {
    if (scheduled || stopped) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      if (!stopped) ensureButton();
    }, 300);
  };
  const observer = new MutationObserver(schedule);
  // "dark" on <html>: the theme can change without a reload, and the button's colours go with it.
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['dark'] });
  document.addEventListener('yt-navigate-finish', schedule);
  schedule();

  // The extension was reloaded, updated or switched off (bridge.js noticed). This copy is now
  // outdated, so take the button down; refreshing the tab loads the current version.
  // The keyboard shortcut (manifest.json "commands", Alt+Shift+S unless changed), passed on by
  // background.js and bridge.js: it opens the grid, and closes it again when it's open.
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.ytms !== 'open-grid' || stopped) return;
    toggleModal();
  });

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.ytms !== 'stopped') return;
    stopped = true;
    observer.disconnect();
    document.getElementById(BTN_ID)?.remove();
  });
})();
