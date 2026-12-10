'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';

type Film={id:string;slug:string;title:string;genre:string;year:number;poster_url:string|null;featured:boolean};
export default function HomePage() {
  const [featured,setFeatured]=useState<Film[]>([]);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(process.env.NEXT_PUBLIC_API_URL+'/catalog?featured=true',{signal:controller.signal})
      .then(r=>r.ok?r.json():{items:[]}).then(d=>setFeatured((d.items||[]).slice(0,3))).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  return <main className="home-page">
    <header className="site-header">
      <Link href="/" className="brand">stream<span>sphere</span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link href="/browse">Explore</Link><Link href="/account">My account</Link><Link href="/login" className="nav-cta">Sign in</Link>
      </nav>
    </header>
    <section className="home-hero">
      <p className="home-eyebrow">A world of stories · A curated open-film collection</p>
      <h1 className="home-title">Find your next <span>favourite.</span></h1>
      <p className="home-copy">Discover independent animated and cinematic short films. Start watching, create your own account, and pick up where you left off.</p>
      <div className="home-actions">
        <Link className="button-primary" href="/browse">Explore the catalogue</Link>
        <Link className="button-secondary" href="/register">Create account</Link>
      </div>
    </section>
    {featured.length>0&&<section className="home-featured">
      <div className="featured-heading"><div><p className="home-eyebrow">Hand-picked for you</p><h2>Featured films</h2></div><Link href="/browse">View all →</Link></div>
      <div className="featured-grid">{featured.map(f=><Link href={'/watch/'+f.slug} key={f.id} className="featured-card">
        {f.poster_url&&<img src={f.poster_url} alt="" loading="lazy"/>}
        <span>{f.genre} · {f.year}</span><strong>{f.title}</strong>
      </Link>)}</div>
    </section>}
    <footer className="home-footer"><span>StreamSphere · Independent stories, openly shared.</span><div className="footer-links"><Link href="/credits">Film credits</Link><Link href="/browse">Browse the collection</Link></div></footer>
  </main>;
}
