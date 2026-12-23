// Financial reports use the actual payment timestamp in Asia/Jakarta (WIB).
const zone='Asia/Jakarta';
const dayFmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const hourFmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',hourCycle:'h23'});
const validDate=value=>value!=null&&value!==''&&!Number.isNaN(new Date(value).getTime());
export function dateKey(value){if(!validDate(value))return null;const parts=Object.fromEntries(dayFmt.formatToParts(new Date(value)).map(x=>[x.type,x.value]));return parts.year+'-'+parts.month+'-'+parts.day}
const utcDate=key=>new Date(key+'T00:00:00Z');
const iso=d=>d.toISOString().slice(0,10);
export const addDays=(key,n)=>{const d=utcDate(key);d.setUTCDate(d.getUTCDate()+n);return iso(d)};
const display=(key,options)=>new Intl.DateTimeFormat('id-ID',{timeZone:'UTC',...options}).format(utcDate(key));
export const displayDate=key=>display(key,{day:'numeric',month:'long',year:'numeric'});
export const displayTimestamp=value=>validDate(value)?new Intl.DateTimeFormat('id-ID',{timeZone:zone,day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value))+' WIB':'—';
export function getPeriod(mode,anchor){
 let start=anchor,end=anchor;
 if(mode==='week'){const n=(utcDate(anchor).getUTCDay()+6)%7;start=addDays(anchor,-n);end=addDays(start,6)}
 if(mode==='month'){start=anchor.slice(0,7)+'-01';const d=utcDate(start);d.setUTCMonth(d.getUTCMonth()+1);end=addDays(iso(d),-1)}
 return {start,end,label:mode==='day'?displayDate(anchor):mode==='month'?display(start,{month:'long',year:'numeric'}):displayDate(start)+' – '+displayDate(end)};
}
export function shiftPeriod(mode,anchor,delta){
 if(mode==='day')return addDays(anchor,delta);
 if(mode==='week')return addDays(anchor,7*delta);
 const d=utcDate(anchor);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+delta);return iso(d);
}
const num=x=>Number.isFinite(Number(x))?Number(x):0;
export function salesReport(orders,mode,anchor){
 const range=getPeriod(mode,anchor);
 const within=key=>key&&key>=range.start&&key<=range.end;
 const paid=orders.filter(o=>o.payment_status==='paid'&&within(dateKey(o.paid_at)));
 const pending=orders.filter(o=>o.payment_status==='pending'&&within(dateKey(o.created_at)));
 const failed=orders.filter(o=>o.payment_status==='failed'&&within(dateKey(o.created_at)));
 const undatedPaid=orders.filter(o=>o.payment_status==='paid'&&!dateKey(o.paid_at)).length;
 const bins=[];
 if(mode==='day')for(let h=0;h<24;h++){const hour=String(h).padStart(2,'0');bins.push({key:anchor+'T'+hour,label:hour+':00',detail:displayDate(anchor)+' · '+hour+':00 WIB',revenue:0,count:0})}
 else for(let day=range.start;day<=range.end;day=addDays(day,1)){bins.push({key:day,label:mode==='week'?display(day,{weekday:'short',day:'numeric'}):String(Number(day.slice(-2))),detail:displayDate(day),revenue:0,count:0})}
 const byKey=new Map(bins.map(b=>[b.key,b]));
 const products=new Map(),methods={cash:{label:'Bayar di kasir',revenue:0,count:0},qris:{label:'QRIS manual',revenue:0,count:0},transfer:{label:'Transfer bank',revenue:0,count:0},other:{label:'Lainnya',revenue:0,count:0}},types={'Dine In':{label:'Dine In',revenue:0,count:0},'Take Away':{label:'Take Away',revenue:0,count:0},other:{label:'Lainnya',revenue:0,count:0}};
 let revenue=0,units=0;
 for(const o of paid){
  const total=num(o.total),day=dateKey(o.paid_at),key=mode==='day'?day+'T'+hourFmt.format(new Date(o.paid_at)):day;
  const bucket=byKey.get(key);if(bucket){bucket.revenue+=total;bucket.count++}
  revenue+=total;
  const method=methods[o.payment_method]||methods.other;method.revenue+=total;method.count++;
  const type=types[o.order_type]||types.other;type.revenue+=total;type.count++;
  for(const item of o.order_items||[]){const qty=num(item.qty),name=item.name||'Produk';units+=qty;const p=products.get(name)||{name,qty:0,revenue:0};p.qty+=qty;p.revenue+=qty*num(item.price);products.set(name,p)}
 }
 const transactions=[...paid,...pending,...failed].sort((a,b)=>new Date(b.payment_status==='paid'?b.paid_at:b.created_at)-new Date(a.payment_status==='paid'?a.paid_at:a.created_at)||Number(b.order_number)-Number(a.order_number));
 return {...range,bins,paid,pending,failed,transactions,revenue,units,average:paid.length?Math.round(revenue/paid.length):0,pendingAmount:pending.reduce((s,o)=>s+num(o.total),0),undatedPaid,products:[...products.values()].sort((a,b)=>b.qty-a.qty||b.revenue-a.revenue||a.name.localeCompare(b.name)),methods:Object.values(methods).filter(x=>x.count||x.label!=='Lainnya'),types:Object.values(types).filter(x=>x.count||x.label!=='Lainnya')};
}
