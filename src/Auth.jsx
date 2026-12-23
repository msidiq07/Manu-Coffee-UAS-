import React,{useEffect,useState} from 'react';
import {Coffee,Eye,EyeOff,ArrowRight} from 'lucide-react';
import {db,live} from './backend';
import {ROLES,roleDestination} from './roles';

export function useAuth(){
  const [session,setSession]=useState(null),[ready,setReady]=useState(false),[profile,setProfile]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  const id=session?.user?.id;
  useEffect(()=>{
    let active=true,changed=false;
    const {data}=db.auth.onAuthStateChange((_,s)=>{changed=true;if(active){setSession(s);setReady(true)}});
    db.auth.getSession().then(({data,error})=>{if(active&&!changed){setSession(data?.session||null);setError(error?'Sesi tidak dapat diperiksa. Silakan masuk kembali.':'');setReady(true)}}).catch(()=>{if(active&&!changed){setError('Sesi tidak dapat diperiksa. Silakan masuk kembali.');setReady(true)}});
    return()=>{active=false;data.subscription.unsubscribe()};
  },[]);
  useEffect(()=>{
    setProfile(null);setError('');
    if(!id)return;
    let active=true;
    db.from('profiles').select('role').eq('id',id).single().then(({data,error})=>{
      if(!active)return;
      if(error||!Object.values(ROLES).includes(data?.role)){setError('Role akun tidak dapat diverifikasi. Hubungi pengelola kedai atau coba lagi.');return}
      setProfile({id,role:data.role});
    }).catch(()=>{if(active)setError('Gagal memeriksa role akun. Coba lagi.')});
    return()=>{active=false};
  },[id,retry]);
  const role=id&&profile?.id===id?profile.role:null;
  useEffect(()=>{
    if(!role)return;
    const align=()=>{const target=roleDestination(role);if(location.hash!==target)history.replaceState(history.state,'',location.pathname+location.search+target)};
    align();window.addEventListener('hashchange',align);return()=>window.removeEventListener('hashchange',align);
  },[role]);
  const signOut=async()=>{
    try{const {error}=await db.auth.signOut();if(error)throw error;setProfile(null);setSession(null);history.replaceState(history.state,'',location.pathname+location.search)}
    catch(e){setError('Gagal keluar: '+e.message)}
  };
  return {session,ready,role,error,signOut,retry:()=>setRetry(n=>n+1)};
}

export function AuthStatus({text,error,onRetry,onSignOut}){
  return <main className="auth-page"><section className="auth-card"><div className="auth-logo"><Coffee size={30}/></div><h1>manu coffee</h1><p role={error?'alert':'status'}>{error||text}</p>{onRetry&&error&&<button className="primary-btn auth-submit" onClick={onRetry}>Coba lagi</button>}{onSignOut&&<button className="auth-switch" onClick={onSignOut}>Keluar</button>}</section></main>
}

const rememberedEmailKey='manu-remembered-email';
function rememberedEmail(){try{return localStorage.getItem(rememberedEmailKey)||''}catch{return ''}}
export default function Login(){
  const [register,setRegister]=useState(false),[email,setEmail]=useState(rememberedEmail),[password,setPassword]=useState(''),[remember,setRemember]=useState(()=>!!rememberedEmail()),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const submit=async e=>{
    e.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
    try{
      if(register){
        const {data,error}=await db.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:location.origin+location.pathname+location.search}});
        if(error)throw error;
        if(!data.session){setRegister(false);setPassword('');setNotice('Akun dibuat. Silakan masuk.')}
      }else{
        const {error}=await db.auth.signInWithPassword({email:email.trim(),password,remember});
        if(error)throw error;
        try{if(remember)localStorage.setItem(rememberedEmailKey,email.trim());else localStorage.removeItem(rememberedEmailKey)}catch{}
      }
    }catch(e){setError(e.message||'Tidak dapat masuk. Coba lagi.')}finally{setBusy(false)}
  };
  return <main className="auth-page"><section className="auth-card">
    <div className="auth-logo"><Coffee size={30}/></div><div className="auth-wordmark">manu coffee</div>
    <h1>{register?'Buat akun pelanggan':'Selamat datang kembali'}</h1>
    <p>{register?'Daftar untuk memesan dan melihat riwayat pesanan.':'Masuk dengan email dan kata sandi akun Anda.'}</p>
    <form onSubmit={submit} className="auth-form">
      <label>Email<input type="email" autoComplete="email" placeholder="nama@email.com" value={email} onChange={e=>setEmail(e.target.value)} required disabled={busy}/></label>
      <label>Kata sandi<div className="auth-password"><input type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={register?'Minimal 8 karakter':'Masukkan kata sandi'} minLength={register?8:undefined} required disabled={busy}/><button type="button" aria-label={show?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>setShow(s=>!s)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>
      {!register&&<label className="auth-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={busy}/> <span>Ingat akun saya dan tetap masuk di perangkat ini (30 hari)</span></label>}
      {error&&<p className="auth-error" role="alert">{error}</p>}{notice&&<p className="auth-notice" role="status">{notice}</p>}
      <button className="primary-btn auth-submit" disabled={busy}>{busy?'Mohon tunggu...':register?'Daftar':'Masuk'}<ArrowRight size={18}/></button>
    </form>
    {live&&<p className="auth-footer">{register?'Sudah punya akun?':'Belum punya akun?'} <button type="button" className="auth-switch" disabled={busy} onClick={()=>{setRegister(v=>!v);setError('');setNotice('');setPassword('')}}>{register?'Masuk':'Daftar pelanggan'}</button></p>}
    {!live&&<p className="auth-demo">Gunakan akun awal pada panduan README.</p>}
  </section></main>
}
