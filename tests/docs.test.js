const test=require('node:test');
const assert=require('node:assert/strict');
const {isDocsEditorUrl,clipboardText,readCopiedText}=require('../extension/docs-support.js');
const editor='https://docs.google.com/document/d/example-123/edit?tab=t.0';
test('clipboard shortcut is restricted to Google Docs editor URLs',()=>{
  assert.equal(isDocsEditorUrl(editor),true);
  assert.equal(isDocsEditorUrl('https://docs.google.com/document/u/0/d/ABC/edit'),true);
  for(const url of ['https://docs.google.com/document/','https://docs.google.com/document/d/ABC/preview','https://docs.google.com.evil.test/document/d/ABC/edit','https://www.bontcf.com/practice/reading/dedupe',undefined])
    assert.equal(isDocsEditorUrl(url),false);
});
test('clipboard text is normalized and validated without truncating it',()=>{
  assert.equal(clipboardText({ok:true,text:'  Bonjour,\n  ça va ?  '}),'Bonjour, ça va ?');
  assert.throws(()=>clipboardText({ok:true,text:'  '}),/剪贴板没有文字/);
  assert.throws(()=>clipboardText({ok:true,text:'a'.repeat(1001)}),/1000/);
  assert.throws(()=>clipboardText({ok:false,error:'拒绝'}),/拒绝/);
});
function fixture(overrides={}){
  const played=[],notices=[];let reads=0;
  const args={tabId:1,url:editor,allowed:async()=>true,active:async()=>true,current:()=>true,
    read:async()=>{reads++;return {ok:true,text:'Bonjour !'}},speak:async text=>played.push(text),notice:msg=>notices.push(msg),...overrides};
  return {args,played,notices,reads:()=>reads};
}
test('explicit Docs command reads and speaks only once',async()=>{
  const f=fixture();
  assert.equal(await readCopiedText(f.args),true);
  assert.equal(f.reads(),1);assert.deepEqual(f.played,['Bonjour !']);
});
test('missing permission, non-Docs pages and inactive tabs never read clipboard',async()=>{
  for(const overrides of [{allowed:async()=>false},{url:'https://example.com'},{active:async()=>false},{current:()=>false}]){
    const f=fixture(overrides);
    assert.equal(await readCopiedText(f.args),false);
    assert.equal(f.reads(),0);assert.deepEqual(f.played,[]);
  }
});
test('switching away, revoking permission or cancelling before playback suppresses speech',async()=>{
  for(const field of ['active','allowed','current']){
    let valid=true;
    const f=fixture({[field]:()=>valid,read:async()=>{valid=false;return {ok:true,text:'Bonjour'};}});
    assert.equal(await readCopiedText(f.args),false);
    assert.deepEqual(f.played,[]);
  }
});
test('clipboard API failure gives a notice and no speech',async()=>{
  const f=fixture({read:async()=>({ok:false,error:'无法读取剪贴板'})});
  assert.equal(await readCopiedText(f.args),false);
  assert.deepEqual(f.notices,['无法读取剪贴板']);assert.deepEqual(f.played,[]);
});
