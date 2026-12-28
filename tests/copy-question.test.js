const test=require('node:test');
const assert=require('node:assert/strict');
const {practicePage,copyQuestion,writeClipboard}=require('../extension/content.js');
function fixture({correct=2,hideVerdict=false,hideSource=false,duplicate=false,labels=['A','B','C','D'],missingOption=false}={}){
  function el(text='',{hidden=false,parent=null,children={},classes=[]}={}){
    return {nodeType:1,hidden:false,parentElement:parent,innerText:text,textContent:text,
      getClientRects:()=>[{}],getAttribute:()=>null,css:{display:'block',visibility:'visible',opacity:hidden?'0':'1'},
      classList:{contains:c=>classes.includes(c)},querySelector:s=>children[s]??null};
  }
  const opts=['Livrer des plats.','Organiser des ventes.','Limiter le gaspillage.','Soutenir les magasins.'].map((text,i)=>{
    const good=i===correct||(duplicate&&i===0);
    return el('',{classes:good?['ew-correct']:['ew-wrong'],children:{
      '.ew-opt-header .ew-opt-letter':el(labels[i]),
      '.ew-opt-header .ew-opt-fr':el(text),
      '.ew-opt-header .ew-opt-verdict':el(good?'✓':'✗',{hidden:hideVerdict})
    }});
  });
  const source=el('Le principe est simple.',{parent:hideSource?el('',{hidden:true}):null});
  return {defaultView:{getComputedStyle:e=>e.css},querySelectorAll:s=>({
    '[data-field="content"]':[el("Que permet l’application ?")],
    '[data-field^="transcript:"]':[source,el('Les magasins vendent leurs invendus.',{parent:hideSource?el('',{hidden:true}):null}),el('隐藏中文翻译')],
    '.ew-options .ew-opt':missingOption?opts.slice(0,3):opts
  })[s]||[]};
}
test('copies French question, visible paragraphs, displayed shuffled labels and unique correct answer',()=>{
  const r=copyQuestion(fixture());
  assert.equal(r.hasSource,true);
  assert.match(r.text,/Que permet l’application/);
  assert.match(r.text,/Le principe est simple\.\n\nLes magasins vendent leurs invendus\./);
  assert.match(r.text,/A\. Livrer des plats\.\nB\. Organiser des ventes\.\nC\. Limiter le gaspillage\. ✅ 正确答案\nD\. Soutenir les magasins\./);
  assert.match(r.text,/正确答案：C\. Limiter le gaspillage\./);
  assert.doesNotMatch(r.text,/隐藏中文翻译/);
});
test('no hidden solution or ambiguous verdict is copied',()=>{
  for(const p of [{hideVerdict:true},{duplicate:true},{correct:-1}])
    assert.equal(copyQuestion(fixture(p)).error,'请先点击「显示答案」');
});
test('fails closed on incomplete or unclear option order',()=>{
  assert.ok(copyQuestion(fixture({missingOption:true})).error);
  assert.ok(copyQuestion(fixture({labels:['A','B','B','D']})).error);
});
test('hidden source is omitted and explicitly marked unavailable',()=>{
  const r=copyQuestion(fixture({hideSource:true}));
  assert.equal(r.hasSource,false);
  assert.doesNotMatch(r.text,/Le principe|Les magasins/);
  assert.match(r.text,/当前未显示法语原文/);
});
test('copy button is limited to reading and listening dedupe paths',()=>{
  for(const kind of ['reading','listening'])assert.ok(practicePage('www.bontcf.com','/practice/'+kind+'/dedupe'));
  assert.equal(practicePage('example.com','/practice/reading/dedupe'),false);
  assert.equal(practicePage('www.bontcf.com','/practice/reading/flashcards'),false);
});
test('clipboard writes exactly the formatted text on explicit invocation',async()=>{
  let wrote;
  await writeClipboard('sample',{}, {clipboard:{writeText:async text=>{wrote=text;}}});
  assert.equal(wrote,'sample');
});
