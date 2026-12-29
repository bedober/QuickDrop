'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';

export default function SignupPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [notice, setNotice] = useState('');

  async function signInWithGoogle() {
    setError('');
    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/account` }
    });
    if (error) { setError(error.message); setGoogleLoading(false); }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim();
    const phone = String(f.get('phone')).trim();
    const email = String(f.get('email')).trim().toLowerCase();
    const password = String(f.get('password'));
    if (password !== String(f.get('confirmPassword'))) { setError('Passwords do not match.'); setLoading(false); return; }
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name, phone } } });
    if (error) { setError(error.message); setLoading(false); return; }
    setLoading(false);
    if (data.session) { router.push('/account'); router.refresh(); }
    else setNotice('Account created. Check your email to confirm your address, then sign in.');
  }

  return <main className="mx-auto max-w-xl px-5 pb-16 pt-8"><div className="card p-6 sm:p-8">
    <h1 className="text-3xl font-black">Create your QuickDrop account</h1>
    <p className="mt-2 text-slate-500">Register with Google or your email address.</p>
    <button type="button" onClick={signInWithGoogle} disabled={googleLoading || loading} className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 px-4 py-3 font-bold hover:bg-slate-50 disabled:opacity-60">
      <span aria-hidden="true" className="text-lg font-black text-blue-600">G</span>
      {googleLoading ? 'Connecting to Google…' : 'Continue with Google'}
    </button>
    <div className="my-5 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-slate-200" />or register with email<span className="h-px flex-1 bg-slate-200" /></div>
    <form onSubmit={submit} className="space-y-4">
      {([['name','Full name','text'],['phone','Phone number','tel'],['email','Email address','email'],['password','Password','password'],['confirmPassword','Confirm password','password']] as const).map(([n,l,t]) => <label key={n} className="block"><span className="mb-2 block text-sm font-bold">{l}</span><input name={n} type={t} required minLength={n === 'password' || n === 'confirmPassword' ? 6 : undefined} className="field" placeholder={l} /></label>)}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
      {notice && <p className="rounded-xl bg-lime/30 px-4 py-3 text-sm text-leaf">{notice}</p>}
      <button disabled={loading || googleLoading} className="btn-primary w-full">{loading ? 'Creating account…' : 'Create account'}</button>
    </form>
    <p className="mt-6 text-center text-sm text-slate-500">Already registered? <Link href="/login" className="font-black text-leaf">Sign in</Link></p>
  </div></main>;
}
