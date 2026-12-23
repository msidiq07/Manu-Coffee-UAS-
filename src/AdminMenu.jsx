import React,{useEffect,useRef,useState} from 'react';
import {Plus,Search,Edit3,Archive,RotateCcw,ImagePlus,Package,CheckCircle2,Layers,X,Trash2,Save} from 'lucide-react';
import {db} from './backend';
import {uploadPhoto} from './AdminExtras';
const money=n=>'Rp '+Number(n).toLocaleString('id-ID');
function ProductEditor({product,categories,busy,run,onClose,initialCategory}){
 const dialog=useRef(null),[photo,setPhoto]=useState(null),[photoError,E]=useState(''),[reading,R]=useState(false);
 const editing=!!product;
 useEffect(()=>{const d=dialog.current;d.showModal();return()=>{if(d.open)d.close()}},[]);
 const submit=async e=>{
  e.preventDefault();if(busy||reading)return;
  const f=new FormData(e.currentTarget);
  const value={name:String(f.get('name')).trim(),price:Number(f.get('price')),category:f.get('category'),desc:String(f.get('desc')).trim(),available:f.has('available'),...(photo?{image_url:photo}:{})};
  if(!value.name||!Number.isSafeInteger(value.price)||value.price<1)return E('Nama dan harga produk wajib diisi.');
  const ok=await run(editing?db.from('products').update(value).eq('id',product.id):db.from('products').insert(value));
  if(ok)onClose();else E("Produk belum tersimpan. Periksa data dan pesan kesalahan, lalu coba lagi.");
 };
 return <dialog ref={dialog} className="product-editor" onCancel={e=>{e.preventDefault();if(!busy&&!reading)onClose()}} aria-labelledby="product-editor-title">
  <div className="editor-heading"><div><h2 id="product-editor-title">{editing?'Edit produk':'Tambah produk'}</h2><p>{editing?product.name:'Lengkapi informasi menu baru.'}</p></div><button type="button" className="icon-action" aria-label="Tutup editor" onClick={onClose} disabled={busy||reading}><X size={20}/></button></div>
  <form onSubmit={submit} className="editor-form">
   <div className="editor-photo">{(photo||product?.image_url)?<img src={photo||product.image_url} alt="Pratinjau produk"/>:<div className="photo-placeholder"><ImagePlus size={30}/><span>Belum ada foto</span></div>}</div>
   <label className="file-field"><span>Foto produk</span><input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||reading} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;E('');R(true);try{setPhoto(await uploadPhoto(file))}catch(err){E(err.message)}finally{R(false)}}}/><small>JPG, PNG, WebP · maks. 600 KB</small></label>
   {photoError&&<p className="editor-error" role="alert">{photoError}</p>}
   <label>Nama produk<input name="name" defaultValue={product?.name||''} maxLength={100} required autoFocus/></label>
   <div className="editor-grid"><label>Harga (Rp)<input name="price" type="number" min="1" max="10000000" step="1" defaultValue={product?.price||''} required/></label><label>Kategori<select name="category" defaultValue={product?.category||initialCategory||categories[0]?.name} required>{categories.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select></label></div>
   <label>Deskripsi<textarea name="desc" rows={3} maxLength={500} defaultValue={product?.desc||''} placeholder="Deskripsi singkat produk"/></label>
   <label className="availability-field"><input type="checkbox" name="available" defaultChecked={product?.available??true}/> Tersedia untuk pelanggan</label>
   <div className="editor-actions"><button type="button" className="secondary-action" onClick={onClose} disabled={busy||reading}>Batal</button><button type="submit" className="primary-action" disabled={busy||reading||!categories.length}><Save size={16}/> {busy?'Menyimpan...':'Simpan produk'}</button></div>
  </form>
 </dialog>
}

export default function AdminMenu({products,categories,busy,run,onError}){
 const [search,S]=useState(''),[category,C]=useState(''),[status,T]=useState('all'),[categoryName,N]=useState(''),[rename,R]=useState(null),[editor,E]=useState(null);
 const filtered=products.filter(p=>(!category||p.category===category)&&(status==='all'||(status==='active'?p.available:!p.available))&&[p.name,p.desc,p.category].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
 const addCategory=async e=>{e.preventDefault();const name=categoryName.trim();if(!name)return;if(await run(db.from('categories').insert({name}))){N('');C(name)}};
 const saveCategory=async e=>{e.preventDefault();const old=rename;const name=String(new FormData(e.currentTarget).get('name')).trim();if(!name)return;if(await run(db.from('categories').update({name}).eq('name',old))){if(category===old)C(name);R(null)}};
 const deleteCategory=async c=>{if(products.some(p=>p.category===c.name))return onError('Pindahkan produk dari kategori ini sebelum menghapusnya.');if(!confirm('Hapus kategori '+c.name+'?'))return;if(await run(db.from('categories').delete().eq('name',c.name))){if(category===c.name)C('');if(rename===c.name)R(null)}};
 return <section className="admin-menu">
  <div className="catalog-heading"><div><h2>Menu & kategori</h2><p>Kelola katalog menu, harga, foto, dan ketersediaan produk.</p></div><button className="primary-action" disabled={busy||!categories.length} onClick={()=>E({product:null})}><Plus size={19}/> Tambah produk</button></div>
  <div className="catalog-stats">
   <div><Package size={21}/><span>Total produk<strong>{products.length}</strong></span></div>
   <div><CheckCircle2 size={21}/><span>Produk tersedia<strong>{products.filter(p=>p.available).length}</strong></span></div>
   <div><Layers size={21}/><span>Kategori<strong>{categories.length}</strong></span></div>
  </div>
  <div className="catalog-layout">
   <aside className="category-panel">
    <h3>Kategori</h3>
    <form className="category-add" onSubmit={addCategory}><label className="sr-only" htmlFor="new-category">Nama kategori baru</label><input id="new-category" placeholder="Kategori baru" value={categoryName} onChange={e=>N(e.target.value)} required maxLength={50}/><button className="primary-action icon-action" type="submit" title="Tambah kategori" aria-label="Tambah kategori" disabled={busy}><Plus size={18}/></button></form>
    <button className={'category-filter '+(!category?'selected':'')} onClick={()=>C('')}><span>Semua produk</span><b>{products.length}</b></button>
    {categories.map(c=><div className="category-entry" key={c.name}>
     {rename===c.name?<form className="category-rename" onSubmit={saveCategory}><input aria-label="Nama kategori" name="name" defaultValue={c.name} required maxLength={50}/><button type="submit" className="icon-action" title="Simpan nama" disabled={busy}><Save size={16}/></button><button type="button" className="icon-action" title="Batal" onClick={()=>R(null)}><X size={16}/></button></form>:<><button className={'category-filter '+(category===c.name?'selected':'')} onClick={()=>C(c.name)}><span>{c.name}</span><b>{products.filter(p=>p.category===c.name).length}</b></button><div className="category-actions"><button className="icon-action" title={'Edit '+c.name} aria-label={'Edit '+c.name} onClick={()=>R(c.name)}><Edit3 size={15}/></button><button className="icon-action danger-action" title={'Hapus '+c.name} aria-label={'Hapus '+c.name} disabled={busy} onClick={()=>deleteCategory(c)}><Trash2 size={15}/></button></div></>}
    </div>)}
   </aside>
   <section className="catalog-products">
    <div className="catalog-tools"><div className="catalog-search"><Search size={19}/><input aria-label="Cari produk" placeholder="Cari nama produk..." value={search} onChange={e=>S(e.target.value)}/></div><select aria-label="Filter ketersediaan" value={status} onChange={e=>T(e.target.value)}><option value="all">Semua status</option><option value="active">Tersedia</option><option value="inactive">Diarsipkan</option></select></div>
    <div className="catalog-result"><h3>{category||'Semua produk'}</h3><span>{filtered.length} produk</span></div>
    <div className="catalog-grid">{filtered.map(p=><article key={p.id} className="catalog-card">
     <div className="catalog-photo">{p.image_url?<img src={p.image_url} alt={p.name} loading="lazy"/>:<div className="photo-placeholder"><ImagePlus size={28}/><span>Belum ada foto</span></div>}<span className={'catalog-status '+(p.available?'is-active':'is-inactive')}>{p.available?'Tersedia':'Diarsipkan'}</span></div>
     <div className="catalog-card-body"><span className="catalog-category">{p.category}</span><h3>{p.name}</h3><p>{p.desc||'Belum ada deskripsi.'}</p><strong>{money(p.price)}</strong>
      <div className="catalog-card-actions"><button className="secondary-action" onClick={()=>E({product:p})}><Edit3 size={15}/> Edit</button><button className="secondary-action" disabled={busy} title={p.available?'Arsipkan produk':'Aktifkan kembali'} onClick={()=>run(db.from('products').update({available:!p.available}).eq('id',p.id))}>{p.available?<Archive size={15}/>:<RotateCcw size={15}/>} {p.available?'Arsipkan':'Aktifkan'}</button></div>
     </div>
    </article>)}</div>
    {!filtered.length&&<div className="catalog-empty"><Search size={28}/><h3>Produk tidak ditemukan</h3><p>Coba kata kunci atau filter lain.</p><button className="secondary-action" onClick={()=>{S('');C('');T('all')}}>Reset filter</button></div>}
   </section>
  </div>
  {editor&&<ProductEditor product={editor.product} categories={categories} busy={busy} run={run} onClose={()=>E(null)} initialCategory={category}/>}
 </section>
}
