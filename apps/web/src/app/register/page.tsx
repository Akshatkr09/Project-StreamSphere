'use client';
import Link from 'next/link';
import SiteNav from '../../components/SiteNav';
import { useState } from 'react';

export default function RegisterPage() {
  const [name,setName]=useState('');const [email,setEmail]=useState('');const [password,setPassword]=useState('');
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  async function submit(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setError('');
    try {
      const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/register`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password})});
      const data=await r.json();if(!r.ok)throw new Error(data.error||'Registration failed');
      localStorage.setItem('ss_token',data.token);localStorage.setItem('ss_user',JSON.stringify(data.user));
      const next=new URLSearchParams(location.search).get('next');
      location.href=next&&next.startsWith('/')&&!next.startsWith('//')?next:'/account';
    } catch(err) { setError(err instanceof Error?err.message:'Unable to create account'); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><SiteNav /><form onSubmit={submit} className="auth-card">
    <Link href="/" className="brand">stream<span>sphere</span></Link>
    <h1 className="auth-title">Create your account.</h1><p className="muted">A few details and you’re ready to explore.</p>
    <label className="form-field">Name<input className="form-input" autoComplete="name" required value={name} onChange={e=>setName(e.target.value)}/></label>
    <label className="form-field">Email<input className="form-input" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <label className="form-field">Password<input className="form-input" type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
    {error&&<p className="error-message">{error}</p>}
    <button disabled={busy} className="form-submit">{busy?'Creating account…':'Create account'}</button>
    <p className="form-foot">Already registered? <Link href="/login">Sign in</Link></p>
  </form></main>;
}