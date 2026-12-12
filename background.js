// The keyboard shortcut for the grid (manifest.json "commands"; people can change it in
// chrome://extensions/shortcuts, or Firefox's add-ons page). It's sent to the tab, where bridge.js
// passes it on to content.js, which opens the grid (or closes it, when it's open).
const ext = globalThis.browser ?? globalThis.chrome;

ext.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'open-grid') return;
  const id = tab?.id ?? (await ext.tabs.query({ active: true, currentWindow: true }))[0]?.id;
  if (id == null) return;
  // Not a YouTube tab, or one opened before the extension was installed or updated: nothing to do.
  ext.tabs.sendMessage(id, { ytms: 'open-grid' }).catch(() => {});
});
