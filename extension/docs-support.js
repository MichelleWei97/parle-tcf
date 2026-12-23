// Docs canvas selections are not reliably available through the DOM.
// Clipboard playback is an explicit, optional command restricted to Docs editors.
(function(){
  'use strict';
  function isDocsEditorUrl(raw) {
    try {
      const u = new URL(raw);
      return u.origin === 'https://docs.google.com' &&
        /^\/document\/(?:u\/\d+\/)?d\/[A-Za-z0-9_-]+\/edit\/?$/.test(u.pathname);
    } catch { return false; }
  }
  function clipboardText(reply) {
    if (!reply?.ok) throw Error(reply?.error || '无法读取剪贴板，请重新复制法语文字。');
    const text = typeof reply.text === 'string' ? reply.text.replace(/\s+/gu,' ').trim() : '';
    if (!text) throw Error('剪贴板没有文字，请先在 Google Docs 中复制法语选区。');
    if (text.length > 1000) throw Error('一次最多朗读 1000 个字符，请缩短选区后重新复制。');
    return text;
  }
  async function readCopiedText({tabId,url,allowed,active,current,read,speak,notice}) {
    if (tabId == null || !isDocsEditorUrl(url)) return false;
    try {
      if (!current() || !await active()) return false;
      if (!await allowed()) throw Error('请打开 Parle TCF 设置，授权 Google Docs 剪贴板朗读。');
      if (!current() || !await active()) return false;
      const text = clipboardText(await read());
      if (!current() || !await active() || !await allowed() || !current()) return false;
      await speak(text);
      return true;
    } catch (e) {
      if (current() && await active()) notice(e.message);
      return false;
    }
  }
  const api={isDocsEditorUrl,clipboardText,readCopiedText};
  if (typeof module==='object' && module.exports) module.exports=api;
  else self.ParleDocs=api;
})();
