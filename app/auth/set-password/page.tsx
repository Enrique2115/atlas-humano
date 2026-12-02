import { redirect } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/lib/supabase/server';
import SetPasswordForm from './set-password-form';

export default async function SetPasswordPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims?.sub) {
    redirect('/login');
  }

  const userEmail = typeof data.claims.email === 'string' ? data.claims.email : '';

  return (
    <main className="auth-shell">
      <div className="vignette" />
      <div className="auth-container">
        <header className="auth-header">
          <div className="eyebrow">
            <span className="status-dot" /> ANATOMÍA INTERACTIVA
          </div>
          <h1>
            Atlas Humano
            <Badge variant="outline" className="edition">
              3D
            </Badge>
          </h1>
          <p className="auth-subtitle">
            Activá tu cuenta invitada eligiendo una contraseña para ingresar al visor.
          </p>
        </header>

        <SetPasswordForm userEmail={userEmail} />
      </div>
    </main>
  );
}
