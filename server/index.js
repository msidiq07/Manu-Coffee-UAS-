import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {initialProducts} from '../src/products.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const roles=['user','barista','admin'];
const hash=t=>createHash('sha256').update(t).digest('hex');
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const text=(x,n=100)=>typeof x==='string'?x.trim().slice(0,n):'';
const emailOf=x=>text(x,254).toLowerCase();
function passwordHash(password){const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(password,salt,64).toString('hex')}
function verifyPassword(password,stored){if(typeof password!=='string'||password.length>128||!stored)return false;const [salt,key]=stored.split(':');return timingSafeEqual(Buffer.from(key,'hex'),scryptSync(password,salt,64))}
const publicUser=u=>({id:u.id,email:u.email,role:u.role,name:u.name||u.email.split('@')[0],active:u.active===true,created_at:u.created_at||null,last_login_at:u.last_login_at||null});
function account(email,password,role='user',name=''){return {id:randomUUID(),email,role,name:text(name)||email.split('@')[0],active:true,password_hash:passwordHash(password),created_at:new Date().toISOString(),last_login_at:null}}
const validPhoto=x=>x===null||(typeof x==='string'&&x.length<=820000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x));
function validateCredentials(email,password,min=8){if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof password!=='string'||password.length<min||password.length>128)fail('Email valid dan kata sandi minimal '+min+' karakter diperlukan.')}
function seed(){
 const users=[['admin@manu.demo',process.env.MANU_ADMIN_PASSWORD||'ManuDemo123!','admin'],['barista@manu.demo',process.env.MANU_BARISTA_PASSWORD||'ManuDemo123!','barista'],['pelanggan@manu.demo',process.env.MANU_CUSTOMER_PASSWORD||'ManuDemo123!','user']].map(([e,p,r])=>{validateCredentials(e,p);return account(e,p,r)});
 return {version:1,users,products:initialProducts.map(p=>({...p,available:true})),categories:['Coffee','Non Coffee','Pastries'].map(name=>({name})),tables:Array.from({length:10},(_,i)=>({number:String(i+1).padStart(2,'0'),active:true})),orders:[],next_order_number:1,store_settings:[{id:1,photo_url:null}],sessions:[]};
}
// Migrate legacy orders once, oldest first, keeping their internal IDs intact.
function ensureOrderNumbers(state){
 const valid=n=>Number.isSafeInteger(n)&&n>0;
 const sorted=state.orders.map((order,index)=>({order,index})).sort((a,b)=>{
  const timeA=Date.parse(a.order.created_at)||0,timeB=Date.parse(b.order.created_at)||0;
  return timeA-timeB||b.index-a.index;
 });
 let next=valid(state.next_order_number)?state.next_order_number:1,changed=false;
 const seen=new Set(),missing=[];
 for(const {order} of sorted){
  if(valid(order.order_number)&&!seen.has(order.order_number)){seen.add(order.order_number);next=Math.max(next,order.order_number+1)}
  else missing.push(order);
 }
 for(const order of missing){if(!valid(next))throw Error('Nomor pesanan melebihi batas aman.');order.order_number=next++;changed=true}
 if(state.next_order_number!==next){state.next_order_number=next;changed=true}
 return changed;
}
export function createServer({dbFile=path.join(root,'data','database.json'),dist=path.join(root,'dist')}={}){
 fs.mkdirSync(path.dirname(dbFile),{recursive:true,mode:0o700});
 function write(state){const tmp=dbFile+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(state,null,2)+'\n',{mode:0o600});fs.renameSync(tmp,dbFile)}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}}
 let state;
 if(fs.existsSync(dbFile)){state=JSON.parse(fs.readFileSync(dbFile,'utf8'));if(state.version!==1||!Array.isArray(state.users)||!Array.isArray(state.orders))throw Error('Database JSON tidak valid; pulihkan backup.')}
 else{state=seed();write(state)}
 let changed=ensureOrderNumbers(state);
 // Prior versions had no active/name fields; keep all legacy accounts enabled.
 for(const u of state.users){
  if(typeof u.active!=='boolean'){u.active=true;changed=true}
  if(typeof u.name!=='string'||!u.name.trim()){u.name=u.email.split('@')[0];changed=true}
 }
 for(const p of state.products){
  if(p.image_url)continue;
  const original=initialProducts.find(x=>x.id===p.id&&x.name===p.name);
  if(original?.image_url){p.image_url=original.image_url;changed=true}
 }
 if(changed)write(state);
 const change=fn=>{const next=structuredClone(state);const out=fn(next);write(next);state=next;return out};
 const loginAttempts=new Map();
 function authenticate(req){const token=req.headers.authorization?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];if(!token)return null;const s=state.sessions.find(s=>s.token_hash===hash(token)&&s.expires>Date.now());return s?state.users.find(u=>u.id===s.user_id&&u.active===true)||null:null}
 const requireUser=u=>{if(!u)fail('Silakan masuk terlebih dahulu.',401);return u};
 const requireRole=(u,...allowed)=>{requireUser(u);if(!allowed.includes(u.role))fail('Akses ditolak.',403)};
 function newSession(d,u,remember=false){const account=d.users.find(x=>x.id===u.id);account.last_login_at=new Date().toISOString();const token=randomBytes(32).toString('hex');d.sessions=d.sessions.filter(s=>s.expires>Date.now());d.sessions.push({token_hash:hash(token),user_id:u.id,expires:Date.now()+(remember?30:7)*86400000});return {session:{user:publicUser(account)},token}}
 function login(req,b){
  const ip=req.socket.remoteAddress||'local',now=Date.now();for(const [k,v] of loginAttempts)if(v.until<=now)loginAttempts.delete(k);
  const entry=loginAttempts.get(ip)||{count:0,until:now+60000};if(entry.count>=10)fail('Terlalu banyak percobaan. Coba lagi dalam satu menit.',429);
  const u=state.users.find(u=>u.email===emailOf(b.email));if(!u||!verifyPassword(b.password,u.password_hash)){entry.count++;loginAttempts.set(ip,entry);fail('Email atau kata sandi tidak cocok.',401)}
  if(!u.active)fail('Akun dinonaktifkan. Hubungi admin.',403);
  loginAttempts.delete(ip);return change(d=>newSession(d,u,b.remember===true));
 }
 function query(u,b){
  requireUser(u);
  const {table,op='select',filters=[],sort,one=false,value={}}=b;
  if(!['profiles','orders','products','categories','tables','store_settings'].includes(table)||!['select','insert','update','delete'].includes(op)||!Array.isArray(filters)||filters.length>8)fail('Query tidak valid.');
  const match=r=>filters.every(f=>Array.isArray(f)&&f.length===2&&Object.hasOwn(r,f[0])&&r[f[0]]===f[1]);
  if(op==='select'){
   let rows;
   if(table==='profiles'){rows=[publicUser(u)]}
   else if(table==='orders'){rows=state.orders.filter(o=>u.role==='user'?o.customer_id===u.id:true).map(o=>{const {request_id,tracking_token,customer_id,...safe}=o;return u.role==='user'?{...safe,tracking_token}:safe})}
   else {rows=state[table].filter(r=>table==='products'&&u.role==='user'?r.available:table==='tables'&&u.role==='user'?r.active:true)}
   // The UI only selects its own profile; order result contains safe, role-filtered data.
   rows=rows.filter(match);if(sort&&typeof sort[0]==='string')rows=[...rows].sort((a,b)=>String(a[sort[0]]??'').localeCompare(String(b[sort[0]]??''),undefined,{numeric:true})*(sort[1]?1:-1));
   return one?rows[0]||null:rows;
  }
  requireRole(u,'admin');if(!['products','categories','tables','store_settings'].includes(table))fail('Akses ditolak.',403);
  if(op!=='insert'&&!filters.length)fail('Filter diperlukan.');
  return change(d=>{
   const rows=d[table],matches=rows.filter(match);
   if(table==='products'){
    if(op==='delete')fail('Arsipkan produk, jangan hapus.');
    const clean={};if(Object.hasOwn(value,'name')){clean.name=text(value.name);if(!clean.name)fail('Nama produk diperlukan.')}
    if(Object.hasOwn(value,'price')){if(!Number.isInteger(value.price)||value.price<1||value.price>10000000)fail('Harga tidak valid.');clean.price=value.price}
    if(Object.hasOwn(value,'category')){if(!d.categories.some(c=>c.name===value.category))fail('Kategori tidak valid.');clean.category=value.category}
    if(Object.hasOwn(value,'desc'))clean.desc=text(value.desc,500);
    if(Object.hasOwn(value,'available')){if(typeof value.available!=='boolean')fail('Status tidak valid.');clean.available=value.available}
    if(Object.hasOwn(value,'image_url')){if(!validPhoto(value.image_url))fail('Foto tidak valid.');clean.image_url=value.image_url}
    if(op==='insert'){if(!clean.name||!clean.price||!clean.category)fail('Lengkapi produk.');rows.push({id:Math.max(0,...rows.map(r=>r.id))+1,art:'latte',desc:'',available:false,...clean})}else matches.forEach(r=>Object.assign(r,clean));
   }else if(table==='categories'){
    if(op==='delete'){if(matches.some(r=>d.products.some(p=>p.category===r.name)))fail('Pindahkan produk terlebih dahulu.');d.categories=rows.filter(r=>!matches.includes(r))}
    else{const name=text(value.name,50);if(!name||rows.some(r=>r.name===name&&!matches.includes(r)))fail('Kategori kosong atau sudah ada.');if(op==='insert'){if(rows.some(r=>r.name===name))fail('Kategori sudah ada.');rows.push({name})}else{if(matches.length!==1)fail('Pilih satu kategori.');const old=matches[0].name;matches[0].name=name;d.products.filter(p=>p.category===old).forEach(p=>p.category=name)}}
   }else if(table==='tables'){
    if(op==='insert'){const number=text(value.number,20);if(!number||rows.some(t=>t.number===number))fail('Nomor meja kosong atau sudah ada.');rows.push({number,active:true})}
    else if(op==='update'&&typeof value.active==='boolean')matches.forEach(r=>r.active=value.active);else fail('Operasi meja tidak valid.');
   }else{
    if(op!=='update'||!validPhoto(value.photo_url))fail('Foto tidak valid.');matches.forEach(r=>r.photo_url=value.photo_url);
   }
   return null;
  });
 }
 function rpc(u,{name,p={}}){
  requireUser(u);
  if(name==='create_order_v41'){
   requireRole(u,'user');const request=text(p.p_request,80);if(!request)fail('Permintaan tidak valid.');
   const prior=state.orders.find(o=>o.customer_id===u.id&&o.request_id===request);if(prior)return {id:prior.id,order_number:prior.order_number,token:prior.tracking_token,total:prior.total};
   if(!['Dine In','Take Away'].includes(p.p_type)||!['cash','qris','transfer'].includes(p.p_method)||!text(p.p_customer)||!Array.isArray(p.p_items)||!p.p_items.length||p.p_items.length>50)fail('Pesanan tidak valid.');
   if(p.p_type==='Dine In'&&!state.tables.some(t=>t.number===p.p_table&&t.active))fail('Meja tidak tersedia.');
   const ids=new Set();const items=p.p_items.map(i=>{const product=state.products.find(x=>x.id===i.id&&x.available);if(!product||!Number.isInteger(i.qty)||i.qty<1||i.qty>50||ids.has(i.id))fail('Menu atau jumlah tidak valid.');ids.add(i.id);return {id:randomUUID(),name:product.name,qty:i.qty,price:product.price}});
   const o={id:randomUUID(),customer_id:u.id,request_id:request,tracking_token:randomUUID(),customer:text(p.p_customer),created_at:new Date().toISOString(),order_type:p.p_type,table_no:p.p_type==='Dine In'?p.p_table:'',note:text(p.p_note,500),order_items:items,total:items.reduce((s,i)=>s+i.price*i.qty,0),status:'new',payment_status:'pending',payment_method:p.p_method};
   return change(d=>{if(!Number.isSafeInteger(d.next_order_number)||d.next_order_number<1||d.next_order_number>=Number.MAX_SAFE_INTEGER)fail("Nomor pesanan melebihi batas aman.");o.order_number=d.next_order_number++;d.orders.unshift(o);return {id:o.id,order_number:o.order_number,token:o.tracking_token,total:o.total}});
  }
  if(name==='track_order'){const o=state.orders.find(o=>o.id===p.p_id&&o.customer_id===u.id&&o.tracking_token===p.p_token);if(!o)fail('Pesanan tidak ditemukan.',404);return {order_number:o.order_number,status:o.status,payment_status:o.payment_status,total:o.total,payment_method:o.payment_method}}
  if(name==='staff_action_v41'){
   requireRole(u,'admin','barista');return change(d=>{const o=d.orders.find(o=>o.id===p.p_id);if(!o)fail('Pesanan tidak ditemukan.',404);
    if(p.p_action==='pay'&&o.payment_status==='pending'){o.payment_status='paid';o.paid_at=new Date().toISOString();o.paid_by=u.id}
    else if(p.p_action==='advance'&&o.payment_status==='paid'&&o.status===p.p_expected&&['new','preparing','ready'].includes(o.status))o.status={new:'preparing',preparing:'ready',ready:'completed'}[o.status];
    else fail('Status pesanan sudah berubah.',409);return null});
  }
  fail('Aksi tidak tersedia.',404);
 }
 function functions(u,{name,body={}}){
  requireRole(u,'admin');if(name!=='staff-users')fail('Fungsi tidak tersedia.',404);
  if(body.action==='list')return {users:state.users.filter(x=>x.role==='barista').map(publicUser)};
  if(body.action==='create'){
   const email=emailOf(body.email);validateCredentials(email,body.password,12);
   const displayName=text(body.name)||email.split('@')[0];
   if(state.users.some(x=>x.email===email))fail('Email sudah digunakan.',409);
   return change(d=>{const a=account(email,body.password,'barista',displayName);d.users.push(a);return {ok:true,user:publicUser(a)}})
  }
  if(!['edit','password','set-active','delete'].includes(body.action))fail('Aksi tidak tersedia.',404);
  const target=state.users.find(x=>x.id===body.id&&x.role==='barista');
  if(!target)fail('Akun barista tidak ditemukan.',404);
  // Only admins may edit a barista. No action accepts a role or user ID change.
  return change(d=>{
   const a=d.users.find(x=>x.id===target.id);
   const revoke=()=>{d.sessions=d.sessions.filter(x=>x.user_id!==a.id)};
   if(body.action==='edit'){
    const email=emailOf(body.email),displayName=text(body.name);
    if(!displayName||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Nama dan email valid diperlukan.');
    if(d.users.some(x=>x.id!==a.id&&x.email===email))fail('Email sudah digunakan.',409);
    if(email!==a.email)revoke();
    a.email=email;a.name=displayName;
   }else if(body.action==='password'){
    validateCredentials(a.email,body.password,12);
    a.password_hash=passwordHash(body.password);a.password_changed_at=new Date().toISOString();revoke();
   }else if(body.action==='set-active'){
    if(typeof body.active!=='boolean')fail('Status akun tidak valid.');
    a.active=body.active;if(!a.active)revoke();
   }else{
    if(a.active)fail('Nonaktifkan akun sebelum menghapusnya.',409);
    d.users=d.users.filter(x=>x.id!==a.id);revoke();return {ok:true};
   }
   return {ok:true,user:publicUser(a)};
  });
 }
 const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'};
 return http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');
  const reply=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname.startsWith('/api/')){
    if(req.method!=='POST')fail('Method tidak diizinkan.',405);
    let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>1000000)fail('Data terlalu besar.',413)}
    let b;try{b=JSON.parse(raw||'{}')}catch{fail('JSON tidak valid.')}if(!b||typeof b!=='object'||Array.isArray(b))fail('Data tidak valid.');
    const u=authenticate(req);let data;
    switch(url.pathname){
     case '/api/auth/login':data=login(req,b);break;
     case '/api/auth/signup':{const email=emailOf(b.email);validateCredentials(email,b.password);if(state.users.some(x=>x.email===email))fail('Email sudah digunakan.',409);data=change(d=>{const a=account(email,b.password);d.users.push(a);return newSession(d,a)});break}
     case '/api/auth/session':data={session:u?{user:publicUser(u)}:null};break;
     case '/api/auth/logout':{const token=req.headers.authorization?.slice(7);if(token)change(d=>{d.sessions=d.sessions.filter(s=>s.token_hash!==hash(token))});data=null;break}
     case '/api/query':data=query(u,b);break;
     case '/api/rpc':data=rpc(u,b);break;
     case '/api/functions':data=functions(u,b);break;
     default:fail('Endpoint tidak ditemukan.',404)
    }
    return reply(200,{data,error:null});
   }
   if(!['GET','HEAD'].includes(req.method))fail('Method tidak diizinkan.',405);
   // Serve only the compiled public directory; JSON database is never under dist.
   let relative=decodeURIComponent(url.pathname).replace(/^\/+/, '')||'index.html';
   const file=path.resolve(dist,relative);
   if(!file.startsWith(path.resolve(dist)+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return reply(404,{error:{message:'Tidak ditemukan.'}});
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':relative.startsWith('assets/')?'public, max-age=31536000, immutable':'no-cache'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
  }catch(e){if(!res.headersSent)reply(e.status||500,{data:null,error:{message:e.status?e.message:'Server tidak dapat memproses permintaan.'}});else res.end();if(!e.status)console.error(e)}
 });
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||5180);
 if(!fs.existsSync(path.join(root,'dist','index.html'))){console.error('Jalankan npm run build dahulu.');process.exit(1)}
 createServer().listen(port,host,()=>console.log('Manu Coffee JSON: http://'+(host==='0.0.0.0'?'localhost':host)+':'+port+' | data/database.json'));
}
