'use client';

import { useActionState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { login, type AuthFormState } from './actions';

const initialState: AuthFormState = {};

export default function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError?: string;
}) {
  const [state, formAction, isPending] = useActionState(login, initialState);
  const errorMessage = state.error ?? initialError;

  return (
    <div className="auth-card glass">
      <h2 className="auth-card-title">Iniciar sesión</h2>

      <form action={formAction} className="auth-form">
        <input type="hidden" name="next" value={nextPath} />

        <div className="auth-field">
          <label htmlFor="auth-email">Correo electrónico</label>
          <div className="auth-input-wrap">
            <Mail size={16} aria-hidden="true" />
            <Input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="nombre@ejemplo.com"
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="auth-password">Contraseña</label>
          <div className="auth-input-wrap">
            <Lock size={16} aria-hidden="true" />
            <Input
              id="auth-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={6}
              placeholder="Tu contraseña"
            />
          </div>
        </div>

        {errorMessage && (
          <div className="auth-alert error" role="alert">
            {errorMessage}
          </div>
        )}

        <Button type="submit" className="auth-submit" disabled={isPending}>
          {isPending ? 'Ingresando…' : 'Entrar al atlas'}
        </Button>
      </form>

      <p className="auth-notice">
        El acceso a la plataforma es privado y solo por invitación.
      </p>
    </div>
  );
}
