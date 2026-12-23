// All storage and permission checks are handled by the local Node JSON server.
export const live=true;
export const configured=true;
const key='manu-json-session-v5';
const listeners=new Set();
// Pulihkan token persisten terlebih dahulu, lalu token sesi sementara.
let token='',rememberToken=false;
try{
  token=localStorage.getItem(key)||'';
  rememberToken=!!token;
  if(!token)token=sessionStorage.getItem(key)||'';
}catch{}
function setToken(t,remember=rememberToken){
  token=t||'';
  rememberToken=!!token&&!!remember;
  try{
    if(token&&rememberToken){
      localStorage.setItem(key,token);
      sessionStorage.removeItem(key);
    }else if(token){
      sessionStorage.setItem(key,token);
      localStorage.removeItem(key);
    }else{
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
  }catch{}
}
async function request(url,body={}){
 try{
  const requestToken=token;
  const r=await fetch('/api/'+url,{method:'POST',headers:{'Content-Type':'application/json',...(requestToken?{Authorization:'Bearer '+requestToken}:{})},body:JSON.stringify(body),cache:'no-store'});
  const result=await r.json();
  if(r.status===401&&requestToken===token&&url!=='auth/login'&&url!=='auth/signup'){setToken('');for(const fn of listeners)fn('SIGNED_OUT',null)}
  return result;
 }catch{return {data:null,error:{message:'Server JSON tidak terhubung. Jalankan aplikasi melalui npm run dev.'}}}
}
async function signIn(route,b){const {remember,...credentials}=b;const r=await request(route,{...credentials,remember:route==='auth/login'&&remember===true});if(!r.error&&r.data?.token){setToken(r.data.token,route==='auth/login'?!!remember:false);for(const fn of listeners)fn('SIGNED_IN',r.data.session);return {data:{session:r.data.session},error:null}}return r}
class Query{
 constructor(table){this.b={table,op:'select',filters:[]}}
 select(){return this} eq(k,v){this.b.filters.push([k,v]);return this} order(k,o={}){this.b.sort=[k,o.ascending!==false];return this}
 single(){this.b.one=true;return this} insert(value){Object.assign(this.b,{op:'insert',value});return this} update(value){Object.assign(this.b,{op:'update',value});return this} delete(){this.b.op='delete';return this}
 then(resolve,reject){return request('query',this.b).then(resolve,reject)}
}
export const db={
 from:t=>new Query(t),
 auth:{getSession:async()=>{const r=await request('auth/session');if(!r.error&&!r.data?.session)setToken('');return r},onAuthStateChange:fn=>{listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}}},signInWithPassword:b=>signIn('auth/login',b),signUp:b=>signIn('auth/signup',b),signOut:async()=>{const r=await request('auth/logout');if(!r.error){setToken('');for(const fn of listeners)fn('SIGNED_OUT',null)}return r}},
 rpc:(name,p)=>request('rpc',{name,p}),
 functions:{invoke:(name,{body})=>request('functions',{name,body})},
 // Existing periodic polling in the UI synchronises changes across devices.
 channel:()=>({on(){return this},subscribe(cb){cb?.('POLLING');return this}}),removeChannel:()=>{}
};
