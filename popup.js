// The extension API: `browser` in Firefox, `chrome` in Chrome. Both return promises.
const ext = globalThis.browser ?? globalThis.chrome;

// The popup's three link buttons: the donate page (Ko-fi and crypto), the website and X. While a link is null its button shows
// "Coming soon".
const LINKS = {
  donate: 'https://nikma.xyz/donate/',
  website: 'https://nikma.xyz',
  contact: 'https://x.com/xnikma',
};

const { KEY, OPTIONS, normalize } = globalThis.YTMS_SETTINGS;
let settings = normalize(null);

function save(patch) {
  settings = { ...settings, ...patch };
  ext.storage.sync.set({ [KEY]: settings }); // bridge.js forwards it to open YouTube tabs
}

// What "Unsaved ticks" does, under it.
const ON_CLOSE_HINTS = {
  save: 'Clicking outside the grid, ✕ or Esc saves your ticks in the background.',
  discard: 'Clicking outside the grid, ✕ or Esc throws your ticks away.',
  ask: 'Clicking outside the grid, ✕ or Esc asks before throwing your ticks away.',
};

function render() {
  for (const input of document.querySelectorAll('.switch')) input.checked = settings[input.dataset.setting];
  document.getElementById('onClose-hint').textContent = `${ON_CLOSE_HINTS[settings.onClose]} Save always saves, Cancel always discards.`;
  document.getElementById('sort').value = settings.sort;
  for (const input of document.querySelectorAll('.seg input')) input.checked = settings[input.name] === input.value;
}

// Segmented controls and the sort select are built from the shared option lists.
for (const group of document.querySelectorAll('.seg')) {
  const key = group.dataset.setting;
  for (const [value, label] of OPTIONS[key]) {
    const input = document.createElement('input');
    Object.assign(input, { type: 'radio', name: key, value });
    input.addEventListener('change', () => save({ [key]: value }));
    const text = document.createElement('span');
    text.textContent = label;
    const option = document.createElement('label');
    option.append(input, text);
    group.append(option);
  }
}

const sort = document.getElementById('sort');
for (const [value, label] of OPTIONS.sort) sort.append(new Option(label, value));
sort.addEventListener('change', () => save({ sort: sort.value }));

for (const input of document.querySelectorAll('.switch')) {
  input.addEventListener('change', () => save({ [input.dataset.setting]: input.checked }));
}

for (const [id, url] of Object.entries(LINKS)) {
  const link = document.getElementById(id);
  if (url) {
    link.href = url;
    continue;
  }
  link.classList.add('soon');
  link.setAttribute('aria-disabled', 'true');
  const badge = document.createElement('span');
  badge.className = 'badge';
  badge.textContent = 'Coming soon';
  link.append(badge);
}

// The grid's keyboard shortcut. The browser keeps it (it can be changed, or taken by another
// extension), so it's read from there, and changed on the browser's own shortcuts page.
const shortcut = document.getElementById('shortcut');
ext.commands.getAll().then((commands) => {
  shortcut.textContent = commands.find((c) => c.name === 'open-grid')?.shortcut || 'Not set';
});
document.getElementById('shortcut-change').addEventListener('click', () => {
  if (ext.commands.openShortcutSettings) ext.commands.openShortcutSettings(); // Firefox
  else ext.tabs.create({ url: 'chrome://extensions/shortcuts' });
  window.close();
});

document.getElementById('version').textContent = ext.runtime.getManifest().version;

render();
ext.storage.sync.get(KEY).then((stored) => {
  settings = normalize(stored[KEY]);
  render();
});
// Kept up to date, so saving a switch here never puts back an older list of starred playlists.
ext.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !changes[KEY]) return;
  settings = normalize(changes[KEY].newValue);
  render();
});
