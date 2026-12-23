let player, url, serial=0;
function stop(){
  serial++;
  if(player){player.pause();player.removeAttribute('src');player.load();player=null;}
  if(url){URL.revokeObjectURL(url);url=null;}
}
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(msg.target!=='audio'||sender.id!==chrome.runtime.id) return;
  if(msg.type==='stop'){stop();respond({ok:true});return;}
  if(msg.type!=='play')return;
  (async()=>{
    stop();const id=serial;
    const bytes=Uint8Array.from(atob(msg.audio),c=>c.charCodeAt(0));
    url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
    player=new Audio(url);
    let remaining=Math.max(1,Math.min(3,msg.repeat||1));
    player.onended=()=>{if(id!==serial)return;if(--remaining>0){player.currentTime=0;player.play().catch(stop);}else stop();};
    await player.play();respond({ok:true});
  })().catch(e=>{stop();respond({ok:false,error:e.message});});return true;
});

// Only the extension service worker invokes this after a Docs-only user shortcut.
// Do not poll, write, store or log clipboard contents.
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(msg.target!=='docs-clipboard'||msg.type!=='read'||sender.id!==chrome.runtime.id||sender.tab) return;
  const area=document.createElement('textarea');
  try {
    document.body.appendChild(area);
    area.focus();
    if(!document.execCommand('paste')) throw Error('无法读取剪贴板，请确认已授权并重新复制文字。');
    respond({ok:true,text:area.value});
  } catch(e) {respond({ok:false,error:e.message});}
  finally {area.value='';area.remove();}
});
