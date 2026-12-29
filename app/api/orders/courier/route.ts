import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { neon } from '@neondatabase/serverless';
import { authOptions } from '../../../lib/auth';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as (typeof session.user & { id?: string }) | undefined)?.id;
  if (!userId) return NextResponse.json({ error: 'Please sign in before booking a parcel.' }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: 'Parcel booking is temporarily unavailable: database is not configured.' }, { status: 503 });

  try {
    const body = await request.json();
    const required = ['pickupAddress', 'dropoffAddress', 'senderName', 'senderPhone', 'receiverName', 'receiverPhone'];
    if (required.some((key) => typeof body[key] !== 'string' || !body[key].trim())) {
      return NextResponse.json({ error: 'Complete all sender, receiver, pickup and drop-off details.' }, { status: 400 });
    }
    const distance = Number(body.distance);
    if (!Number.isFinite(distance) || distance < 1 || distance > 25) return NextResponse.json({ error: 'Distance must be between 1 and 25 km.' }, { status: 400 });

    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS quickdrop_orders (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES quickdrop_users(id) ON DELETE CASCADE,
      pickup_address TEXT NOT NULL, dropoff_address TEXT NOT NULL, sender_name TEXT NOT NULL,
      sender_phone TEXT NOT NULL, receiver_name TEXT NOT NULL, receiver_phone TEXT NOT NULL,
      package_type TEXT NOT NULL DEFAULT 'Document', weight TEXT, distance_km NUMERIC NOT NULL,
      delivery_fee INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'created',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
    const id = 'QD-' + crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
    const deliveryFee = 3000 + Math.ceil(distance) * 1000;
    await sql`INSERT INTO quickdrop_orders
      (id,user_id,pickup_address,dropoff_address,sender_name,sender_phone,receiver_name,receiver_phone,package_type,weight,distance_km,delivery_fee,status)
      VALUES (${id},${userId},${body.pickupAddress.trim()},${body.dropoffAddress.trim()},${body.senderName.trim()},${body.senderPhone.trim()},${body.receiverName.trim()},${body.receiverPhone.trim()},${String(body.packageType || 'Document')},${String(body.weight || '')},${distance},${deliveryFee},'created')`;
    return NextResponse.json({ ok: true, id, type: 'courier', status: 'created', deliveryFee, currency: 'UGX' }, { status: 201 });
  } catch (error) {
    console.error('QuickDrop parcel booking failed', error);
    return NextResponse.json({ error: 'Could not save your parcel booking. Please try again.' }, { status: 500 });
  }
}
