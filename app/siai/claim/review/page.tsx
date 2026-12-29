import {notFound,redirect} from 'next/navigation';
import {createClient,getServerUser,isSupabasePublicConfigured} from '@/lib/supabase/server';
import {DirectoryFrame} from '@/components/siai/DirectoryReference';
import {isSiaiReviewer} from '@/lib/siai/account-review';
import {ClaimReceipts} from '../ClaimReceipts';

export const dynamic='force-dynamic';
export const metadata={title:'SIAI 厂商认领审核',robots:{index:false,follow:false}};
export default async function Page(){
 if(!isSupabasePublicConfigured())notFound();
 const user=await getServerUser(createClient());
 if(!user)redirect('/account?next=%2Fsiai%2Fclaim%2Freview');
 if(!user.email_confirmed_at||!isSiaiReviewer(user.email))notFound();
 return <DirectoryFrame title="厂商认领审核"><ClaimReceipts review/></DirectoryFrame>;
}
