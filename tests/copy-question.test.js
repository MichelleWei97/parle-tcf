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
test('copy button is limited to reading and listening dedupe or flashcard paths',()=>{
  for(const kind of ['reading','listening'])assert.ok(practicePage('www.bontcf.com','/practice/'+kind+'/dedupe'));
  assert.equal(practicePage('example.com','/practice/reading/dedupe'),false);
  assert.ok(practicePage('www.bontcf.com','/practice/reading/flashcards'));
  assert.ok(practicePage('www.bontcf.com','/practice/listening/flashcards'));
  assert.equal(practicePage('www.bontcf.com','/practice/reading/archive'),false);
});
test('clipboard writes exactly the formatted text on explicit invocation',async()=>{
  let wrote;
  await writeClipboard('sample',{}, {clipboard:{writeText:async text=>{wrote=text;}}});
  assert.equal(wrote,'sample');
});

function flashFixture({answered=true,kind='reading',correctIndex=1,duplicate=false,collapsed=false,hiddenSource=false,noQuestion=false,cards=1}={}){
  let inspectedAnswer=0;
  function el(text='',{classes=[],children={},lists={},attrs={},hidden=false,parent=null}={}){
    return {nodeType:1,hidden:false,parentElement:parent,innerText:text,textContent:text,
      getClientRects:()=>[{}],getAttribute:name=>{
        if(name==='data-answer'){inspectedAnswer++; if(!answered)throw Error('unrevealed answer read');}
        return attrs[name]??null;
      },css:{display:'block',visibility:'visible',opacity:hidden?'0':'1'},
      classList:{contains:c=>classes.includes(c)},querySelector:s=>children[s]??null,
      querySelectorAll:s=>lists[s]??[]};
  }
  const rows=['Un livre.','Une bibliothèque.','Un magasin.','Un hôpital.'].map((text,i)=>el('',{
    attrs:{'data-answer':(i===correctIndex||(duplicate&&i===0))?'correct':'wrong'},
    children:{'.option-letter':el('ABCD'[i]),'.option-text[data-field="fr"]':el(text)}
  }));
  const sourceSel='.reading-passage:not(.passage--hidden):not(.passage--clamp) [data-field="fr"], .transcript-section.expanded [data-field="fr"]';
  const card=el('',{classes:answered?['card','answered']:['card'],attrs:{'data-kind':kind},children:{
    '.reading-passage.passage--clamp':collapsed?el(''):null
  },lists:{
    '.question [data-field="fr"]':noQuestion?[]:[el('Quel est le projet ?')],
    '.zone-options .option-row':rows,
    [sourceSel]:collapsed?[]:[el('Le projet est ouvert à tous.',{hidden:hiddenSource})]
  }});
  return {doc:{defaultView:{getComputedStyle:e=>e.css},querySelectorAll:s=>s==='.card-stack .card'?Array(cards).fill(card):[]},inspected:()=>inspectedAnswer};
}
test('flashcard copies only shown question, passage and actual option label after answer reveal',()=>{
  const f=flashFixture();
  const r=copyQuestion(f.doc,'/practice/reading/flashcards');
  assert.ok(r.hasSource);
  assert.match(r.text,/Quel est le projet/);
  assert.match(r.text,/B\. Une bibliothèque\. ✅ 正确答案/);
  assert.match(r.text,/正确答案：B\. Une bibliothèque\./);
  assert.equal(f.inspected(),4);
});
test('flashcard does not inspect hidden answer attributes before the card is answered',()=>{
  const f=flashFixture({answered:false});
  assert.match(copyQuestion(f.doc,'/practice/reading/flashcards').error,/先选择答案/);
  assert.equal(f.inspected(),0);
});
test('flashcard rejects ambiguous correct answers and transient multiple cards',()=>{
  for(const opt of [{duplicate:true},{correctIndex:-1},{cards:2}])
    assert.ok(copyQuestion(flashFixture(opt).doc,'/practice/reading/flashcards').error);
});
test('flashcards omit collapsed and invisible source',()=>{
  const r=copyQuestion(flashFixture({collapsed:true}).doc,'/practice/reading/flashcards');
  assert.equal(r.hasSource,false);assert.match(r.text,/原文处于折叠状态/);
  const l=copyQuestion(flashFixture({kind:'listening',hiddenSource:true,noQuestion:true}).doc,'/practice/listening/flashcards');
  assert.match(l.text,/当前未显示法语题干/);assert.match(l.text,/当前未显示法语原文/);
  assert.equal(l.hasSource,false);
});
