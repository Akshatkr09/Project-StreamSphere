'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';

type User={name:string;email:string;plan:string};
type Watch={session_id:string;title:string;slug:string;progress_seconds:number;duration_minutes:number};
const plans=[['Free','₹0','Selected free catalogue and a personal list.'],['Basic','₹149','More of the catalogue and two devices.'],['Premium','₹299','The full demo catalogue and two devices.']];

export default function AccountPage() {
  const [user,setUser]=useState<User|null>(null);const [items,setItems]=useState<Watch[]>([]);
  useEffect(()=>{
    const token=localStorage.getItem('ss_token');if(!token)return;
    fetch(process.env.NEXT_PUBLIC_API_URL+'/me',{headers:{Authorization:'Bearer '+token}}).then(r=>r.ok?r.json():null).then(setUser);
    fetch(process.env.NEXT_PUBLIC_API_URL+'/me/continue-watching',{headers:{Authorization:'Bearer '+token}}).then(r=>r.ok?r.json():{items:[]}).then(d=>setItems(d.items||[]));
  },[]);
  function logout(){localStorage.removeItem('ss_token');localStorage.removeItem('ss_user');location.href='/';}
  return <main className="page-shell"><div className="page-container">
    <div className="account-top"><Link href="/" className="back-link">← Home</Link><button onClick={logout} className="text-button">Sign out</button></div>
    <p className="page-eyebrow">Your account</p><h1 className="page-title">{user?'Welcome, '+user.name:'Your StreamSphere account'}</h1>
    {user?<p className="muted">{user.email} · {user.plan} plan</p>:<p className="muted">Sign in to see your account and continue watching.</p>}
    <section className="content-section"><h2 className="section-title">Continue watching</h2>
      {items.length?<div className="media-grid">{items.map(i=><Link key={i.session_id} href={'/watch/'+i.slug} className="media-card media-body"><h3 className="media-title">{i.title}</h3><p className="muted">{Math.floor(i.progress_seconds/60)} min watched of {i.duration_minutes} min</p></Link>)}</div>:<p className="empty-state">Your viewing history will appear here after you start a title.</p>}
    </section>
    <section className="content-section"><p className="page-eyebrow">Plans</p><h2 className="page-title">Choose your experience.</h2><p className="muted">Assessment sandbox plans. No payment is collected.</p>
      <div className="plan-grid">{plans.map(([name,price,desc])=><article key={name} className="plan-card"><h3>{name}</h3><p className="plan-price">{price}</p><p className="muted">{desc}</p><p className="media-meta">Demo entitlement only</p></article>)}</div>
    </section>
  </div></main>;
}