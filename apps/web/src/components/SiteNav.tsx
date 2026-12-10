'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';

type Viewer={name?:string;email?:string};
export default function SiteNav() {
  const [signedIn,setSignedIn]=useState(false);
  const [viewer,setViewer]=useState<Viewer|null>(null);
  useEffect(()=>{
    const sync=()=>{
      const token=localStorage.getItem('ss_token');
      const raw=localStorage.getItem('ss_user');
      setSignedIn(Boolean(token));
      try{setViewer(raw?JSON.parse(raw):null);}catch{setViewer(null);}
    };
    sync();
    window.addEventListener('storage',sync);
    window.addEventListener('focus',sync);
    window.addEventListener('ss-auth-changed',sync);
    return ()=>{window.removeEventListener('storage',sync);window.removeEventListener('focus',sync);window.removeEventListener('ss-auth-changed',sync);};
  },[]);
  function logout(){
    localStorage.removeItem('ss_token');localStorage.removeItem('ss_user');
    setSignedIn(false);setViewer(null);
    window.dispatchEvent(new Event('ss-auth-changed'));
    location.href='/';
  }
  return <header className="site-header">
    <Link href="/" className="brand">stream<span>sphere</span></Link>
    <nav className="main-nav" aria-label="Main navigation">
      <Link href="/browse">Explore</Link>
      <Link href="/credits">Film credits</Link>
      {signedIn
        ? <><Link href="/account" className="nav-account"><span className="nav-avatar">{(viewer?.name||viewer?.email||'U').charAt(0).toUpperCase()}</span><span>{viewer?.name||'My account'}</span></Link><button type="button" onClick={logout} className="nav-logout">Log out</button></>
        : <><Link href="/login" className="nav-cta">Sign in</Link><Link href="/register" className="nav-cta nav-register">Create account</Link></>}
    </nav>
  </header>;
}
