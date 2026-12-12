// Settings schema shared by the page script (content.js), the storage bridge (bridge.js) and the popup.
// Options are [value, label] pairs so their order is kept (object keys like "3" would sort first).
globalThis.YTMS_SETTINGS = (() => {
  const OPTIONS = {
    sort: [
      ['recent', 'Recently saved to'],
      ['az', 'Name A → Z'],
      ['za', 'Name Z → A'],
    ],
    columns: [
      ['auto', 'Auto'],
      ['3', '3'],
      ['4', '4'],
      ['5', '5'],
      ['6', '6'],
    ],
    size: [
      ['small', 'Small'],
      ['medium', 'Medium'],
      ['large', 'Large'],
    ],
    // How grouped categories show: a heading over a row of their playlists, or a folder card in the
    // grid that opens in place.
    categoryStyle: [
      ['rows', 'Rows'],
      ['folders', 'Folders'],
    ],
    // What closing the grid (clicking outside it, ✕ or Esc) does with ticks that aren't saved yet:
    // save them in the background, throw them away, or ask first.
    onClose: [
      ['save', 'Save'],
      ['discard', 'Discard'],
      ['ask', 'Ask'],
    ],
  };
  // onClose: see OPTIONS. It replaced the switch "Ask before discarding changes" (confirmDiscard) in
  // 1.5.1: a stored confirmDiscard of true becomes "ask", anything else "save".
  // hideYtSave: hides YouTube's own Save button under the video, leaving Save+ (off unless chosen).
  // favorites: ids of the playlists starred in the grid, which go at the top of it. Capped so the
  // settings stay within sync storage's 8 KB per item (an id is about 36 characters).
  // pinStarred: starred playlists go first. groupByCategory: the grid shows each category under its
  // own heading (once there are categories).
  const DEFAULTS = {
    sort: 'recent', columns: 'auto', size: 'medium', thumbnails: true, onClose: 'save', hideYtSave: false,
    favorites: [], pinStarred: true, groupByCategory: true, categoryStyle: 'rows',
  };
  const MAX_FAVORITES = 150;
  // v: the settings' version. Before 1.3.4 (no v) asking was the default, and saving any setting
  // stored confirmDiscard as true, so a stored true there almost always just meant "never changed":
  // those settings start from the new default instead. From v 2 on, what's stored is a choice.
  const VERSION = 2;

  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const pick = (key) => (OPTIONS[key].some(([value]) => value === s[key]) ? s[key] : DEFAULTS[key]);
    const flag = (key) => (typeof s[key] === 'boolean' ? s[key] : DEFAULTS[key]);
    return {
      sort: pick('sort'),
      columns: pick('columns'),
      size: pick('size'),
      categoryStyle: pick('categoryStyle'),
      thumbnails: flag('thumbnails'),
      hideYtSave: flag('hideYtSave'),
      pinStarred: flag('pinStarred'),
      groupByCategory: flag('groupByCategory'),
      onClose: OPTIONS.onClose.some(([value]) => value === s.onClose) ? s.onClose
        : s.v >= 2 && s.confirmDiscard === true ? 'ask' : DEFAULTS.onClose,
      favorites: Array.isArray(s.favorites)
        ? [...new Set(s.favorites.filter((id) => typeof id === 'string' && /^[\w-]{2,64}$/.test(id)))].slice(0, MAX_FAVORITES)
        : [],
      v: VERSION,
    };
  }

  // Categories: { list: [{ id, name, color }] in the user's order, of: { playlistId: categoryId } }.
  // One category per playlist. bridge.js keeps each category in a sync storage item of its own
  // ("cat:<id>", see there), because one item holds at most 8 KB: about 200 playlist ids, hence
  // MAX_PER_CATEGORY. Colors are names; content.js has the shades for light and dark.
  const COLORS = ['blue', 'green', 'amber', 'red', 'purple', 'teal', 'pink', 'slate'];
  const MAX_CATEGORIES = 20;
  const MAX_PER_CATEGORY = 200;
  const MAX_NAME = 30;
  const PLAYLIST_ID = /^[\w-]{2,64}$/;

  function normalizeCategories(raw) {
    const list = [];
    const ids = new Set();
    for (const c of Array.isArray(raw?.list) ? raw.list : []) {
      const name = typeof c?.name === 'string' ? c.name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) : '';
      if (!name || typeof c.id !== 'string' || !/^[\w-]{1,24}$/.test(c.id) || ids.has(c.id)) continue;
      ids.add(c.id);
      list.push({ id: c.id, name, color: COLORS.includes(c.color) ? c.color : COLORS[list.length % COLORS.length] });
      if (list.length >= MAX_CATEGORIES) break;
    }
    const of = {};
    const counts = {};
    const raws = raw?.of && typeof raw.of === 'object' ? raw.of : {};
    for (const [pid, cid] of Object.entries(raws)) {
      if (!PLAYLIST_ID.test(pid) || !ids.has(cid)) continue;
      counts[cid] = (counts[cid] || 0) + 1;
      if (counts[cid] <= MAX_PER_CATEGORY) of[pid] = cid;
    }
    return { list, of };
  }

  // KEY: chrome.storage.sync key. ATTR / CATS_ATTR: <html> attributes the bridge mirrors the settings
  // and the categories into for the page script.
  return {
    KEY: 'settings', ATTR: 'data-ytms-settings', CATS_ATTR: 'data-ytms-categories', CAT_PREFIX: 'cat:',
    OPTIONS, DEFAULTS, MAX_FAVORITES, COLORS, MAX_CATEGORIES, MAX_PER_CATEGORY, MAX_NAME,
    normalize, normalizeCategories,
  };
})();
