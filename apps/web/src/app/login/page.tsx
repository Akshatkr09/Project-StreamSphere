'use client';
import Link from 'next/link';
import SiteNav from '../../components/SiteNav';
import { useState } from 'react';

export default function LoginPage() {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setError('');
    try {
      const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
      const data=await r.json();if(!r.ok)throw new Error(data.error||'Sign in failed');
      localStorage.setItem('ss_token',data.token);localStorage.setItem('ss_user',JSON.stringify(data.user));
      const next=new URLSearchParams(location.search).get('next');
      location.href=next&&next.startsWith('/')&&!next.startsWith('//')?next:'/account';
    } catch(err) { setError(err instanceof Error?err.message:'Unable to sign in'); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><SiteNav /><form onSubmit={submit} className="auth-card">
    <Link href="/" className="brand">stream<span>sphere</span></Link>
    <h1 className="auth-title">Welcome back.</h1><p className="muted">Sign in to continue watching your favourites.</p>
    <div className="demo-note"><strong>Try the demo account</strong><br/>demo@streamsphere.app<br/>Password: StreamSphereDemo2026!</div>
    <label className="form-field">Email<input className="form-input" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label className="form-field">Password<input className="form-input" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {error&&<p className="error-message">{error}</p>}
    <button disabled={busy} className="form-submit">{busy?'Signing in…':'Sign in'}</button>
    <p className="form-foot">New here? <Link href="/register">Create an account</Link></p>
  </form></main>;
}