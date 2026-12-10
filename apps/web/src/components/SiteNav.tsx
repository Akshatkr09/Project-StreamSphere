'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function SiteNav() {
  const [signedIn,setSignedIn]=useState(false);
  const [name,setName]=useState('');
  useEffect(()=>{
    const sync=()=>{
      const token=localStorage.getItem('ss_token');
      const user=localStorage.getItem('ss_user');
      setSignedIn(Boolean(token));
      try{setName(user?JSON.parse(user).name||'My account':'My account');}catch{setName('My account');}
    };
    sync();
    window.addEventListener('storage',sync);
    return ()=>window.removeEventListener('storage',sync);
  },[]);
  function logout(){
    localStorage.removeItem('ss_token');
    localStorage.removeItem('ss_user');
    setSignedIn(false);setName('');
    location.href='/';
  }
  return <header className="site-header">
    <Link href="/" className="brand">stream<span>sphere</span></Link>
    <nav className="main-nav" aria-label="Main navigation">
      <Link href="/browse">Explore</Link>
      <Link href="/credits">Film credits</Link>
      {signedIn?<><Link href="/account">{name||'My account'}</Link><button type="button" onClick={logout} className="nav-logout">Log out</button></>:<><Link href="/login" className="nav-cta">Sign in</Link><Link href="/register" className="nav-cta nav-register">Create account</Link></>}
    </nav>
  </header>;
}
