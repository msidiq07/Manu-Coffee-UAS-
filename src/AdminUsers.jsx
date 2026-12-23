import React,{useEffect,useRef,useState} from 'react';
import {Users as UsersIcon,UserCheck,UserX,UserPlus,Search,Edit3,KeyRound,Power,Trash2,Eye,EyeOff,X,Mail,Clock3,ShieldCheck} from 'lucide-react';
import {db} from './backend';
import {displayTimestamp} from './salesReport';

async function staffAction(body){const {data,error}=await db.functions.invoke('staff-users',{body});if(error||data?.error)throw Error(data?.error||error.message);return data}
function AccountDialog({mode,user,onSave,onClose}){
 const ref=useRef(null),[name,N]=useState(user?.name||''),[email,E]=useState(user?.email||''),[password,P]=useState(''),[confirmPassword,C]=useState(''),[show,S]=useState(false),[busy,B]=useState(false),[error,F]=useState('');
 const isCreate=mode==='create',isEdit=mode==='edit',needsPassword=!isEdit;
 useEffect(()=>{const d=ref.current;d.showModal();return()=>{if(d.open)d.close()}},[]);
 const submit=async e=>{
  e.preventDefault();F('');if(busy)return;
  if((isCreate||isEdit)&&(!name.trim()||!email.trim()))return F('Nama dan email wajib diisi.');
  if(needsPassword&&(password.length<12||password.length>128))return F('Kata sandi harus 12–128 karakter.');
  if(needsPassword&&password!==confirmPassword)return F('Konfirmasi kata sandi tidak sama.');
  B(true);
  try{await onSave(isCreate?{action:'create',name:name.trim(),email:email.trim(),password}:isEdit?{action:'edit',id:user.id,name:name.trim(),email:email.trim()}:{action:'password',id:user.id,password});onClose()}catch(e){F(e.message)}finally{B(false)}
 };
 return <dialog ref={ref} className="account-dialog" aria-labelledby="account-dialog-title" onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
  <div className="account-dialog-header"><div><h2 id="account-dialog-title">{isCreate?'Tambah akun barista':isEdit?'Edit akun barista':'Ganti kata sandi'}</h2><p>{isCreate?'Buat email login dan kata sandi untuk barista baru.':(user?.name||user?.email)+' · '+user?.email}</p></div><button className="account-icon-action" type="button" aria-label="Tutup" onClick={onClose} disabled={busy}><X size={20}/></button></div>
  <form className="account-form" onSubmit={submit}>
   {(isCreate||isEdit)&&<><label>Nama lengkap<input value={name} onChange={e=>N(e.target.value)} required maxLength={100} autoComplete="name" placeholder="Nama barista" disabled={busy} autoFocus/></label><label>Email login<input type="email" value={email} onChange={e=>E(e.target.value)} required maxLength={254} autoComplete="off" placeholder="barista@email.com" disabled={busy}/></label></>}
   {needsPassword&&<><label>Kata sandi {isCreate?'':'baru'}<div className="account-password-field"><input type={show?'text':'password'} value={password} onChange={e=>P(e.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" placeholder="Minimal 12 karakter" disabled={busy} autoFocus={mode==='password'}/><button type="button" className="account-icon-action" aria-label={show?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>S(v=>!v)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label><label>Konfirmasi kata sandi<input type={show?'text':'password'} value={confirmPassword} onChange={e=>C(e.target.value)} required minLength={12} maxLength={128} autoComplete="new-password" placeholder="Ulangi kata sandi" disabled={busy}/></label></>}
   {mode==='password'&&<div className="account-notice"><ShieldCheck size={18}/><span>Semua sesi login barista ini akan berakhir. Barista harus masuk kembali menggunakan kata sandi baru.</span></div>}
   {isEdit&&<div className="account-notice"><Mail size={18}/><span>Jika email login diubah, barista harus masuk kembali dengan email baru.</span></div>}
   {error&&<p className="account-error" role="alert">{error}</p>}
   <div className="account-dialog-actions"><button type="button" className="account-action" onClick={onClose} disabled={busy}>Batal</button><button type="submit" className="account-action primary" disabled={busy}>{busy?'Menyimpan...':isCreate?'Buat akun':'Simpan perubahan'}</button></div>
  </form>
 </dialog>
}
function AccountStat({icon:Icon,label,value}){return <div className="account-stat"><span className="account-stat-icon"><Icon size={21}/></span><div><small>{label}</small><strong>{value}</strong></div></div>}
export default function AdminUsers(){
 const [users,U]=useState([]),[error,E]=useState(''),[notice,N]=useState(''),[loading,L]=useState(true),[busy,B]=useState(false),[query,Q]=useState(''),[filter,F]=useState('all'),[dialog,D]=useState(null);
 const load=async()=>{try{const data=await staffAction({action:'list'});U(data.users||[]);E('')}catch(e){E(e.message)}finally{L(false)}};
 useEffect(()=>{load()},[]);
 const mutate=async body=>{const data=await staffAction(body);await load();N(({create:'Akun barista berhasil dibuat.',edit:'Informasi akun berhasil diperbarui.',password:'Kata sandi berhasil diubah. Sesi lama telah diakhiri.','set-active':body.active?'Akun barista berhasil diaktifkan.':'Akun dinonaktifkan. Sesi lama telah diakhiri.',delete:'Akun barista berhasil dihapus.'})[body.action]);return data};
 const changeStatus=async u=>{if(busy)return;if(u.active&&!confirm('Nonaktifkan akun '+u.name+'? Semua sesi login akun ini akan berakhir.'))return;B(true);E('');N('');try{await mutate({action:'set-active',id:u.id,active:!u.active})}catch(e){E(e.message)}finally{B(false)}};
 const remove=async u=>{if(busy||!confirm('Hapus permanen akun '+u.name+'? Gunakan nonaktifkan jika ingin menyimpan akun.'))return;B(true);E('');N('');try{await mutate({action:'delete',id:u.id})}catch(e){E(e.message)}finally{B(false)}};
 const filtered=users.filter(u=>(filter==='all'||(filter==='active'?u.active:!u.active))&&((u.name||'')+' '+u.email).toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>Number(b.active)-Number(a.active)||a.name.localeCompare(b.name));
 return <section className="admin-accounts">
  <div className="account-heading"><div><h2>Akun barista</h2><p>Kelola akses staf, identitas login, dan keamanan akun.</p></div><button className="account-action primary" onClick={()=>{N('');D({mode:'create'})}}><UserPlus size={18}/> Tambah barista</button></div>
  <div className="account-stats"><AccountStat icon={UsersIcon} label="Total barista" value={users.length}/><AccountStat icon={UserCheck} label="Akun aktif" value={users.filter(u=>u.active).length}/><AccountStat icon={UserX} label="Akun nonaktif" value={users.filter(u=>!u.active).length}/></div>
  {error&&<p className="account-error" role="alert">{error}</p>}{notice&&<p className="account-success" role="status">{notice}</p>}
  <section className="account-panel"><div className="account-panel-heading"><div><h3>Daftar barista</h3><p>Hanya akun aktif yang dapat mengakses dashboard barista.</p></div><span>{filtered.length} akun</span></div><div className="account-tools"><label className="account-search"><Search size={18}/><input value={query} onChange={e=>Q(e.target.value)} aria-label="Cari barista" placeholder="Cari nama atau email..."/></label><select aria-label="Filter status akun" value={filter} onChange={e=>F(e.target.value)}><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select><button className="account-action" onClick={()=>{L(true);load()}} disabled={loading}>Muat ulang</button></div>
  <div className="account-list">{filtered.map(u=><article className="account-card" key={u.id}><div className="account-card-main"><div className="account-avatar" aria-hidden="true">{(u.name||u.email).slice(0,2).toUpperCase()}</div><div className="account-identity"><h3>{u.name||u.email}</h3><p><Mail size={14}/><span>{u.email}</span></p></div><span className={'account-badge '+(u.active?'active':'inactive')}><i/>{u.active?'Aktif':'Nonaktif'}</span></div>
   <div className="account-meta"><div><span>Dibuat</span><b>{displayTimestamp(u.created_at)}</b></div><div><span><Clock3 size={13}/> Login terakhir</span><b>{u.last_login_at?displayTimestamp(u.last_login_at):'Belum tercatat'}</b></div></div>
   <div className="account-actions"><button className="account-action" disabled={busy} onClick={()=>D({mode:'edit',user:u})}><Edit3 size={16}/> Edit akun</button><button className="account-action" disabled={busy} onClick={()=>D({mode:'password',user:u})}><KeyRound size={16}/> Ganti password</button><button className={'account-action '+(u.active?'danger':'enable')} disabled={busy} onClick={()=>changeStatus(u)}><Power size={16}/>{u.active?'Nonaktifkan':'Aktifkan'}</button>{!u.active&&<button className="account-action danger" disabled={busy} onClick={()=>remove(u)}><Trash2 size={15}/> Hapus</button>}</div>
  </article>)}</div>
  {loading&&!users.length?<p className="account-empty">Memuat akun...</p>:!filtered.length?<div className="account-empty"><UsersIcon size={30}/><h3>Tidak ada akun barista</h3><p>Coba ubah pencarian atau tambahkan akun baru.</p></div>:null}
  </section><p className="account-footnote"><ShieldCheck size={17}/> Kata sandi tidak pernah ditampilkan kembali dari database. Penonaktifan, perubahan email, dan penggantian kata sandi mengakhiri sesi lama.</p>
  {dialog&&<AccountDialog mode={dialog.mode} user={dialog.user} onSave={mutate} onClose={()=>D(null)}/>}
 </section>
}
