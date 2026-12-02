'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isSafeRedirectPath } from '@/lib/supabase/proxy';
import { createClient } from '@/lib/supabase/server';

export type AuthFormState = {
  error?: string;
  success?: string;
};

function mapAuthError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Todavía tenés que confirmar tu correo electrónico antes de iniciar sesión.';
  }
  if (normalized.includes('user already registered') || normalized.includes('already been registered')) {
    return 'Ya existe una cuenta registrada con ese correo.';
  }
  if (normalized.includes('password should be at least')) {
    return 'La contraseña debe tener al menos 6 caracteres.';
  }
  if (normalized.includes('invalid email') || normalized.includes('unable to validate email')) {
    return 'Ingresá un correo electrónico válido.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Demasiados intentos en poco tiempo. Esperá un momento y volvé a probar.';
  }

  return 'No pudimos completar la autenticación. Intentá nuevamente.';
}

async function resolveOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get('origin');
  if (origin) {
    return origin;
  }

  const host = headerList.get('x-forwarded-host') ?? headerList.get('host');
  const proto = headerList.get('x-forwarded-proto') ?? 'http';
  if (host) {
    return `${proto}://${host}`;
  }

  return 'http://localhost:3005';
}

export async function login(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const nextPath = isSafeRedirectPath(formData.get('next') as string | null);

  if (!email || !password) {
    return { error: 'Completá tu correo y contraseña para continuar.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  revalidatePath('/', 'layout');
  redirect(nextPath);
}

export async function signup(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const nextPath = isSafeRedirectPath(formData.get('next') as string | null);

  if (!email) {
    return { error: 'Ingresá un correo electrónico válido.' };
  }
  if (password.length < 6) {
    return { error: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  const origin = await resolveOrigin();
  const emailRedirectTo = new URL('/auth/confirm', origin);
  if (nextPath !== '/') {
    emailRedirectTo.searchParams.set('next', nextPath);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: emailRedirectTo.toString(),
    },
  });

  if (error) {
    return { error: mapAuthError(error.message) };
  }

  if (data.session) {
    revalidatePath('/', 'layout');
    redirect(nextPath);
  }

  return {
    success:
      'Te enviamos un correo de confirmación. Abrí el enlace para activar tu cuenta y entrar al atlas.',
  };
}
