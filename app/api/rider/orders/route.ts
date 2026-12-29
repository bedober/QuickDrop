import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export const runtime='nodejs';
function sb(token:string){return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false},global:{headers:{Authorization:'Bearer '+token}}});}
export async function GET(req:NextRequest){
 const token=req.headers.get('authorization')?.replace(/^Bearer\\s+/i,'');if(!token)return NextResponse.json({error:'Sign in required.'},{status:401});
 const db=sb(token);const {data:{user},error:authError}=await db.auth.getUser(token);if(authError||!user)return NextResponse.json({error:'Session expired.'},{status:401});
 const {data:profile}=await db.from('qd_profiles').select('role').eq('id',user.id).single();if(profile?.role!=='rider')return NextResponse.json({error:'Rider access is not enabled for this account.'},{status:403});
 const [open,active]=await Promise.all([
  db.from('qd_orders').select('id,tracking_code,pickup_address,dropoff_address,package_type,weight,distance_km,delivery_fee,created_at').eq('status','created').is('rider_id',null).order('created_at',{ascending:true}).limit(100),
  db.from('qd_orders').select('id,tracking_code,pickup_address,dropoff_address,status,delivery_fee,created_at').eq('rider_id',user.id).in('status',['accepted','picked_up','in_transit']).order('created_at',{ascending:false}).limit(30)
 ]);
 if(open.error||active.error)return NextResponse.json({error:'Could not load rider jobs.'},{status:500});
 return NextResponse.json({offers:open.data||[],activeOrders:active.data||[]});
}