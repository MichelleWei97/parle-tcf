(() => {
  let enabled = true, selected = '', timer, statusTimer, seq = 0;
  const host = document.createElement('div');
  host.style.cssText = 'all:initial!important;position:fixed!important;z-index:2147483647!important;display:none!important;';
  const root = host.attachShadow({mode:'closed'});
  root.innerHTML = `<style>
    :host{font-family:system-ui,sans-serif;color:#334d70}
    .bar{display:flex;align-items:center;gap:3px;background:#f1f7ff;border:1px solid #b8d4f1;padding:4px;border-radius:13px;box-shadow:0 4px 16px #6586ae35;white-space:nowrap}
    button{font:650 13px system-ui;color:#43668e;background:none;border:0;border-radius:9px;padding:7px 10px;cursor:pointer}
    button:hover,button:focus-visible{background:#dcecff;outline:2px solid #83aada;outline-offset:1px}
    #play{background:#d4e9ff;color:#345b85}#play:hover{background:#c6e2ff}#stop{background:#f8dce8;color:#8b4b73}
    #status{font:12px system-ui;max-width:240px;white-space:normal;padding:0 7px}
    #status:empty{display:none}
    </style><div class="bar"><button id="play" title="朗读所选法语">🔊 朗读</button><button id="stop" title="停止">■</button><span id="status" role="status"></span></div>`;
  document.documentElement.append(host);
  const play = root.querySelector('#play'), status = root.querySelector('#status');
  function hide(){host.style.setProperty('display','none','important');}
  function selection() {
    const sel = window.getSelection();
    const el = document.activeElement;
    if (el?.matches('input[type=password]')) return null;
    if (el?.matches('textarea,input') && typeof el.selectionStart === 'number') {
      const text = el.value.slice(el.selectionStart,el.selectionEnd).trim();
      return text ? {text,rect:el.getBoundingClientRect()} : null;
    }
    const text = sel?.toString().trim();
    if (!text || !sel.rangeCount) return null;
    return {text,rect:sel.getRangeAt(0).getBoundingClientRect()};
  }
  function refresh(){
    if(!enabled) return hide();
    const item = selection();
    if(!item || item.text.length > 1000) return hide();
    selected = item.text;
    status.textContent='';
    host.style.setProperty('display','block','important');
    const w = host.getBoundingClientRect().width, h = host.getBoundingClientRect().height;
    const left = Math.max(8, Math.min(innerWidth-w-8, item.rect.right-w));
    const top = item.rect.bottom+h+8 < innerHeight ? item.rect.bottom+7 : Math.max(8,item.rect.top-h-7);
    host.style.setProperty('left', left+'px','important');
    host.style.setProperty('top', top+'px','important');
  }
  function report(msg){clearTimeout(statusTimer); status.textContent=msg; statusTimer=setTimeout(()=>status.textContent='',4500);}
  async function read(text){
    const id=++seq;
    if(!text) return;
    report('…');
    try{
      const r = await chrome.runtime.sendMessage({type:'parle-speak',text});
      if(id!==seq) return;
      if(!r?.ok) report(r?.error||'无法朗读'); else if(status.textContent==='…') report('正在朗读');
    }catch{if(id===seq) report('请刷新网页后重试');}
  }
  root.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();});
  play.addEventListener('click',()=>read(selected));
  root.querySelector('#stop').addEventListener('click',()=>{++seq;chrome.runtime.sendMessage({type:'parle-stop'}).catch(()=>{});report('已停止');});
  document.addEventListener('selectionchange',()=>{clearTimeout(timer);timer=setTimeout(refresh,130);});
  document.addEventListener('pointerup',e=>{if(e.target!==host){clearTimeout(timer);timer=setTimeout(refresh,30);}});
  document.addEventListener('scroll',hide,true);
  window.addEventListener('resize',hide);
  chrome.runtime.onMessage.addListener(msg=>{
    if(msg.type==='parle-status') report(msg.message);
    if(msg.type==='parle-shortcut' && document.hasFocus()){
      const item=selection();
      if(item){selected=item.text;read(selected);}
    }
  });
  chrome.runtime.sendMessage({type:'parle-config'}).then(s=>{enabled=s?.floating!==false;}).catch(()=>{});
  chrome.storage.onChanged.addListener(ch=>{if(ch.floating){enabled=ch.floating.newValue!==false;if(!enabled)hide();}});
})();
