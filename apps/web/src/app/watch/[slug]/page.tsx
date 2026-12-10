'use client';
import Link from 'next/link';
import { useEffect,useRef,useState } from 'react';
import { useParams } from 'next/navigation';

type Media={id:string;title:string;description:string;genre:string;year:number;duration_minutes:number;playback:{available:boolean;source:string}};
export default function WatchPage() {
  const params=useParams<{slug:string}>();const [item,setItem]=useState<Media|null>(null);const [error,setError]=useState('');const [session,setSession]=useState('');
  const lastSaved=useRef(0);
  useEffect(()=>{fetch(process.env.NEXT_PUBLIC_API_URL+'/catalog/'+params.slug).then(r=>{if(!r.ok)throw new Error('Title not found');return r.json();}).then(setItem).catch(e=>setError(e.message));},[params.slug]);
  async function start() {
    const token=localStorage.getItem('ss_token');if(!token){location.href='/login';return;}
    const r=await fetch(process.env.NEXT_PUBLIC_API_URL+'/playback/sessions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({mediaId:item?.id})});
    const d=await r.json();if(r.ok){setSession(d.sessionId);lastSaved.current=0;}else setError(d.error||'Could not start playback');
  }
  async function progress(seconds:number) {
    const token=localStorage.getItem('ss_token');
    if(session&&token){lastSaved.current=seconds;await fetch(process.env.NEXT_PUBLIC_API_URL+'/playback/sessions/'+session,{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({progressSeconds:seconds})});}
  }
  return <main className="page-shell"><div className="page-container"><Link href="/browse" className="back-link">← Back to catalogue</Link>
    {error&&<p className="error-message">{error}</p>}
    {item&&<><p className="page-eyebrow">{item.genre} · {item.year}</p><h1 className="page-title">{item.title}</h1><p className="page-copy">{item.description}</p>
      <div className="watch-video">{session?<video controls autoPlay src={item.playback.source} onTimeUpdate={e=>{const seconds=Math.floor(e.currentTarget.currentTime);if(seconds-lastSaved.current>=15)void progress(seconds);}}/>:<div className="watch-cta"><button onClick={start} className="button-primary">▶ Start watching</button></div>}</div>
      <p className="muted">Demo media uses public sample video assets. Playback history is saved to your account.</p>
    </>}
  </div></main>;
}