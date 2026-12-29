import {notFound,redirect} from 'next/navigation';
import {createClient,getServerUser,isSupabasePublicConfigured} from '@/lib/supabase/server';
import {DirectoryFrame} from '@/components/siai/DirectoryReference';
import {DemandReview} from './DemandReview';

export const dynamic='force-dynamic';
export const metadata={title:'SIAI 需求审核',robots:{index:false,follow:false}};
export default async function Page(){
 if(!isSupabasePublicConfigured())notFound();
 const user=await getServerUser(createClient());
 if(!user)redirect('/account?next=%2Fsiai%2Fdemand%2Freview');
 const email=user.email?.toLowerCase();
 if(!email||!user.email_confirmed_at||!process.env.TOOL_ADMIN_EMAILS?.split(',').some(value=>value.trim().toLowerCase()===email))notFound();
 return <DirectoryFrame title="需求和厂商方案审核"><DemandReview/></DirectoryFrame>;
}
