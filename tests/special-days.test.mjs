import test from 'node:test';
import assert from 'node:assert/strict';
import {activeSpecialDay,SPECIAL_DAYS} from '../packages/shared/dist/index.js';
const config={mode:'auto',selectedId:'cumhuriyet',enabledIds:['cumhuriyet','anma'],presentation:'banner'};
test('enabled day activates on its date and ends next day',()=>{
 assert.equal(activeSpecialDay(config,new Date(2028,9,29,12))?.id,'cumhuriyet');
 assert.equal(activeSpecialDay(config,new Date(2028,9,30,12)),undefined);
 assert.equal(activeSpecialDay(config,new Date(2028,10,10,12))?.id,'anma');
});
test('manual and off modes',()=>{
 assert.equal(activeSpecialDay({...config,mode:'manual'},new Date(2028,0,1))?.id,'cumhuriyet');
 assert.equal(activeSpecialDay({...config,mode:'off'},new Date(2028,9,29)),undefined);
});
test('custom override is applied',()=>{
 const custom=[{...SPECIAL_DAYS[0],title:'Özel başlık'}];
 assert.equal(activeSpecialDay({...config,custom},new Date(2028,9,29))?.title,'Özel başlık');
});
