'use client';
import Link from 'next/link';
import SiteNav from '../../components/SiteNav';
import { useEffect,useState } from 'react';

type User={name:string;email:string;plan:string};
type Watch={session_id:string;title:string;slug:string;progress_seconds:number;duration_minutes:number;poster_url?:string};
const plans=[['Free','₹0','Selected free catalogue and a personal list.'],['Basic','₹149','More of the catalogue and two devices.'],['Premium','₹299','The full demo catalogue and two devices.']];

export default function AccountPage() {
  const [user,setUser]=useState<User|null>(null);const [items,setItems]=useState<Watch[]>([]);const [loading,setLoading]=useState(true);
  useEffect(()=>{
    const token=localStorage.getItem('ss_token');
    if(!token){setLoading(false);return;}
    Promise.all([
      fetch(process.env.NEXT_PUBLIC_API_URL+'/me',{headers:{Authorization:'Bearer '+token}}),
      fetch(process.env.NEXT_PUBLIC_API_URL+'/me/continue-watching',{headers:{Authorization:'Bearer '+token}})
    ]).then(async([profile,history])=>{
      if(profile.status===401){localStorage.removeItem('ss_token');localStorage.removeItem('ss_user');return;}
      if(profile.ok)setUser(await profile.json());
      if(history.ok){const data=await history.json();setItems(data.items||[]);}
    }).catch(()=>{}).finally(()=>setLoading(false));
  },[]);
  function logout(){localStorage.removeItem('ss_token');localStorage.removeItem('ss_user');location.href='/';}
  return <main className="page-shell"><div className="page-container">
    <SiteNav />
    <div className="account-top"><div><p className="page-eyebrow">Your account</p><h1 className="page-title">{user?'Welcome back, '+user.name:'Your StreamSphere account'}</h1>{user&&<p className="muted">{user.email} · {user.plan} plan</p>}</div>{user&&<button type="button" onClick={logout} className="button-secondary">Log out</button>}</div>
    {!user&&<><p className="muted">Sign in to see your profile and continue watching across sessions.</p><div className="account-actions"><Link href="/login" className="button-primary">Sign in</Link><Link href="/register" className="button-secondary">Create account</Link></div></>}
    <section className="content-section"><h2 className="section-title">Continue watching</h2>
      {loading?<p className="empty-state">Loading your viewing history…</p>:items.length?<div className="media-grid">{items.map(i=><Link key={i.session_id} href={'/watch/'+i.slug} className="media-card">
        {i.poster_url&&<img src={i.poster_url} alt="" className="media-poster" loading="lazy"/>}
        <div className="media-body"><h3 className="media-title">{i.title}</h3><p className="muted">{Math.floor(i.progress_seconds/60)} min watched of {i.duration_minutes} min</p><div className="progress-track"><span style={{width:`${Math.min(100,Math.round(i.progress_seconds/(i.duration_minutes*60)*100))}%`}}/></div><span className="media-link">Continue watching</span></div>
      </Link>)}</div>:<p className="empty-state">{user?'Your viewing history will appear here after you start a film.':'Sign in to see your watch history.'}</p>}
    </section>
    <section className="content-section"><p className="page-eyebrow">Plans</p><h2 className="page-title">Choose your experience.</h2><p className="muted">These are illustrative product tiers for the demo. No payment is collected or subscription activated.</p>
      <div className="plan-grid">{plans.map(([name,price,desc])=><article key={name} className="plan-card"><h3>{name}</h3><p className="plan-price">{price}</p><p className="muted">{desc}</p><p className="media-meta">Demo entitlement only</p></article>)}</div>
    </section>
  </div></main>;
}
