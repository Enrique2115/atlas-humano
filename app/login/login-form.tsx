'use client';

import { useActionState, useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { login, signup, type AuthFormState } from './actions';

const initialState: AuthFormState = {};

export default function LoginForm({
  nextPath,
  initialError,
}: {
  nextPath: string;
  initialError?: string;
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [loginState, loginAction, loginPending] = useActionState(login, initialState);
  const [signupState, signupAction, signupPending] = useActionState(signup, initialState);

  const isLogin = mode === 'login';
  const activeState = isLogin ? loginState : signupState;
  const isPending = isLogin ? loginPending : signupPending;
  const errorMessage = activeState.error ?? (isLogin ? initialError : undefined);

  return (
    <div className="auth-card glass">
      <div className="auth-tabs" role="tablist" aria-label="Modo de acceso">
        <button
          type="button"
          role="tab"
          aria-selected={isLogin}
          className={isLogin ? 'active' : ''}
          onClick={() => setMode('login')}
        >
          Iniciar sesión
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={!isLogin}
          className={!isLogin ? 'active' : ''}
          onClick={() => setMode('signup')}
        >
          Crear cuenta
        </button>
      </div>

      <form action={isLogin ? loginAction : signupAction} className="auth-form">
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
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              minLength={6}
              placeholder={isLogin ? 'Tu contraseña' : 'Mínimo 6 caracteres'}
            />
          </div>
        </div>

        {errorMessage && (
          <div className="auth-alert error" role="alert">
            {errorMessage}
          </div>
        )}

        {activeState.success && (
          <div className="auth-alert success" role="status">
            {activeState.success}
          </div>
        )}

        <Button type="submit" className="auth-submit" disabled={isPending}>
          {isPending
            ? isLogin
              ? 'Ingresando…'
              : 'Creando cuenta…'
            : isLogin
              ? 'Entrar al atlas'
              : 'Registrarme'}
        </Button>
      </form>
    </div>
  );
}
