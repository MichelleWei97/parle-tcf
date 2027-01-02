const test = require('node:test');
const assert = require('node:assert/strict');
const {pageMode,flashcardState,createFlashcardReader}=require('../extension/auto-bontcf.js');

function fixture({revealed=false,kind='reading',correct=[1],hidden=false,shuffle=false,translation=false,duplicate=false}={}) {
  let reads=0;
  const el=(text='',parent=null,attrs={})=>({
    nodeType:1,parentElement:parent,innerText:text,
    getClientRects:()=>[{}],getAttribute:name=>attrs[name]??null,
    _style:{display:'block',visibility:'visible',opacity:'1'}
  });
  const stack=el(),card=el('',stack,{'data-kind':kind});
  if(hidden) stack._style.display='none';
  card.classList={contains:name=>name==='answered'&&revealed};
  const answers=['Il voyage.','Il soutient les entreprises locales.','Il dort.','Il étudie.'];
  const order=shuffle?[2,0,3,1]:[0,1,2,3];
  const rows=order.map((index,i)=>{
    const row=el('',card),label=el('ABCD'[i],row),fr=el(translation&&index===1?'中文':answers[index],row);
    row.querySelector=s=>s==='.option-letter'?label:s==='.option-text[data-field="fr"]'?fr:null;
    row.getAttribute=name=>{
      if(name==='data-answer'){
        assert.ok(revealed,'must not read hidden correction');
        reads++;
        return correct.includes(index)?'correct':'wrong';
      }
      return null;
    };
    return row;
  });
  card.querySelectorAll=s=>s==='.zone-options .option-row'?rows:
    s==='.question [data-field="fr"]'&&kind==='reading'?[el("Qu'apprend-on à propos de ce site ?",card)]:[];
  const doc={querySelectorAll:s=>{assert.equal(s,'.card-stack .card');return duplicate?[card,card]:[card];},
    defaultView:{getComputedStyle:e=>e._style}};
  return {doc,reads:()=>reads};
}
test('flashcard route supports reading and listening, dedupe route stays unchanged',()=>{
  assert.equal(pageMode('/practice/reading/dedupe'),'dedupe');
  assert.equal(pageMode('/practice/reading/flashcards'),'flashcards');
  assert.equal(pageMode('/practice/listening/flashcards'),'flashcards');
  assert.equal(pageMode('/practice/listening/dedupe'),null);
  assert.equal(pageMode('/practice/reading/flashcards-something'),null);
});
test('concealed flashcard does not inspect any hidden answer and revealed French answer is independent of selected option',()=>{
  const before=fixture(),after=fixture({revealed:true});
  const a=flashcardState(before.doc),b=flashcardState(after.doc);
  assert.equal(before.reads(),0);
  assert.equal(a.revealed,false);
  assert.equal(a.answer,null);
  assert.equal(a.key,b.key);
  assert.deepEqual(b.answer,{key:b.key,text:'Il soutient les entreprises locales.'});
});
test('listening cards can have no visible question; shuffled options retain identity',()=>{
  const a=flashcardState(fixture({kind:'listening'}).doc);
  const b=flashcardState(fixture({kind:'listening',revealed:true,shuffle:true}).doc);
  assert.equal(a.key,b.key);
  assert.equal(b.answer.text,'Il soutient les entreprises locales.');
});
test('hidden, ambiguous or translated cards fail closed',()=>{
  for(const opts of [{hidden:true},{duplicate:true},{translation:true}])
    assert.equal(flashcardState(fixture({revealed:true,...opts}).doc),null);
  for(const correct of [[],[0,1]])
    assert.equal(flashcardState(fixture({revealed:true,correct}).doc).answer,null);
});
const concealed=key=>({key,revealed:false,answer:null});
const revealed=(key,text='Bonjour')=>({key,revealed:true,answer:{key,text}});
test('auto reads only after selection and reveal, exactly once across concurrent DOM changes',async()=>{
  const played=[],reader=createFlashcardReader(async text=>played.push(text));
  reader.arm(concealed('a'));
  await reader.observe(revealed('a'));
  reader.mode(true);
  await reader.observe(revealed('a'));
  reader.arm(revealed('a'));
  await reader.observe(revealed('a'));
  reader.arm(concealed('a'));
  await reader.observe(concealed('a'));
  await Promise.all([reader.observe(revealed('a')),reader.observe(revealed('a'))]);
  await reader.observe(revealed('a'));
  assert.deepEqual(played,['Bonjour']);
});
test('re-answer same card or answer next card; visits without selection do not play',async()=>{
  const played=[],reader=createFlashcardReader(async text=>played.push(text));
  reader.mode(true);
  reader.arm(concealed('a'));
  await reader.observe(revealed('a'));
  await reader.observe(revealed('b','Merci'));
  await reader.observe(revealed('a'));
  reader.arm(concealed('a'));
  await reader.observe(revealed('a'));
  reader.arm(concealed('b'));
  await reader.observe(revealed('b','Merci'));
  assert.deepEqual(played,['Bonjour','Bonjour','Merci']);
});
test('mode changes, backgrounding and different cards clear pending selection',async()=>{
  const played=[],reader=createFlashcardReader(async text=>played.push(text));
  reader.mode(true);
  reader.arm(concealed('a'));
  reader.mode(false);
  await reader.observe(revealed('a'));
  reader.mode(true);
  await reader.observe(revealed('a'));
  reader.arm(concealed('a'));
  await reader.observe(concealed('b'));
  await reader.observe(revealed('a'));
  reader.arm(concealed('a'));
  await reader.observe(revealed('a'),false);
  reader.reset();
  await reader.observe(revealed('a'));
  assert.deepEqual(played,[]);
});
test('speech error is reported once and does not retry on mutation',async()=>{
  const errors=[],reader=createFlashcardReader(async()=>{throw Error('offline')},e=>errors.push(e.message));
  reader.mode(true);
  reader.arm(concealed('a'));
  await reader.observe(revealed('a'));
  await reader.observe(revealed('a'));
  assert.deepEqual(errors,['offline']);
});
