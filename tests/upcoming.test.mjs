import test from 'node:test'
import assert from 'node:assert/strict'
import {upcoming} from '../src/lib/upcoming.ts'
const monday = new Date(2026,11,21,10,0)
const slot=(dayIndex,time)=>({dayIndex,time})
test('Empty schedule has no synthetic deadlines',()=>{
  assert.deepEqual(upcoming([],monday),[])
})
test('Same-day and next-week items follow local time',()=>{
  const rows=upcoming([slot(0,'08:30 - 10:00'),slot(0,'10:00'),slot(2,'9:00')],monday)
  assert.deepEqual(rows.map(x=>x.start.getDate()),[21,23,28])
})
test('Sunday leads into Monday and only four classes appear',()=>{
 const rows=upcoming([6,3,4,1,0].map(day=>slot(day,'09:00')),new Date(2026,11,20,17))
 assert.deepEqual(rows.map(x=>x.item.dayIndex),[0,1,3,4])
})
test('Invalid time is ignored',()=>{
 assert.equal(upcoming([slot(1,'—'),slot(1,'25:80')],monday).length,0)
})
