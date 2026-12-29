import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export const runtime = 'nodejs';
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
    const {data,error} = await db.rpc('qd_update_order_status',{p_order_id:id,p_status:status});
    if (error) {
      const code = error.code === 'P0002' ? 404 : error.code === '42501' ? 409 : 500;
      return NextResponse.json({error:code===404?'Delivery not found or not assigned to you.':code===409?'This delivery cannot move to that status.':'Could not update delivery status.'},{status:code});
    }
    return NextResponse.json({ok:true,order:data?.[0]});
  } catch { return NextResponse.json({error:'Could not update delivery status.'},{status:500}); }
}