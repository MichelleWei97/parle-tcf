importScripts('docs-support.js');
const DEFAULTS = {engine: 'native', voice: '', rate: 0.9, repeat: 1, floating: true, cloudVoice: 'fr-FR-Neural2-A', token: ''};
const OFFSCREEN = 'offscreen.html';
let creating, epoch = 0, controller, docsCommand = 0;
const settings = async () => chrome.storage.local.get(DEFAULTS);
chrome.storage.local.setAccessLevel({accessLevel: 'TRUSTED_CONTEXTS'}).catch(console.warn);
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({id: 'parle-read', title: '朗读法语：%s', contexts: ['selection']}));
});
async function offscreenExists() {
  return (await chrome.runtime.getContexts({contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [chrome.runtime.getURL(OFFSCREEN)]})).length > 0;
}
async function ensureOffscreen() {
  if (await offscreenExists()) return;
  if (!creating) creating = chrome.offscreen.createDocument({url: OFFSCREEN, reasons: ['AUDIO_PLAYBACK','CLIPBOARD'], justification: 'Play French speech and read copied text only on the explicit Google Docs shortcut with optional permission'}).finally(() => creating = null);
  await creating;
}
async function stop() {
  const id = ++epoch;
  controller?.abort();
  chrome.tts.stop();
  if (await offscreenExists() && id === epoch) await chrome.runtime.sendMessage({target:'audio', type:'stop'}).catch(()=>{});
  return id;
}
function clean(text) { return String(text || '').replace(/\s+/g, ' ').trim(); }
function notify(target, message) {
  if (target?.tabId != null) chrome.tabs.sendMessage(target.tabId, {type:'parle-status', message}, {frameId: target.frameId || 0}).catch(()=>{});
}
async function nativeVoice(s) {
  const voices = await chrome.tts.getVoices();
  const french = voices.filter(v => /^fr(?:[-_]|$)/i.test(v.lang || ''));
  return french.find(v => v.voiceName === s.voice) ||
    french.find(v => /^fr[-_]FR$/i.test(v.lang) && !v.remote) ||
    french.find(v => !v.remote) ||
    french.find(v => /^fr[-_]FR$/i.test(v.lang)) || french[0];
}
async function speak(raw, target) {
  const text = clean(raw);
  if (!text) throw Error('请先选中法语文字。');
  if (text.length > 1000) throw Error('一次最多朗读 1000 个字符，请缩短选区。');
  const id = await stop(), s = await settings();
  if (id !== epoch) return;
  const rate = Math.max(.5, Math.min(1.5, Number(s.rate) || .9));
  const repeat = Math.max(1, Math.min(3, Number(s.repeat) || 1));
  if (s.engine === 'cloud') {
    if (!s.token) throw Error('请先在插件设置中填写本地服务 Token。');
    if (!await chrome.permissions.contains({origins:['http://127.0.0.1:8765/*']})) throw Error('请在设置中授权本地服务。');
    controller = new AbortController();
    try {
      const res = await fetch('http://127.0.0.1:8765/speak', {method:'POST', headers:{'Content-Type':'application/json', 'Authorization':'Bearer '+s.token}, body:JSON.stringify({text, voice:s.cloudVoice, rate}), signal:controller.signal});
      const data = await res.json();
      if (!res.ok) throw Error(data.error || 'Google Cloud 朗读失败');
      if (id !== epoch) return;
      await ensureOffscreen();
      if (id !== epoch) return;
      const reply = await chrome.runtime.sendMessage({target:'audio', type:'play', audio:data.audio, repeat});
      if (!reply?.ok) throw Error(reply?.error || '音频播放失败');
      notify(target, data.cached ? '正在朗读 缓存' : '正在朗读 Google Cloud');
    } catch (err) {
      if (err.name === 'AbortError' || id !== epoch) return;
      if (err instanceof TypeError) throw Error('无法连接本地服务，请确认 server.py 已启动。');
      throw err;
    }
  } else {
    const voice = await nativeVoice(s);
    if (id !== epoch) return;
    if (!voice) throw Error('找不到法语语音。请在 Mac 的辅助功能中下载 French (France) 语音。');
    let remaining = repeat;
    function next() {
      if (id !== epoch || remaining-- <= 0) return;
      chrome.tts.speak(text, {voiceName: voice.voiceName, lang:voice.lang, rate, enqueue:false, onEvent:e=>{
        if (id !== epoch) return;
        if(e.type === 'end') next();
        if(e.type === 'error') notify(target, e.errorMessage || '朗读失败');
      }}, () => {if(chrome.runtime.lastError) notify(target, chrome.runtime.lastError.message);});
    }
    next();
  }
}
const run = (text, target) => speak(text, target).catch(e=>notify(target, e.message));
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'parle-read') run(info.selectionText, {tabId:tab.id, frameId:info.frameId});
});
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  const command = ++docsCommand;
  if (cmd === 'stop-reading') return stop();
  if (cmd === 'read-docs-clipboard') {
    const startEpoch = epoch;
    const notice = message => chrome.tabs.sendMessage(tab.id,{type:'parle-docs-status',message},{frameId:0}).catch(()=>{});
    const active = async () => {
      const [current] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
      return current?.id === tab?.id && current?.url === tab?.url && ParleDocs.isDocsEditorUrl(current?.url);
    };
    await ParleDocs.readCopiedText({
      tabId:tab?.id,url:tab?.url,
      current:()=>command===docsCommand && startEpoch===epoch,
      active,
      allowed:()=>chrome.permissions.contains({permissions:['clipboardRead']}),
      read:async()=>{
        await ensureOffscreen();
        if(command!==docsCommand || startEpoch!==epoch || !await active()) return {ok:false};
        if(!await chrome.permissions.contains({permissions:['clipboardRead']})) return {ok:false};
        if(command!==docsCommand || startEpoch!==epoch) return {ok:false};
        return chrome.runtime.sendMessage({target:'docs-clipboard',type:'read'});
      },
      speak:async text=>{
        try {await speak(text,{tabId:tab.id,frameId:0});notice('正在朗读已复制的文字');}
        catch(error){notice(error.message);}
      },
      notice
    });
    return;
  }
  if (cmd === 'read-selection' && tab?.id != null) {
    if (ParleDocs.isDocsEditorUrl(tab.url)) {
      try { await chrome.tabs.sendMessage(tab.id,{type:'parle-docs-shortcut'},{frameId:0}); } catch {}
      return;
    }
    // The focused frame handles the command, not every iframe.
    try { await chrome.tabs.sendMessage(tab.id, {type:'parle-shortcut'}); } catch {}
  }
});
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (msg.target === 'audio' || msg.target === 'docs-clipboard' || sender.id !== chrome.runtime.id) return;
  const trusted = (sender.url || '').startsWith(chrome.runtime.getURL(''));
  if (msg.type === 'parle-config') {
    settings().then(s=>respond({floating:s.floating})).catch(()=>respond({floating:true})); return true;
  }
  if (msg.type === 'parle-stop') { stop().then(()=>respond({ok:true})).catch(e=>respond({ok:false,error:e.message})); return true; }
  if (msg.type === 'parle-speak') {
    const target = sender.tab ? {tabId:sender.tab.id, frameId:sender.frameId} : null;
    speak(msg.text,target).then(()=>respond({ok:true})).catch(e=>respond({ok:false,error:e.message})); return true;
  }
  if (msg.type === 'parle-voices' && trusted) {
    chrome.tts.getVoices().then(v=>respond(v.filter(x=>/^fr(?:[-_]|$)/i.test(x.lang||'')))); return true;
  }
});

// Optional BonTCF auto-reading mode. Existing playback is unchanged.
importScripts('auto-settings.js');
