import test from 'node:test';
import assert from 'node:assert/strict';
import {dateKey,getPeriod,shiftPeriod,salesReport} from '../src/salesReport.js';
const order=(number,paidAt,total,extras={})=>({order_number:number,payment_status:'paid',paid_at:paidAt,created_at:'2026-12-19T12:00:00Z',total,payment_method:'cash',order_type:'Dine In',order_items:[{name:'Espresso',qty:2,price:total/2}],...extras});
const orders=[
 order(1,'2026-12-20T16:59:00Z',44000), // Dec 20, 23:59 WIB
 order(2,'2026-12-20T17:00:00Z',56000,{payment_method:'qris',order_type:'Take Away',order_items:[{name:'Latte',qty:2,price:28000}]}), // Dec 21, 00:00 WIB
 order(3,'2026-12-21T03:30:00Z',22000,{order_items:[{name:'Espresso',qty:1,price:22000}]}),
 order(4,'2026-12-27T16:59:59Z',30000,{order_items:[{name:'Latte',qty:1,price:30000}]}),
 order(5,'2026-12-27T17:00:00Z',31000), // Dec 28 WIB
 order(6,null,50000,{payment_status:'pending',created_at:'2026-12-21T04:00:00Z'}),
 order(7,null,20000), // no known payment timestamp
 order(8,null,10000,{payment_status:'failed',created_at:'2026-12-21T04:00:00Z'}),
];
test('WIB date boundaries and period navigation',()=>{
 assert.equal(dateKey('2026-12-20T17:00:00Z'),'2026-12-21');
 assert.equal(dateKey(null),null);
 assert.deepEqual([getPeriod('week','2026-12-23').start,getPeriod('week','2026-12-23').end],['2026-12-21','2026-12-27']);
 assert.deepEqual([getPeriod('week','2027-01-01').start,getPeriod('week','2027-01-01').end],['2026-12-28','2027-01-03']);
 assert.equal(getPeriod('month','2028-02-19').end,'2028-02-29');
 assert.equal(shiftPeriod('month','2026-12-31',1),'2027-01-01');
 assert.equal(shiftPeriod('week','2026-12-21',-1),'2026-12-14');
});
test('daily revenue is paid-at based and bins contain WIB hours',()=>{
 const r=salesReport(orders,'day','2026-12-21');
 assert.equal(r.revenue,78000);assert.equal(r.paid.length,2);assert.equal(r.units,3);assert.equal(r.average,39000);
 assert.equal(r.pendingAmount,50000);assert.equal(r.pending.length,1);assert.equal(r.failed.length,1);assert.equal(r.undatedPaid,1);
 assert.equal(r.bins.length,24);assert.equal(r.bins[0].revenue,56000);assert.equal(r.bins[10].revenue,22000);
 assert.equal(r.methods.find(x=>x.label==='QRIS manual').revenue,56000);
 assert.equal(r.products[0].name,'Latte');assert.equal(r.products[0].qty,2);
 assert.deepEqual(new Set(r.transactions.map(o=>o.order_number)),new Set([2,3,6,8]));
 assert.equal(r.bins.reduce((a,b)=>a+b.revenue,0),r.revenue);
});
test('weekly and monthly charts have complete dates, totals and zero periods',()=>{
 const w=salesReport(orders,'week','2026-12-24');
 assert.equal(w.bins.length,7);assert.equal(w.revenue,108000);
 assert.equal(w.bins[0].revenue,78000);assert.equal(w.bins[6].revenue,30000);
 assert.equal(w.bins.reduce((a,b)=>a+b.revenue,0),w.revenue);
 const m=salesReport(orders,'month','2026-12-10');
 assert.equal(m.bins.length,31);assert.equal(m.revenue,183000);
 assert.equal(m.bins.reduce((a,b)=>a+b.revenue,0),m.revenue);
 const empty=salesReport(orders,'month','2028-02-12');assert.equal(empty.bins.length,29);assert.equal(empty.revenue,0);assert.equal(empty.transactions.length,0);
});
