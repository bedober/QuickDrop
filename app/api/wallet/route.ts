import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Sign in to view your wallet.' }, { status: 401 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: 'Bearer ' + token } }
  });
  const { data: { user }, error: authError } = await db.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

  const [wallet, transactions] = await Promise.all([
    db.from('qd_wallets').select('balance,currency').eq('user_id', user.id).maybeSingle(),
    db.from('qd_wallet_transactions').select('id,type,status,amount,currency,reference,payment_method,description,created_at,completed_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50)
  ]);
  if (wallet.error || transactions.error) return NextResponse.json({ error: 'Could not load wallet information.' }, { status: 500 });
  return NextResponse.json({ balance: wallet.data?.balance ?? 0, currency: 'UGX', transactions: transactions.data ?? [] });
}
