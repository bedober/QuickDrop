'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowDownToLine, ArrowLeft, ArrowUpRight, RefreshCw, Wallet as WalletIcon } from 'lucide-react';
import { supabase } from '../lib/supabase';

type Tx = { id: string; type: string; status: string; amount: number; currency: string; reference: string; payment_method: string | null; description: string | null; created_at: string };
const money = (n: number) => 'UGX ' + Number(n || 0).toLocaleString('en-UG');

export default function WalletPage() {
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<Tx[]>([]);
  const [amount, setAmount] = useState('10000');
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setError('Sign in to use your QuickDrop wallet.'); setLoading(false); return; }
    const response = await fetch('/api/wallet', { headers: { Authorization: 'Bearer ' + data.session.access_token }, cache: 'no-store' });
    const body = await response.json();
    if (!response.ok) setError(body.error || 'Could not load wallet.');
    else { setBalance(Number(body.balance || 0)); setTransactions(body.transactions || []); setError(''); }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    if (new URLSearchParams(window.location.search).get('payment') === 'return') {
      setNotice('Payment return received. Your balance updates after Pesapal confirms the payment.');
    }
  }, [load]);

  async function topUp() {
    setError(''); setNotice('');
    const value = Number(amount);
    if (!Number.isSafeInteger(value) || value < 1000 || value > 5000000) { setError('Enter an amount between UGX 1,000 and UGX 5,000,000.'); return; }
    setPaying(true);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error('Sign in to add money.');
      const response = await fetch('/api/wallet/deposit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token },
        body: JSON.stringify({ amount: value })
      });
      const body = await response.json();
      if (!response.ok || !body.checkoutUrl) throw new Error(body.error || 'Could not start checkout.');
      window.location.assign(body.checkoutUrl);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not start wallet top-up.'); setPaying(false); }
  }

  return <main className="mx-auto max-w-4xl px-5 pb-16">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500"><ArrowLeft size={16}/> Home</Link>
    <div className="mt-6 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl bg-lime text-leaf"><WalletIcon/></div><div><h1 className="text-3xl font-black">My wallet</h1><p className="text-sm text-slate-500">Your QuickDrop balance and payment history</p></div></div>
    <section className="mt-7 grid gap-5 md:grid-cols-[1fr_.9fr]">
      <div className="rounded-3xl bg-[#0d5c48] p-7 text-white shadow-lg">
        <p className="text-sm font-semibold text-white/70">AVAILABLE BALANCE</p>
        <p className="mt-3 text-4xl font-black tracking-tight">{loading ? 'Loading…' : money(balance)}</p>
        <p className="mt-5 text-xs text-white/70">Currency: UGX · Balance is credited only after Pesapal confirms payment.</p>
        <button onClick={() => void load()} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-sm font-bold"><RefreshCw size={15}/> Refresh balance</button>
      </div>
      <div className="card p-6">
        <h2 className="text-xl font-black">Add money</h2>
        <p className="mt-1 text-sm text-slate-500">Pay securely through Pesapal checkout.</p>
        <label className="mt-5 block text-sm font-bold">Amount (UGX)<input className="field mt-2" type="number" min="1000" max="5000000" step="1000" value={amount} onChange={e => setAmount(e.target.value)}/></label>
        <button onClick={() => void topUp()} disabled={paying || loading} className="btn-primary mt-4 w-full">{paying ? 'Connecting to Pesapal…' : 'Continue to Pesapal'}</button>
        <p className="mt-3 text-xs leading-5 text-slate-500">Available payment methods are shown by Pesapal at checkout and depend on your merchant account.</p>
      </div>
    </section>
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice && <p className="mt-5 rounded-xl bg-lime/40 p-3 text-sm text-leaf">{notice}</p>}
    <section className="mt-8">
      <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-black">Recent transactions</h2><span className="text-xs text-slate-500">Latest 50</span></div>
      <div className="card divide-y divide-black/5">
        {loading ? <p className="p-5 text-sm text-slate-500">Loading transactions…</p> : transactions.length === 0 ? <div className="p-8 text-center"><WalletIcon className="mx-auto text-slate-300" size={30}/><p className="mt-3 font-bold">No transactions yet</p><p className="mt-1 text-sm text-slate-500">Your wallet activity will appear here.</p></div> : transactions.map(tx => <div key={tx.id} className="flex items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lime/50 text-leaf">{tx.type === 'deposit' ? <ArrowDownToLine size={18}/> : <ArrowUpRight size={18}/>}</div><div className="min-w-0"><p className="truncate font-bold">{tx.description || tx.type.replace('_',' ')}</p><p className="text-xs text-slate-500">{new Date(tx.created_at).toLocaleString()} · {tx.status}</p></div></div>
          <p className={'shrink-0 text-sm font-black ' + (tx.type === 'deposit' ? 'text-leaf' : '')}>{tx.type === 'deposit' ? '+' : '−'}{money(Number(tx.amount))}</p>
        </div>)}
      </div>
    </section>
  </main>;
}
