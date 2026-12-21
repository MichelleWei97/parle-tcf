// Isolated configuration for the optional automatic reader. Never reads credentials.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message.type !== 'parle-auto-config') return;
  chrome.storage.local.get({readingMode:'manual'}).then(s => respond({enabled:s.readingMode === 'auto'}))
    .catch(() => respond({enabled:false}));
  return true;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.readingMode) return;
  const enabled = changes.readingMode.newValue === 'auto';
  // URL access isn't needed; only the dedicated BonTCF content script listens.
  chrome.tabs.query({}).then(tabs => Promise.allSettled(tabs.filter(t => t.id != null).map(t =>
    chrome.tabs.sendMessage(t.id, {type:'parle-auto-mode', enabled}, {frameId:0})
  ))).catch(() => {});
});
