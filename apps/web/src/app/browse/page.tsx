'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

type Media = {
  id:string; slug:string; title:string; description:string; genre:string; year:number;
  duration_minutes:number; poster_url:string|null; featured:boolean;
  attribution?:string; license_url?:string; source_url?:string;
};
const genres=['All','Animation','Fantasy','Sci-Fi'];

export default function BrowsePage() {
  const [items,setItems]=useState<Media[]>([]);
  const [search,setSearch]=useState('');
  const [genre,setGenre]=useState('All');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    const params=new URLSearchParams();
    if(search.trim())params.set('search',search.trim());
    if(genre!=='All')params.set('genre',genre);
    setLoading(true);setError('');
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/catalog?${params.toString()}`,{signal:controller.signal})
      .then(r=>{if(!r.ok)throw new Error('Catalogue is temporarily unavailable');return r.json();})
      .then(d=>setItems(d.items||[]))
      .catch(e=>{if(e.name!=='AbortError')setError(e.message);})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[search,genre]);
  const featured=useMemo(()=>items.filter(x=>x.featured),[items]);
  return <main className="page-shell"><div className="page-container">
    <div className="account-top"><Link href="/" className="back-link">← Home</Link><Link href="/account" className="text-button">My account</Link></div>
    <p className="page-eyebrow">The catalogue · Open movie collection</p>
    <h1 className="page-title">Find something worth watching.</h1>
    <p className="page-copy">A small curated collection of films you can enjoy and explore. Every film includes its creator and licence information.</p>
    <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search films…" className="search-input" aria-label="Search catalogue"/>
    <div className="genre-filters" aria-label="Filter by genre">{genres.map(g=><button key={g} onClick={()=>setGenre(g)} className={genre===g?'genre-chip active':'genre-chip'} aria-pressed={genre===g}>{g}</button>)}</div>
    {error&&<div className="empty-state"><p>{error}</p><button className="button-secondary" onClick={()=>setSearch(s=>s)}>Try again</button></div>}
    {loading&&<p className="muted" role="status">Loading the collection…</p>}
    {!loading&&!error&&!items.length&&<div className="empty-state">No films match your search. Try another title or genre.</div>}
    {!loading&&!error&&items.length>0&&<p className="catalog-count">{items.length} {items.length===1?'film':'films'} in this collection{featured.length?' · '+featured.length+' featured':''}</p>}
    <div className="media-grid">{items.map(m=><article key={m.id} className="media-card">
      {m.poster_url?<img src={m.poster_url} alt={`Artwork for ${m.title}`} className="media-poster" loading="lazy"/>:<div className="media-poster"/>}
      <div className="media-body"><span className="media-meta">{m.genre} · {m.year}</span>
        <h2 className="media-title">{m.title}</h2><p className="media-description">{m.description}</p>
        <p className="muted">{m.duration_minutes} min</p><Link href={`/watch/${m.slug}`} className="media-link">Watch film</Link>
        {m.attribution&&<p className="media-credit">{m.attribution}{m.license_url&&<> · <a href={m.license_url} target="_blank" rel="noreferrer">Licence</a></>}</p>}
      </div></article>)}</div>
    <p className="catalog-footnote">Films are streamed from public sample media URLs. <Link href="/credits">View full film credits and licences →</Link></p>
  </div></main>;
}
