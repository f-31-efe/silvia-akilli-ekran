import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectLayout,alignLayout,createEmptyContent,hasWidgetContent} from '../packages/shared/dist/index.js';
const card=(id,x,y,w,h,visible=true)=>({id,type:'announcements',title:id,x,y,w,h,visible,zIndex:1});
const layout=widgets=>({cols:12,rows:8,widgets,header:{},footer:{}});
for(const [name,cards] of [
  ['overlap',[card('a',0,0,5,4),card('b',2,1,4,3)]],
  ['outside',[card('a',-2,7,5,4),card('b',11,0,4,3)]],
  ['crowded',[card('a',0,0,12,8),card('b',0,0,12,8),card('c',0,0,12,8)]],
  ['hidden',[card('a',0,0,5,4),card('b',0,0,5,4,false)]]
]) test(name,()=>{
  const original=layout(cards), result=alignLayout(original);
  assert.ok(result);
  assert.deepEqual(inspectLayout(result),{outside:[],overlapping:[]});
  assert.equal(result.widgets.length,cards.length);
  assert.deepEqual(original.widgets,cards);
});
test('empty content supports all widget types',()=>{
  const content=createEmptyContent();
  for(const type of ['announcements','photos','videos','news','live-schedule','duty-teachers','staff','calendar','dorm-menu','dorm-duty'])
    assert.equal(hasWidgetContent(type,content),false);
});
