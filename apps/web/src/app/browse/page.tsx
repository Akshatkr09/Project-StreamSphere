'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

type Media = { id:string; slug:string; title:string; description:string; genre:string; year:number; duration_minutes:number; poster_url:string|null; featured:boolean };

export default function BrowsePage() {
  const [items,setItems]=useState<Media[]>([]);
  const [search,setSearch]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    const q=search?'&search='+encodeURIComponent(search):'';
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/catalog?${q}`)
      .then(r=>{if(!r.ok)throw new Error('Catalogue is temporarily unavailable');return r.json();})
      .then(d=>setItems(d.items||[])).catch(e=>setError(e.message));
  },[search]);
  return <main className="page-shell"><div className="page-container">
    <Link href="/" className="back-link">← Home</Link>
    <p className="page-eyebrow">The catalogue</p>
    <h1 className="page-title">Find something worth watching.</h1>
    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search titles or descriptions…" className="search-input" aria-label="Search catalogue"/>
    {error&&<p className="error-message">{error}. Please try again shortly.</p>}
    {!error&&!items.length&&<div className="empty-state">No titles match that search. Try another title or genre.</div>}
    <div className="media-grid">{items.map(m=><article key={m.id} className="media-card">
      {m.poster_url?<img src={m.poster_url} alt={m.title} className="media-poster"/>:<div className="media-poster"/>}
      <div className="media-body"><span className="media-meta">{m.genre} · {m.year}</span>
        <h2 className="media-title">{m.title}</h2><p className="media-description">{m.description}</p>
        <p className="muted">{m.duration_minutes} min</p><Link href={`/watch/${m.slug}`} className="media-link">View title</Link>
      </div></article>)}</div>
  </div></main>;
}
