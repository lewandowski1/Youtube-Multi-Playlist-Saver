// Storage bridge. content.js runs in the page's MAIN world, which has no chrome.storage,
// so this isolated-world script relays settings both ways:
//   chrome.storage.sync  ->  <html data-ytms-settings="...">  (content.js watches the attribute)
//   window.postMessage({ ytms: 'save-settings' })  ->  chrome.storage.sync
// and passes on the keyboard shortcut from background.js ({ ytms: 'open-grid' }). The categories go
// the same way, through their own attribute and message ({ ytms: 'save-categories' }).
(() => {
  // The extension API: `browser` in Firefox, `chrome` in Chrome. Both return promises.
  const ext = globalThis.browser ?? globalThis.chrome;
  const { KEY, ATTR, CATS_ATTR, CAT_PREFIX, normalize, normalizeCategories } = globalThis.YTMS_SETTINGS;

  const publish = (settings) => document.documentElement.setAttribute(ATTR, JSON.stringify(normalize(settings)));

  ext.storage.sync.get(KEY).then((stored) => publish(stored[KEY]));
  ext.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes[KEY]) publish(changes[KEY].newValue);
  });

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.ytms !== 'save-settings') return;
    ext.storage.sync.set({ [KEY]: normalize(e.data.settings) });
  });

  // ---------- categories ----------
  // Stored one per sync item, "cat:<id>" = { n: name, c: color, o: position, p: [playlist ids] }, so
  // no item comes near sync storage's 8 KB limit. A save writes only the items that changed.
  let storedCats = {}; // item key -> its JSON, as last read

  function publishCats(all) {
    const list = [];
    const of = {};
    storedCats = {};
    for (const [key, value] of Object.entries(all ?? {})) {
      if (!key.startsWith(CAT_PREFIX) || !value || typeof value !== 'object') continue;
      storedCats[key] = JSON.stringify(value);
      const id = key.slice(CAT_PREFIX.length);
      list.push({ id, name: value.n, color: value.c, order: Number(value.o) || 0 });
      for (const pid of Array.isArray(value.p) ? value.p : []) of[pid] = id;
    }
    list.sort((a, b) => a.order - b.order);
    document.documentElement.setAttribute(CATS_ATTR, JSON.stringify(normalizeCategories({ list, of })));
  }

  ext.storage.sync.get(null).then(publishCats);
  ext.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && Object.keys(changes).some((key) => key.startsWith(CAT_PREFIX))) ext.storage.sync.get(null).then(publishCats);
  });

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.ytms !== 'save-categories') return;
    const { list, of } = normalizeCategories(e.data.categories);
    const items = {};
    list.forEach((c, o) => { items[CAT_PREFIX + c.id] = { n: c.name, c: c.color, o, p: [] }; });
    for (const [pid, cid] of Object.entries(of)) items[CAT_PREFIX + cid].p.push(pid);
    const changed = Object.fromEntries(Object.entries(items).filter(([key, value]) => storedCats[key] !== JSON.stringify(value)));
    const removed = Object.keys(storedCats).filter((key) => !items[key]);
    if (Object.keys(changed).length) ext.storage.sync.set(changed);
    if (removed.length) ext.storage.sync.remove(removed);
  });

  ext.runtime.onMessage.addListener((message) => {
    if (message?.ytms === 'open-grid') window.postMessage({ ytms: 'open-grid' }, location.origin);
  });

  // When the extension is reloaded, updated or switched off, Chrome leaves the scripts in open
  // tabs running with the old code. Spot that (the extension APIs go away) and tell content.js.
  const alive = setInterval(() => {
    if (ext.runtime?.id) return;
    clearInterval(alive);
    window.postMessage({ ytms: 'stopped' }, location.origin);
  }, 2000);
})();
