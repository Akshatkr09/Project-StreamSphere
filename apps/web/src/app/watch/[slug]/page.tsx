'use client';
import Link from 'next/link';
import SiteNav from '../../../components/SiteNav';
import { useEffect,useRef,useState } from 'react';
import { useParams } from 'next/navigation';

type Media={id:string;title:string;description:string;genre:string;year:number;duration_minutes:number;attribution?:string;license_url?:string;source_url?:string};
type WatchProgress={slug:string;progress_seconds:number};

export default function WatchPage() {
  const params=useParams<{slug:string}>();
  const slug=params?.slug;
  const [item,setItem]=useState<Media|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [session,setSession]=useState('');
  const [playbackSource,setPlaybackSource]=useState('');
  const [resumeAt,setResumeAt]=useState(0);
  const [signedIn,setSignedIn]=useState(false);
  const [starting,setStarting]=useState(false);
  const lastSaved=useRef(0);
  const videoRef=useRef<HTMLVideoElement>(null);

  useEffect(()=>{
    if(!slug)return;
    const controller=new AbortController();
    const api=process.env.NEXT_PUBLIC_API_URL;
    if(!api){setError('The streaming service is not configured. Please try again later.');setLoading(false);return;}
    setLoading(true);setError('');
    fetch(api+'/catalog/'+encodeURIComponent(slug),{signal:controller.signal})
      .then(async r=>{if(!r.ok)throw new Error(r.status===404?'This film could not be found.':'The film details could not be loaded.');return r.json();})
      .then(data=>setItem(data))
      .catch(e=>{if(e.name!=='AbortError')setError(e.message||'Unable to load this film.');})
      .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    const token=localStorage.getItem('ss_token');
    setSignedIn(Boolean(token));
    if(token){
      fetch(api+'/me/continue-watching',{headers:{Authorization:'Bearer '+token},signal:controller.signal})
        .then(r=>r.ok?r.json():{items:[]})
        .then(d=>{const previous=(d.items||[]).find((x:WatchProgress)=>x.slug===slug);if(previous?.progress_seconds>10)setResumeAt(previous.progress_seconds);})
        .catch(()=>{});
    }
    return ()=>controller.abort();
  },[slug]);

  async function start(progressSeconds=resumeAt) {
    const token=localStorage.getItem('ss_token');
    if(!token){setSignedIn(false);return;}
    if(!item||starting)return;
    const api=process.env.NEXT_PUBLIC_API_URL;
    if(!api){setError('The streaming service is not configured.');return;}
    setStarting(true);setError('');
    try{
      const r=await fetch(api+'/playback/sessions',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify({mediaId:item.id,progressSeconds})
      });
      const d=await r.json();
      if(r.status===401){
        localStorage.removeItem('ss_token');localStorage.removeItem('ss_user');setSignedIn(false);
        setError('Your session has expired. Please sign in again to watch.');
        return;
      }
      if(!r.ok)throw new Error(d.error||'Could not start playback. Please try again.');
      if(!d.playbackSource)throw new Error('The video source is currently unavailable.');
      setResumeAt(progressSeconds);setSession(d.sessionId);setPlaybackSource(d.playbackSource);lastSaved.current=progressSeconds;
    }catch(e){setError(e instanceof Error?e.message:'Could not start playback.');}
    finally{setStarting(false);}
  }

  async function progress(seconds:number) {
    const token=localStorage.getItem('ss_token');
    if(!session||!token||seconds-lastSaved.current<5)return;
    lastSaved.current=seconds;
    try{await fetch(process.env.NEXT_PUBLIC_API_URL+'/playback/sessions/'+session,{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({progressSeconds:seconds})});}catch{/* Playback continues if progress saving is temporarily unavailable. */}
  }

  return <main className="page-shell"><div className="page-container">
    <SiteNav />
    <Link href="/browse" className="back-link">← Back to catalogue</Link>
    {loading&&<p className="muted" role="status">Loading film details…</p>}
    {error&&<div className="empty-state" role="alert"><p>{error}</p>{!signedIn&&<Link className="button-primary" href={'/login?next='+encodeURIComponent('/watch/'+slug)}>Sign in</Link>}<button className="button-secondary" onClick={()=>location.reload()}>Try again</button></div>}
    {item&&<>
      <p className="page-eyebrow">{item.genre} · {item.year} · {item.duration_minutes} min</p>
      <h1 className="page-title">{item.title}</h1>
      <p className="page-copy">{item.description}</p>
      <div className="watch-video">
        {session
          ? <video ref={videoRef} controls autoPlay playsInline src={playbackSource}
              onLoadedMetadata={e=>{if(resumeAt>0)e.currentTarget.currentTime=resumeAt;}}
              onTimeUpdate={e=>{const seconds=Math.floor(e.currentTarget.currentTime);if(seconds-lastSaved.current>=15)void progress(seconds);}}
              onPause={e=>{if(!e.currentTarget.ended)void progress(Math.floor(e.currentTarget.currentTime));}}
              onEnded={e=>void progress(Math.floor(e.currentTarget.currentTime))}/>
          : <div className="watch-cta">
              {signedIn
                ? <><p className="watch-login-copy">{resumeAt>10?'Pick up where you left off.':'You’re signed in. Your film is ready.'}</p><button type="button" disabled={starting} onClick={()=>void start()} className="button-primary">{starting?'Preparing your film…':resumeAt>10?'Continue watching':'Start watching'}</button></>
                : <><p className="watch-login-copy">Explore the film details, then sign in to start watching and save your progress.</p><Link href={'/login?next='+encodeURIComponent('/watch/'+slug)} className="button-primary">Sign in to watch</Link><Link href={'/register?next='+encodeURIComponent('/watch/'+slug)} className="button-secondary">Create a free account</Link></>}
            </div>}
      </div>
      <div className="watch-credit"><strong>Film credit:</strong> {item.attribution||'See the project credits for source information.'}{item.license_url&&<> · <a href={item.license_url} target="_blank" rel="noreferrer">View licence</a></>}{item.source_url&&<> · <a href={item.source_url} target="_blank" rel="noreferrer">Original film page</a></>}</div>
      <p className="muted">Playback progress is saved to your account while you watch. Demo accounts and viewing history may reset when the demo API restarts.</p>
    </>}
  </div></main>;
}
