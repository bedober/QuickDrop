import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';

export const runtime = 'nodejs';

async function pesapalToken(base: string, key: string, secret: string) {
  const response = await fetch(base + '/api/Auth/RequestToken', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ consumer_key: key, consumer_secret: secret }),
    cache: 'no-store'
  });
  const body = await response.json();
  if (!response.ok || !body.token) throw new Error('Pesapal authentication failed.');
  return body.token as string;
}

export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Sign in before adding money.' }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = process.env.PESAPAL_CONSUMER_KEY;
  const secret = process.env.PESAPAL_CONSUMER_SECRET;
  const ipnId = process.env.PESAPAL_IPN_ID;
  if (!url || !anon || !service) return NextResponse.json({ error: 'Wallet server configuration is incomplete. Ask the administrator to configure the Supabase server key.' }, { status: 503 });
  if (!key || !secret || !ipnId) return NextResponse.json({ error: 'Pesapal is not configured yet. The administrator must add the Pesapal keys and registered IPN ID.' }, { status: 503 });

  const userDb = createClient(url, anon, { auth: { persistSession: false }, global: { headers: { Authorization: 'Bearer ' + token } } });
  const { data: { user }, error: authError } = await userDb.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: 'Your session expired. Please sign in again.' }, { status: 401 });

  let amount: number;
  try { const body = await req.json(); amount = Number(body.amount); } catch { return NextResponse.json({ error: 'Enter a valid amount.' }, { status: 400 }); }
  if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 5000000) {
    return NextResponse.json({ error: 'Top-ups must be between UGX 1,000 and UGX 5,000,000.' }, { status: 400 });
  }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const reference = 'QD-WALLET-' + randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase();
  const { data: tx, error: insertError } = await admin.from('qd_wallet_transactions').insert({
    user_id: user.id, type: 'deposit', status: 'pending', amount, currency: 'UGX',
    reference, description: 'QuickDrop wallet top-up'
  }).select('id').single();
  if (insertError || !tx) {
    console.error('Wallet transaction insert failed', insertError);
    return NextResponse.json({ error: 'Could not start your wallet top-up.' }, { status: 500 });
  }

  try {
    const base = process.env.PESAPAL_ENV === 'live' ? 'https://pay.pesapal.com/v3' : 'https://cybqa.pesapal.com/pesapalv3';
    const bearer = await pesapalToken(base, key, secret);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
    const profile = user.user_metadata || {};
    const fullName = String(profile.full_name || profile.name || 'QuickDrop Customer').trim().split(/\\s+/);
    const orderResponse = await fetch(base + '/api/Transactions/SubmitOrderRequest', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + bearer, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: reference,
        currency: 'UGX',
        amount,
        description: 'QuickDrop wallet top-up',
        callback_url: origin + '/wallet?payment=return',
        notification_id: ipnId,
        billing_address: {
          email_address: user.email || '',
          phone_number: String(profile.phone || profile.phone_number || ''),
          country_code: 'UG',
          first_name: fullName[0] || 'QuickDrop',
          last_name: fullName.slice(1).join(' ') || 'Customer'
        }
      }),
      cache: 'no-store'
    });
    const order = await orderResponse.json();
    if (!orderResponse.ok || order.status !== '200' || !order.redirect_url || !order.order_tracking_id) {
      throw new Error(order.error?.message || 'Pesapal could not create the payment request.');
    }
    const { error: updateError } = await admin.from('qd_wallet_transactions')
      .update({ pesapal_tracking_id: order.order_tracking_id })
      .eq('id', tx.id);
    if (updateError) throw new Error('Could not save payment reference.');
    return NextResponse.json({ ok: true, checkoutUrl: order.redirect_url, reference });
  } catch (error) {
    console.error('Pesapal wallet top-up error', error);
    await admin.from('qd_wallet_transactions').update({ status: 'failed' }).eq('id', tx.id);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not start Pesapal checkout.' }, { status: 502 });
  }
}
