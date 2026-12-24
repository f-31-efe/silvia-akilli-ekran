import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFlexibleDate,inferDateOrder} from '../packages/shared/dist/index.js';
test('Turkish and ISO dates',()=>{
 for(const s of ['14 12 2026','14.12.2026','14/12/26','2026-12-14'])
  assert.equal(parseFlexibleDate(s),'2026-12-14');
});
test('Excel US date column',()=>{
 const order=inferDateOrder(['12/11/26','12/14/26','12/15/26']);
 assert.equal(order,'mdy');
 assert.equal(parseFlexibleDate('12/11/26',order),'2026-12-11');
 assert.equal(parseFlexibleDate('12/14/26',order),'2026-12-14');
});
test('invalid dates are rejected',()=>{
 for(const s of ['31 02 2026','29.02.2025','2026-13-01','abc',''])
  assert.equal(parseFlexibleDate(s),'');
 assert.equal(parseFlexibleDate('29 02 2024'),'2024-02-29');
});
