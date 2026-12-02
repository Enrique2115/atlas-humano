import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Studio from './studio';

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    redirect('/login');
  }

  const userEmail = typeof data.claims.email === 'string' ? data.claims.email : '';

  return <Studio userEmail={userEmail} />;
}
