(() => {
  const MARGIN = 8;
  function clampPosition(position, size, viewport) {
    const axis = (value, length, available) => {
      const margin = Math.min(MARGIN, Math.max(0, (available-length)/2));
      return Math.max(margin, Math.min(Math.max(margin, available-length-margin), value));
    };
    return {left:axis(position.left,size.width,viewport.width),
      top:axis(position.top,size.height,viewport.height)};
  }
  function dragPosition(origin, start, pointer) {
    return {left:origin.left+pointer.x-start.x, top:origin.top+pointer.y-start.y};
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {clampPosition, dragPosition};
    return;
  }
  let enabled = true, selected = '', timer, statusTimer, seq = 0;
  let manualPosition = null, drag = null;
  const host = document.createElement('div');
  host.style.cssText = 'all:initial!important;position:fixed!important;z-index:2147483647!important;display:none!important;';
  const root = host.attachShadow({mode:'closed'});
  root.innerHTML = `<style>
    :host{font-family:system-ui,sans-serif;color:#334d70}
    .bar{display:flex;align-items:center;gap:3px;background:#f1f7ff;border:1px solid #b8d4f1;padding:4px;border-radius:13px;box-shadow:0 4px 16px #6586ae35;white-space:nowrap}
    button{font:650 13px system-ui;color:#43668e;background:none;border:0;border-radius:9px;padding:7px 10px;cursor:pointer}
    button:hover,button:focus-visible{background:#dcecff;outline:2px solid #83aada;outline-offset:1px}
    #move{font-size:18px;line-height:1;cursor:grab;padding:8px 5px;touch-action:none;user-select:none;color:#6385a6}
    #move:active{cursor:grabbing;background:#dcecff}
    #play{background:#d4e9ff;color:#345b85}#play:hover{background:#c6e2ff}#stop{background:#f8dce8;color:#8b4b73}
    #status{font:12px system-ui;max-width:240px;white-space:normal;padding:0 7px}
    #status:empty{display:none}
    </style><div class="bar"><button id="move" title="拖动移动 · 双击恢复默认位置" aria-label="移动朗读框（方向键移动，回车恢复默认位置）">⠿</button><button id="play" title="朗读所选法语">🔊 朗读</button><button id="stop" title="停止">■</button><span id="status" role="status"></span></div>`;
  document.documentElement.append(host);
  const play = root.querySelector('#play'), status = root.querySelector('#status'), move = root.querySelector('#move');
  function place(position) {
    const rect = host.getBoundingClientRect();
    const bounded = clampPosition(position,rect,{width:innerWidth,height:innerHeight});
    host.style.setProperty('left', bounded.left+'px','important');
    host.style.setProperty('top', bounded.top+'px','important');
    return bounded;
  }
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
    if(drag) return;
    if(!enabled) return hide();
    const item = selection();
    if(!item || item.text.length > 1000) return hide();
    selected = item.text;
    status.textContent='';
    host.style.setProperty('display','block','important');
    const w = host.getBoundingClientRect().width, h = host.getBoundingClientRect().height;
    if (manualPosition) {
      place(manualPosition);
    } else {
      const top = item.rect.bottom+h+8 < innerHeight ? item.rect.bottom+7 : item.rect.top-h-7;
      place({left:item.rect.right-w, top});
    }
  }
  function report(msg){
    clearTimeout(statusTimer); status.textContent=msg;
    if(manualPosition && host.getClientRects().length) place(manualPosition);
    statusTimer=setTimeout(()=>status.textContent='',4500);
  }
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
  // Drag only the dedicated grip. Keep the original selection and button actions intact.
  move.addEventListener('pointerdown',e=>{
    if(e.button !== 0 || !e.isPrimary || drag) return;
    e.preventDefault();e.stopPropagation();
    clearTimeout(timer);
    const rect = host.getBoundingClientRect();
    drag = {id:e.pointerId, origin:{left:rect.left,top:rect.top}, start:{x:e.clientX,y:e.clientY}, moved:false};
    move.setPointerCapture(e.pointerId);
  });
  move.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    e.preventDefault();e.stopPropagation();
    const pointer = {x:e.clientX,y:e.clientY};
    if(!drag.moved && Math.hypot(pointer.x-drag.start.x,pointer.y-drag.start.y)<3) return;
    drag.moved=true;
    manualPosition=place(dragPosition(drag.origin,drag.start,pointer));
  });
  function endDrag(e){
    if(!drag || e.pointerId!==drag.id) return;
    e.stopPropagation();
    drag=null;
  }
  move.addEventListener('pointerup',endDrag);
  move.addEventListener('pointercancel',endDrag);
  move.addEventListener('lostpointercapture',endDrag);
  function resetPosition(){manualPosition=null;refresh();}
  move.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();resetPosition();});
  move.addEventListener('keydown',e=>{
    const directions={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]};
    const delta=directions[e.key];
    if(!delta) return;
    e.preventDefault();e.stopPropagation();
    const rect=host.getBoundingClientRect();
    manualPosition=place({left:rect.left+delta[0],top:rect.top+delta[1]});
  });
  move.addEventListener('click',e=>{if(e.detail===0) resetPosition();});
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
