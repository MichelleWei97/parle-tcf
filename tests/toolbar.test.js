const test = require('node:test');
const assert = require('node:assert/strict');
const {clampPosition, dragPosition} = require('../extension/content.js');

const viewport={width:1000,height:700};
const size={width:220,height:40};
test('drag moves the toolbar by the pointer offset',()=>{
  assert.deepEqual(dragPosition({left:300,top:200},{x:315,y:215},{x:100,y:90}),{left:85,top:75});
});
test('dragged toolbar stays within the viewport with safe margins',()=>{
  assert.deepEqual(clampPosition({left:-50,top:-100},size,viewport),{left:8,top:8});
  assert.deepEqual(clampPosition({left:1200,top:800},size,viewport),{left:772,top:652});
  assert.deepEqual(clampPosition({left:200,top:100},size,viewport),{left:200,top:100});
});
test('narrow viewport keeps position nonnegative and uses available margin',()=>{
  assert.deepEqual(clampPosition({left:300,top:100},{width:220,height:40},{width:200,height:45}),{left:0,top:2.5});
});
test('saved manual position is reusable after viewport or toolbar size changes',()=>{
  const saved={left:700,top:600};
  assert.deepEqual(clampPosition(saved,{width:350,height:60},{width:800,height:500}),{left:442,top:432});
  assert.deepEqual(clampPosition(saved,size,viewport),saved);
});
