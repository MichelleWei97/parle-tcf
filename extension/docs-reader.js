// Only loaded in Google Docs; never reads the system clipboard itself.
(() => {
  const normalize = text => String(text || '').replace(/\s+/gu,' ').trim();
  let notice, timer;
  function show(text) {
    if (!notice) {
      notice=document.createElement('div');
      notice.setAttribute('role','status');
      notice.style.cssText='all:initial!important;position:fixed!important;bottom:18px!important;right:18px!important;max-width:320px!important;padding:12px 15px!important;border-radius:12px!important;background:#eef6ff!important;color:#334d70!important;border:1px solid #b8d4f1!important;box-shadow:0 4px 16px #6586ae35!important;font:14px/1.4 system-ui!important;z-index:2147483647!important;pointer-events:none!important;';
    }
    notice.textContent='Parle TCF：'+text;
    document.documentElement.appendChild(notice);
    clearTimeout(timer);
    timer=setTimeout(()=>notice.remove(),6000);
  }
  chrome.runtime.onMessage.addListener((msg,sender)=>{
    if(sender.id!==chrome.runtime.id) return;
    if(msg.type==='parle-docs-status') show(msg.message);
    if(msg.type!=='parle-docs-shortcut') return;
    // Some Docs views expose a real DOM selection. Never guess canvas text.
    const el=document.activeElement;
    const selection=window.getSelection();
    const text=el?.matches('input,textarea,[contenteditable]') ? '' : normalize(selection?.toString());
    if(!text){
      show('Google Docs 正文请先复制选区，再按 Option/Alt + Shift + D 朗读。首次需在插件中授权。');
      return;
    }
    if(text.length>1000){show('一次最多朗读 1000 个字符，请缩短选区。');return;}
    chrome.runtime.sendMessage({type:'parle-speak',text}).then(reply=>{
      show(reply?.ok?'正在朗读':reply?.error||'无法朗读');
    }).catch(()=>show('请刷新 Google Docs 后重试。'));
  });
})();
