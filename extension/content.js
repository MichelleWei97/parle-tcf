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
  const clean = text => String(text || '').replace(/\s+/gu,' ').trim();
  function practicePage(hostname, pathname) {
    return ['www.bontcf.com','bontcf.com'].includes(hostname) &&
      /^\/practice\/(reading|listening)\/(dedupe|flashcards)(?:\/|$)/.test(pathname);
  }
  function visible(el, doc) {
    if (!el || !el.getClientRects().length) return false;
    for (let n=el; n && n.nodeType===1; n=n.parentElement) {
      if(n.hidden || n.getAttribute('aria-hidden')==='true') return false;
      const css = doc.defaultView.getComputedStyle(n);
      if(css.display==='none' || css.visibility!=='visible' || Number(css.opacity)===0) return false;
    }
    return true;
  }
  function visibleFrench(el,doc) {
    if(!visible(el,doc)) return '';
    const text=clean(el.innerText ?? el.textContent);
    return /\p{Script=Han}/u.test(text) ? '' : text;
  }
  function isFlashcards(pathname) {
    return /^\/practice\/(reading|listening)\/flashcards(?:\/|$)/.test(pathname);
  }
  function formatQuestion(question,source,rows,unrevealedMessage='请先点击「显示答案」') {
    if(rows.length!==4 || rows.some(r=>!r.text) || rows.map(r=>r.label).join('')!=='ABCD')
      return {error:'暂未识别到完整的 A/B/C/D 选项'};
    const correct=rows.filter(r=>r.correct);
    if(correct.length!==1) return {error:unrevealedMessage};
    const lines=['题目：',question,'','原文：',source.length?source.join('\n\n'):'（当前未显示法语原文）','','选项：',
      ...rows.map(r=>r.label+'. '+r.text+(r.correct?' ✅ 正确答案':'')),'','正确答案：'+correct[0].label+'. '+correct[0].text];
    return {text:lines.join('\n'),hasSource:source.length>0};
  }
  function copyFlashcard(doc) {
    const cards=[...doc.querySelectorAll('.card-stack .card')].filter(e=>visible(e,doc));
    if(cards.length!==1) return {error:'请等待闪卡切换完成'};
    const card=cards[0];
    // BonTCF flashcards expose answer attributes before revealing them. Only read
    // the attribute once the card is answered, when CSS visibly marks the option.
    if(!card.classList.contains('answered')) return {error:'请先选择答案，显示正确选项'};
    const questions=[...card.querySelectorAll('.question [data-field="fr"]')].map(e=>visibleFrench(e,doc)).filter(Boolean);
    const kind=card.getAttribute('data-kind');
    if(questions.length!==1 && !(questions.length===0 && kind==='listening'))
      return {error:'暂未识别到闪卡题目，请刷新网页'};
    const options=[...card.querySelectorAll('.zone-options .option-row')].filter(e=>visible(e,doc));
    const rows=options.map(row=>({
      label:visibleFrench(row.querySelector('.option-letter'),doc),
      text:visibleFrench(row.querySelector('.option-text[data-field="fr"]'),doc),
      correct:row.getAttribute('data-answer')==='correct'
    }));
    // An expanded, visible French passage/transcript only; never an answer explanation.
    const source=[...card.querySelectorAll('.reading-passage:not(.passage--hidden):not(.passage--clamp) [data-field="fr"], .transcript-section.expanded [data-field="fr"]')].map(e=>visibleFrench(e,doc)).filter(Boolean);
    const result=formatQuestion(questions[0]||'（当前未显示法语题干）',source,rows,'未识别到唯一已显示的正确选项');
    if(result.text && !source.length && card.querySelector('.reading-passage.passage--clamp'))
      result.text=result.text.replace('（当前未显示法语原文）','（原文处于折叠状态，请展开原文后再复制）');
    return result;
  }
  function copyQuestion(doc,pathname='') {
    if(isFlashcards(pathname)) return copyFlashcard(doc);
    const questions=[...doc.querySelectorAll('[data-field="content"]')].map(e=>visibleFrench(e,doc)).filter(Boolean);
    const options=[...doc.querySelectorAll('.ew-options .ew-opt')].filter(e=>visible(e,doc));
    if(questions.length!==1 || options.length!==4) return {error:'暂未识别到完整题目，请刷新网页'};
    const rows=options.map(option=>{
      const label=visibleFrench(option.querySelector('.ew-opt-header .ew-opt-letter'),doc);
      const text=visibleFrench(option.querySelector('.ew-opt-header .ew-opt-fr'),doc);
      const correct=option.classList.contains('ew-correct') && !option.classList.contains('ew-wrong') &&
        visibleFrench(option.querySelector('.ew-opt-header .ew-opt-verdict'),doc)==='✓';
      return {label,text,correct};
    });
    const source=[...doc.querySelectorAll('[data-field^="transcript:"]')].map(e=>visibleFrench(e,doc)).filter(Boolean);
    return formatQuestion(questions[0],source,rows);
  }
  async function writeClipboard(text,doc,navigator) {
    try {
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return;}
    }catch{} // Fallback for a page with clipboard restrictions.
    const sel=doc.getSelection(), ranges=[];
    const active=doc.activeElement;
    if(sel)for(let i=0;i<sel.rangeCount;i++)ranges.push(sel.getRangeAt(i).cloneRange());
    const input=doc.createElement('textarea');
    input.value=text;
    input.setAttribute('readonly','');
    input.style.cssText='position:fixed;top:0;left:-10000px;opacity:0';
    doc.body.append(input);
    try {
      input.select();
      if(!doc.execCommand('copy'))throw Error('无法写入剪贴板');
    }finally{
      input.remove();
      if(active?.isConnected)active.focus({preventScroll:true});
      if(sel){sel.removeAllRanges();for(const range of ranges)sel.addRange(range);}
    }
  }
  if (typeof module === 'object' && module.exports) {
    module.exports = {clampPosition, dragPosition, practicePage, copyQuestion, writeClipboard};
    return;
  }
  let enabled = true, selected = '', timer, statusTimer, seq = 0;
  let manualPosition = null, drag = null;
  const bonHost=window.top===window && ['www.bontcf.com','bontcf.com'].includes(location.hostname);
  const canCopy=()=>bonHost && practicePage(location.hostname,location.pathname) && !!document.querySelector(isFlashcards(location.pathname)?'.card-stack .card .option-row':'.ew-options .ew-opt');
  let wasCopyPage=false;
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
    #copy{background:#dcefdc;color:#386c4c;white-space:nowrap}#copy:hover{background:#cbe6ce}
    button[hidden]{display:none!important}button:disabled{opacity:.45;cursor:default}
    #status{font:12px system-ui;max-width:240px;white-space:normal;padding:0 7px}
    #status:empty{display:none}
    </style><div class="bar"><button id="move" title="拖动移动 双击恢复默认位置" aria-label="移动朗读框（方向键移动，回车恢复默认位置）">⠿</button><button id="play" title="朗读所选法语">🔊 朗读</button><button id="stop" title="停止">■</button><button id="copy" hidden title="一键复制题目、原文、全部选项和正确答案">📋 复制题目</button><span id="status" role="status"></span></div>`;
  document.documentElement.append(host);
  const play = root.querySelector('#play'), status = root.querySelector('#status'), move = root.querySelector('#move'), copy = root.querySelector('#copy');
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
    const copyPage=canCopy();
    wasCopyPage=copyPage;
    if(!enabled) return hide();
    copy.hidden=!copyPage;
    const item = selection();
    const valid=item && item.text.length<=1000;
    if(!valid && !copyPage) return hide();
    selected=valid?item.text:'';
    play.disabled=!valid;
    host.style.setProperty('display','block','important');
    const w = host.getBoundingClientRect().width, h = host.getBoundingClientRect().height;
    if (manualPosition) {
      place(manualPosition);
    } else if(valid) {
      const top = item.rect.bottom+h+8 < innerHeight ? item.rect.bottom+7 : item.rect.top-h-7;
      place({left:item.rect.right-w, top});
    } else {
      // The copy button stays available without an active text selection.
      place({left:innerWidth-w-18,top:innerHeight-h-82});
    }
  }
  function report(msg){
    clearTimeout(statusTimer); status.textContent=msg;
    if(host.getClientRects().length){const rect=host.getBoundingClientRect();place(manualPosition||{left:rect.left,top:rect.top});}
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
  copy.addEventListener('click',async()=>{
    if(!canCopy()) return;
    const result=copyQuestion(document,location.pathname);
    if(result.error){report(result.error);return;}
    try{
      await writeClipboard(result.text,document,navigator);
      report(result.hasSource?'已复制题目 ✓':'已复制（原文未显示）');
    }catch{report('复制失败，请检查剪贴板权限');}
  });
  root.querySelector('#stop').addEventListener('click',()=>{++seq;chrome.runtime.sendMessage({type:'parle-stop'}).catch(()=>{});report('已停止');});
  document.addEventListener('selectionchange',()=>{clearTimeout(timer);timer=setTimeout(refresh,130);});
  document.addEventListener('pointerup',e=>{if(e.target!==host){clearTimeout(timer);timer=setTimeout(refresh,30);}});
  document.addEventListener('scroll',()=>{if(!canCopy())hide();},true);
  window.addEventListener('resize',()=>{if(canCopy())refresh();else hide();});
  // Only monitor BonTCF for SPA navigation / initial question loading; never copy automatically.
  let observer;
  if(bonHost){
    observer=new MutationObserver(()=>{
      if(canCopy()!==wasCopyPage)refresh();
    });
    observer.observe(document.documentElement,{childList:true,subtree:true});
  }
  chrome.runtime.onMessage.addListener(msg=>{
    if(msg.type==='parle-status') report(msg.message);
    if(msg.type==='parle-shortcut' && document.hasFocus()){
      const item=selection();
      if(item){selected=item.text;read(selected);}
    }
  });
  chrome.runtime.sendMessage({type:'parle-config'}).then(s=>{enabled=s?.floating!==false;refresh();}).catch(()=>{});
  chrome.storage.onChanged.addListener(ch=>{if(ch.floating){enabled=ch.floating.newValue!==false;if(!enabled)hide();else refresh();}});
  if(canCopy())refresh();
})();
