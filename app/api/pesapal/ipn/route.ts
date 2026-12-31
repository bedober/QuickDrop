import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const trackingId = req.nextUrl.searchParams.get('OrderTrackingId') || '';
  const reference = req.nextUrl.searchParams.get('OrderMerchantReference') || '';
  const notificationType = req.nextUrl.searchParams.get('OrderNotificationType') || 'IPNCHANGE';
  if (!trackingId || !reference) return NextResponse.json({ error: 'Missing payment reference.' }, { status: 400 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = process.env.PESAPAL_CONSUMER_KEY;
  const secret = process.env.PESAPAL_CONSUMER_SECRET;
  if (!url || !service || !key || !secret) return NextResponse.json({ error: 'Payment verification is not configured.' }, { status: 500 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: tx, error: lookupError } = await admin.from('qd_wallet_transactions')
    .select('id,status,type,pesapal_tracking_id')
    .eq('reference', reference).maybeSingle();
  if (lookupError || !tx || tx.type !== 'deposit' || tx.pesapal_tracking_id !== trackingId) {
    return NextResponse.json({ error: 'Wallet payment reference not found.' }, { status: 404 });
  }

  try {
    const base = process.env.PESAPAL_ENV === 'live' ? 'https://pay.pesapal.com/v3' : 'https://cybqa.pesapal.com/pesapalv3';
    const auth = await fetch(base + '/api/Auth/RequestToken', {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ consumer_key: key, consumer_secret: secret }), cache: 'no-store'
    });
    const authBody = await auth.json();
    if (!auth.ok || !authBody.token) throw new Error('Pesapal authentication failed.');
    const statusResponse = await fetch(base + '/api/Transactions/GetTransactionStatus?orderTrackingId=' + encodeURIComponent(trackingId), {
      headers: { Authorization: 'Bearer ' + authBody.token, Accept: 'application/json' }, cache: 'no-store'
    });
    const status = await statusResponse.json();
    if (!statusResponse.ok || status.status !== '200') throw new Error('Could not verify Pesapal transaction.');
    if (Number(status.status_code) === 1 && status.payment_status_description === 'Completed') {
      const { error } = await admin.rpc('qd_credit_wallet_deposit', {
        p_transaction_id: tx.id, p_tracking_id: trackingId, p_payment_method: status.payment_method || null
      });
      if (error) throw error;
    } else if ([2, 3].includes(Number(status.status_code)) && tx.status === 'pending') {
      await admin.from('qd_wallet_transactions').update({ status: Number(status.status_code) === 3 ? 'reversed' : 'failed' }).eq('id', tx.id);
    }
    return NextResponse.json({
      orderNotificationType: notificationType,
      orderTrackingId: trackingId,
      orderMerchantReference: reference,
      status: 200
    });
  } catch (error) {
    console.error('Pesapal IPN verification failed', error);
    return NextResponse.json({ error: 'Payment verification failed. Pesapal may retry the notification.' }, { status: 500 });
  }
}
