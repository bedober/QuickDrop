import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export const runtime = 'nodejs';
const next: Record<string,string> = { accepted: 'picked_up', picked_up: 'in_transit', in_transit: 'delivered' };
const note: Record<string,string> = { picked_up: 'Parcel picked up by rider', in_transit: 'Parcel is on the way', delivered: 'Parcel delivered to receiver' };
export async function POST(req: NextRequest, { params }: { params: Promise<{id:string}> }) {
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return NextResponse.json({error:'Sign in required.'},{status:401});
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {auth:{persistSession:false},global:{headers:{Authorization:'Bearer '+token}}});
    const {data:{user},error:authError} = await db.auth.getUser(token);
    if (authError || !user) return NextResponse.json({error:'Session expired.'},{status:401});
    const {id} = await params;
    const body = await req.json();
    const status = String(body.status || '');
    if (!['picked_up','in_transit','delivered'].includes(status)) return NextResponse.json({error:'Invalid delivery status.'},{status:400});
    const {data:order,error:readError} = await db.from('qd_orders').select('id,status,rider_id').eq('id',id).eq('rider_id',user.id).single();
    if (readError || !order) return NextResponse.json({error:'Delivery not found or not assigned to you.'},{status:404});
    if (next[order.status] !== status) return NextResponse.json({error:'This delivery cannot move to that status.'},{status:409});
    const {data:updated,error:updateError} = await db.from('qd_orders').update({status,updated_at:new Date().toISOString()}).eq('id',id).eq('rider_id',user.id).eq('status',order.status).select('id,status').single();
    if (updateError || !updated) return NextResponse.json({error:'Delivery changed before your update. Refresh and try again.'},{status:409});
    const {error:eventError} = await db.from('qd_tracking_events').insert({order_id:id,actor_id:user.id,status,note:note[status]});
    if (eventError) return NextResponse.json({ok:true,status,warning:'Status saved; tracking history could not be updated.'});
    return NextResponse.json({ok:true,status});
  } catch { return NextResponse.json({error:'Could not update delivery status.'},{status:500}); }
}