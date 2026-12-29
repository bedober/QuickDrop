'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';
import { ShieldCheck } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const f = new FormData(e.currentTarget);
    const email = String(f.get('identifier')).trim().toLowerCase();
    const password = String(f.get('password'));
    const result = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (result.error) { setError(result.error.message); return; }
    router.push(new URLSearchParams(location.search).get('next') || '/account');
    router.refresh();
  }

  async function signInWithGoogle() {
    setError('');
    setGoogleLoading(true);
    const next = new URLSearchParams(location.search).get('next') || '/account';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${next.startsWith('/') ? next : '/account'}` }
    });
    if (error) { setError(error.message); setGoogleLoading(false); }
  }

  return <main className="mx-auto max-w-xl px-5 pb-16 pt-8"><div className="card p-6 sm:p-8">
    <div className="grid h-14 w-14 place-items-center rounded-2xl bg-lime text-leaf"><ShieldCheck /></div>
    <h1 className="mt-6 text-3xl font-black">Welcome to QuickDrop UG</h1>
    <p className="mt-2 text-slate-500">Sign in to manage your parcel deliveries.</p>
    <button type="button" onClick={signInWithGoogle} disabled={googleLoading || loading} className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 px-4 py-3 font-bold hover:bg-slate-50 disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.47-4.73 7.16l7.28 5.65c4.25-3.92 7.49-9.71 7.49-17.28Z"/><path fill="#FBBC05" d="M10.54 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.28-3.12.79-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.86.92 7.51 2.56 10.78l7.98-6.19Z"/><path fill="#34A853" d="M24 48c6.47 0 11.9-2.13 15.86-5.82l-7.28-5.65c-2.02 1.36-4.6 2.17-8.58 2.17-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 43.62 14.62 48 24 48Z"/></svg>
      {googleLoading ? 'Connecting to Google…' : 'Continue with Google'}
    </button>
    <div className="my-5 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-slate-400"><span className="h-px flex-1 bg-slate-200" />or use email<span className="h-px flex-1 bg-slate-200" /></div>
    <form onSubmit={submit} className="space-y-4">
      <label className="block"><span className="mb-2 block text-sm font-bold">Email address</span><input name="identifier" type="email" required className="field" placeholder="you@example.com" /></label>
      <label className="block"><span className="mb-2 block text-sm font-bold">Password</span><input name="password" type="password" required minLength={6} className="field" placeholder="Password" /></label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
      <button disabled={loading || googleLoading} className="btn-primary w-full">{loading ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p className="mt-6 text-center text-sm text-slate-500">New to QuickDrop? <Link href="/signup" className="font-black text-leaf">Create an account</Link></p>
  </div></main>;
}
