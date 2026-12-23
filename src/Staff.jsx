import React,{useEffect,useRef,useState} from 'react';
import {db,live} from './backend';
import AdminExtras from './AdminExtras';
import AdminMenu from './AdminMenu';
import AdminUsers from './AdminUsers';
import {ROLES,isStaff,isAdmin,staffTabs} from './roles';
const states={new:'Baru',preparing:'Diproses',ready:'Siap',completed:'Selesai'};
const money=n=>'Rp '+Number(n).toLocaleString('id-ID');
export default function Staff({role,onSignOut,authError}){
 const [orders,O]=useState([]),[products,M]=useState([]),[categories,C]=useState([]),[err,F]=useState(''),[tab,T]=useState('orders'),[sound,V]=useState(false),[busy,B]=useState(false),[connection,K]=useState('Menunggu');
 const seen=useRef(null),audio=useRef(null),soundRef=useRef(false);
 const beep=()=>{try{const ctx=audio.current;if(!ctx||ctx.state!=='running')return;[660,880].forEach((f,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=f;g.gain.value=.12;o.connect(g).connect(ctx.destination);o.start(ctx.currentTime+i*.18);o.stop(ctx.currentTime+i*.18+.12)})}catch{}};
 const load=async()=>{const a=await db.from('orders').select('*,order_items(*)').order('order_number',{ascending:true});if(a.error)F(a.error.message);else{const paid=a.data.filter(o=>o.payment_status==='paid'&&o.status==='new').map(o=>o.id);if(seen.current&&paid.some(id=>!seen.current.has(id))&&soundRef.current)beep();seen.current=new Set(paid);O(a.data)}const b=await db.from('products').select('*').order('id');if(!b.error)M(b.data);const c=await db.from('categories').select('*').order('name');if(!c.error)C(c.data)};
 useEffect(()=>{if(!isStaff(role))return;load();const t=setInterval(load,8000);const ch=db.channel('staff-v41').on('postgres_changes',{event:'*',schema:'public',table:'orders'},load).subscribe(s=>K('Sinkronisasi JSON'));if(!live)K('Demo lokal');return()=>{clearInterval(t);db.removeChannel(ch)}},[role]);
 const run=async(q)=>{if(busy||!isStaff(role))return false;B(true);try{const {error}=await q;if(error)throw error;F('');await load();return true}catch(e){F(e.message);return false}finally{B(false)}};
 const card=o=><article key={o.id} className="order-ticket"><div className="ticket-title"><b>#{o.order_number??"—"}</b><small>{new Date(o.created_at).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}</small></div><b>{o.customer} · {o.order_type==='Dine In'?'Meja '+o.table_no:'Take Away'}</b>{o.order_items.map(i=><div key={i.id}>{i.qty} × {i.name}</div>)}{o.note&&<p>Catatan: {o.note}</p>}<strong>{money(o.total)}</strong><small>{o.payment_method==='cash'?'Bayar di kasir':o.payment_method==='qris'?'QRIS':'Transfer bank'} · {o.payment_status==='paid'?'Lunas':o.payment_status==='failed'?'Gagal':'Menunggu bayar'}</small>{o.payment_status==='pending'&&<button disabled={busy} onClick={()=>{if(confirm('Pastikan pembayaran benar-benar sudah diterima. Konfirmasi lunas?'))run(db.rpc('staff_action_v41',{p_id:o.id,p_action:'pay',p_expected:null}))}}>Konfirmasi bayar kasir</button>}{o.payment_status==='paid'&&o.status!=='completed'&&<button disabled={busy} onClick={()=>run(db.rpc('staff_action_v41',{p_id:o.id,p_action:'advance',p_expected:o.status}))}>{({new:'Mulai proses',preparing:'Tandai siap',ready:'Selesaikan'})[o.status]}</button>}</article>;
 return <main className="staff staff-v41"><header className="staff-header"><div><h1>manu coffee <span> / {isAdmin(role)?'Admin':role===ROLES.BARISTA?'Barista':'Portal internal'}</span></h1></div><button onClick={onSignOut}>Keluar</button></header>{!live&&<p className="pwa-notice">DEMO LOKAL · hanya data browser ini; pembayaran simulasi.</p>}{(err||authError)&&<p className="pwa-notice" role="alert">{err||authError}</p>}
 {isStaff(role)&&<>
 <div className="staff-tabs"><button className={tab==='orders'?'selected':''} onClick={()=>T('orders')}>Antrean</button>{staffTabs(role).slice(1).map((t,i)=><button className={tab===t?'selected':''} key={t} onClick={()=>T(t)}>{['Menu & kategori','Laporan & meja','Akun barista'][i]}</button>)}</div>
 {tab==='orders'&&<><div className="staff-toolbar"><h2>Antrean pesanan <small>{connection}</small></h2><button onClick={async()=>{try{if(!audio.current)audio.current=new (window.AudioContext||window.webkitAudioContext)();await audio.current.resume();soundRef.current=!sound;V(!sound);if(!sound)beep()}catch{F('Audio tidak didukung')}}}>{sound?'Matikan suara':'Aktifkan notifikasi suara'}</button></div>
 <div className="kanban">{['pending','new','preparing','ready','completed'].map(s=>{const list=orders.filter(o=>s==='pending'?o.payment_status==='pending':o.payment_status==='paid'&&o.status===s);return <section key={s} className="kanban-col"><h3>{s==='pending'?'Menunggu bayar':states[s]} <span>{list.length}</span></h3>{list.length?list.map(card):<p className="muted">Tidak ada pesanan</p>}</section>})}</div></>}
 {role==='admin'&&tab==='menu'&&<AdminMenu products={products} categories={categories} busy={busy} run={run} onError={F}/>}
 {role==='admin'&&tab==='settings'&&<AdminExtras orders={orders}/>}
 {role==='admin'&&tab==='users'&&<AdminUsers/>}
 </>}</main>
}
