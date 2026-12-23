const $=id=>document.getElementById(id);
const fields=['engine','voice','rate','repeat','floating','cloudVoice','token'];
const defaults={engine:'native',voice:'',rate:.9,repeat:1,floating:true,cloudVoice:'fr-FR-Neural2-A',token:''};
function engine(){const isCloud=$('engine').value==='cloud';$('cloud').hidden=!isCloud;$('native').hidden=isCloud;}
function status(s){$('status').textContent=s;}
function rate(){$('rateValue').textContent=Number($('rate').value).toFixed(2)+'×';}
async function init(){
  const saved=await chrome.storage.local.get(defaults);
  const voices=await chrome.runtime.sendMessage({type:'parle-voices'}).catch(()=>[]);
  for(const v of voices||[]){
    const o=new Option(v.voiceName+' '+v.lang+(v.remote?' (在线)':''),v.voiceName);$('voice').add(o);
  }
  for(const key of fields){if(key==='floating')$(key).checked=saved[key];else $(key).value=String(saved[key]);}
  rate();engine();
}
async function save(){
  const values={};
  for(const k of fields) values[k]=k==='floating'?$(k).checked:['rate','repeat'].includes(k)?Number($(k).value):$(k).value;
  if(values.engine==='cloud'){
    if(!values.token.trim())throw Error('请输入本地服务 Token。');
    values.token=values.token.trim();
    const origins=['http://127.0.0.1:8765/*'];
    if(!await chrome.permissions.request({origins}))throw Error('未授权本地服务。');
  }
  await chrome.storage.local.set(values);
}
$('engine').addEventListener('change',engine);$('rate').addEventListener('input',rate);
$('save').addEventListener('click',async()=>{try{await save();status('已保存设置');}catch(e){status(e.message);}});
$('listen').addEventListener('click',async()=>{try{await save();status('准备朗读…');const r=await chrome.runtime.sendMessage({type:'parle-speak',text:$('sample').value});status(r?.ok?'正在朗读':r?.error||'朗读失败');}catch(e){status(e.message);}});
$('stop').addEventListener('click',async()=>{await chrome.runtime.sendMessage({type:'parle-stop'});status('已停止');});
init().catch(e=>status(e.message));

const docsPermission={permissions:['clipboardRead']};
async function renderDocsPermission(){
  const granted=await chrome.permissions.contains(docsPermission);
  $('docsPermission').textContent=granted?'撤销剪贴板授权':'授权剪贴板朗读';
  $('docsPermissionStatus').textContent=granted?'已授权，仅 Google Docs 专用快捷键读取。':'未授权，不会读取剪贴板。';
  return granted;
}
$('docsPermission').addEventListener('click',async()=>{
  try{
    // Request synchronously on the user's click, based on the rendered state.
    if($('docsPermission').dataset.granted==='true') await chrome.permissions.remove(docsPermission);
    else await chrome.permissions.request(docsPermission);
    $('docsPermission').dataset.granted=String(await renderDocsPermission());
  }catch(e){$('docsPermissionStatus').textContent=e.message;}
});
renderDocsPermission().then(granted=>$('docsPermission').dataset.granted=String(granted)).catch(e=>$('docsPermissionStatus').textContent=e.message);
