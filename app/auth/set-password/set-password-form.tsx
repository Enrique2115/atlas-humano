'use client';

import { useActionState } from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { setPassword, type SetPasswordState } from './actions';

const initialState: SetPasswordState = {};

export default function SetPasswordForm({
  userEmail,
}: {
  userEmail: string;
}) {
  const [state, formAction, isPending] = useActionState(setPassword, initialState);

  return (
    <div className="auth-card glass">
      <h2 className="auth-card-title">Definí tu contraseña</h2>
      {userEmail && <p className="auth-email-pill">{userEmail}</p>}

      <form action={formAction} className="auth-form">
        <div className="auth-field">
          <label htmlFor="new-password">Nueva contraseña</label>
          <div className="auth-input-wrap">
            <Lock size={16} aria-hidden="true" />
            <Input
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="Mínimo 6 caracteres"
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="confirm-password">Confirmar contraseña</label>
          <div className="auth-input-wrap">
            <Lock size={16} aria-hidden="true" />
            <Input
              id="confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="Repetí tu contraseña"
            />
          </div>
        </div>

        {state.error && (
          <div className="auth-alert error" role="alert">
            {state.error}
          </div>
        )}

        <Button type="submit" className="auth-submit" disabled={isPending}>
          {isPending ? 'Guardando…' : 'Guardar contraseña y entrar'}
        </Button>
      </form>
    </div>
  );
}
