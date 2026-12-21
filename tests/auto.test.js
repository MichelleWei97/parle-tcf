const test = require('node:test');
const assert = require('node:assert/strict');
const {currentAnswer, currentQuestionKey, createReader} = require('../extension/auto-bontcf.js');

function element(text, options = {}) {
  return {
    textContent:text,
    classList:{contains:c=>options.wrong && c==='ew-wrong'},
    getClientRects:()=>options.hidden ? [] : [{}],
    closest:()=>options.hiddenParent ? {} : null,
    getAttribute:k=>k==='data-canonical-id'?options.id:null,
    querySelector:s=>options.children?.[s]||null,
    _style:{display:options.hidden?'none':'block',visibility:'visible',opacity:'1'}
  };
}
function option(text,id,opts={}) {
  const french=element(text,{children:{'[data-canonical-id]':element('',{id})}});
  return element(text,{...opts,children:{
    '.ew-opt-header .ew-opt-fr':french,
    '.ew-opt-header .ew-opt-verdict':element(opts.verdict||'✓')
  }});
}
function doc(rows) {
  return {querySelectorAll:s=>{assert.equal(s,'.ew-options .ew-opt.ew-correct');return rows;},
    defaultView:{getComputedStyle:x=>x._style}};
}
test('extract French alone, preserve accents and punctuation, use canonical question ID',()=>{
  assert.deepEqual(currentAnswer(doc([option('  La population est  insuffisamment formée aux médias. ','22-30')])),
    {key:'question:22-30',text:'La population est insuffisamment formée aux médias.'});
});
test('does not read before correction or when answer is hidden, wrong, ambiguous, or Chinese',()=>{
  for(const rows of [[], [option('Bonjour','x',{hidden:true})], [option('Bonjour','x',{wrong:true})],
    [option('Bonjour','x',{hiddenParent:true})],[option('Bonjour','x',{verdict:'✗'})],
    [option('Bonjour','x'),option('Merci','x')],[option('翻译','x')]])
      assert.equal(currentAnswer(doc(rows)),null);
});
test('manual mode produces no audio; auto speaks each question once per visit',async()=>{
  const played=[];const reader=createReader(async text=>played.push(text));
  const a={key:'question:1',text:'Bonjour'},b={key:'question:2',text:'Merci'};
  await reader.observe(a);
  reader.mode(true);
  await reader.observe(a,false);
  await Promise.all([reader.observe(a),reader.observe(a)]);
  await reader.observe(null);
  await reader.observe(a);
  await reader.observe(b);
  reader.mode(false);
  await reader.observe({key:'question:3',text:'Salut'});
  assert.deepEqual(played,['Bonjour','Merci']);
});
test('failed requests never loop, new questions still work',async()=>{
  let calls=0;const errors=[];
  const reader=createReader(async()=>{calls++;throw Error('offline')},e=>errors.push(e.message));
  reader.mode(true);const a={key:'a',text:'Bonjour'};
  await reader.observe(a);await reader.observe(a);
  await reader.observe({key:'b',text:'Merci'});
  assert.equal(calls,2);assert.deepEqual(errors,['offline','offline']);
});

test('revisiting a previously played question reads it again without duplicate playback',async()=>{
  const played=[];const reader=createReader(async text=>played.push(text));
  const a={key:'question:10',text:'Bonjour'}, b={key:'question:11',text:'Merci'};
  reader.mode(true);
  await reader.observe(a);
  await reader.observe(b);
  await Promise.all([reader.observe(a),reader.observe(a)]);
  assert.deepEqual(played,['Bonjour','Merci','Bonjour']);
});
test('visiting an unanswered question resets the previous visit, but a transient null does not',async()=>{
  const played=[];const reader=createReader(async text=>played.push(text));
  const a={key:'question:10',text:'Bonjour'};
  reader.mode(true);
  await reader.observe(a,true,'question:10');
  await reader.observe(null,true,'question:10');
  await reader.observe(null,true,null);
  await reader.observe(a,true,'question:10');
  await reader.observe(null,true,'question:11');
  await reader.observe(a,true,'question:10');
  assert.deepEqual(played,['Bonjour','Bonjour']);
});
test('question identity uses only visible option containers, even before correction',()=>{
  const fr=(id,opts={})=>element('Bonjour',{...opts,children:{'[data-canonical-id]':element('',{id})}});
  const page=rows=>({querySelectorAll:s=>{
    assert.equal(s,'.ew-options .ew-opt .ew-opt-header .ew-opt-fr');return rows;
  },defaultView:{getComputedStyle:x=>x._style}});
  assert.equal(currentQuestionKey(page([fr('10'),fr('10'),fr('11',{hidden:true})])),'question:10');
  assert.equal(currentQuestionKey(page([fr('10'),fr('11')])),null);
  assert.equal(currentQuestionKey(page([])),null);
});
