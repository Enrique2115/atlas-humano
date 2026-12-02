import { redirect } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { isSafeRedirectPath } from '@/lib/supabase/proxy';
import { createClient } from '@/lib/supabase/server';
import LoginForm from './login-form';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  if (data?.claims?.sub) {
    redirect('/');
  }

  const params = await searchParams;
  const nextPath = isSafeRedirectPath(params.next ?? null);
  const initialError =
    params.error === 'confirm'
      ? 'El enlace de invitación o acceso no es válido o venció. Solicitá una nueva invitación o iniciá sesión.'
      : undefined;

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
            Iniciá sesión para explorar las 2.234 piezas anatómicas del visor 3D.
          </p>
        </header>

        <LoginForm nextPath={nextPath} initialError={initialError} />
      </div>
    </main>
  );
}
