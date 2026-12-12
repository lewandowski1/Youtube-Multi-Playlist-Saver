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
  };
  // confirmDiscard: closing the grid with unsaved changes asks before throwing them away. Off (the
  // default since 1.3.4), closing saves them instead, in the background.
  // hideYtSave: hides YouTube's own Save button under the video, leaving Save+ (off unless chosen).
  // favorites: ids of the playlists starred in the grid, which go at the top of it. Capped so the
  // settings stay within sync storage's 8 KB per item (an id is about 36 characters).
  const DEFAULTS = { sort: 'recent', columns: 'auto', size: 'medium', thumbnails: true, confirmDiscard: false, hideYtSave: false, favorites: [] };
  const MAX_FAVORITES = 150;
  // v: the settings' version. Before 1.3.4 (no v) "ask" was the default, and saving any setting stored
  // it as true, so a stored true there almost always just meant "never changed": those settings start
  // from the new default instead. From v 2 on, what's stored is a choice and is kept.
  const VERSION = 2;

  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const pick = (key) => (OPTIONS[key].some(([value]) => value === s[key]) ? s[key] : DEFAULTS[key]);
    const flag = (key) => (typeof s[key] === 'boolean' ? s[key] : DEFAULTS[key]);
    return {
      sort: pick('sort'),
      columns: pick('columns'),
      size: pick('size'),
      thumbnails: flag('thumbnails'),
      hideYtSave: flag('hideYtSave'),
      confirmDiscard: s.v >= VERSION ? flag('confirmDiscard') : DEFAULTS.confirmDiscard,
      favorites: Array.isArray(s.favorites)
        ? [...new Set(s.favorites.filter((id) => typeof id === 'string' && /^[\w-]{2,64}$/.test(id)))].slice(0, MAX_FAVORITES)
        : [],
      v: VERSION,
    };
  }

  // KEY: chrome.storage.sync key. ATTR: <html> attribute the bridge mirrors settings into for the page script.
  return { KEY: 'settings', ATTR: 'data-ytms-settings', OPTIONS, DEFAULTS, MAX_FAVORITES, normalize };
})();
