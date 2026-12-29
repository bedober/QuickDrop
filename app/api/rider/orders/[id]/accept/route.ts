import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
export const runtime='nodejs';
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const token=req.headers.get('authorization')?.replace(/^Bearer\\s+/i,'');
 if(!token)return NextResponse.json({error:'Sign in required.'},{status:401});
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false},global:{headers:{Authorization:'Bearer '+token}}});
 const {data:{user},error:authError}=await db.auth.getUser(token);
 if(authError||!user)return NextResponse.json({error:'Session expired.'},{status:401});
 const {id}=await params;
 const {data,error}=await db.rpc('qd_accept_order',{p_order_id:id});
 if(error)return NextResponse.json({error:error.message.includes('no longer available')?'Another rider has already accepted this offer.':error.message.includes('Only approved riders')?'Rider access is not enabled for this account.':'Could not accept this offer.'},{status:error.code==='42501'?403:409});
 return NextResponse.json({ok:true,order:data?.[0]});
}