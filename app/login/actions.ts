'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { isSafeRedirectPath } from '@/lib/supabase/proxy';
import { createClient } from '@/lib/supabase/server';

export type AuthFormState = {
  error?: string;
};

function mapAuthError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Correo o contraseña incorrectos.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Todavía tenés que confirmar tu correo electrónico antes de iniciar sesión.';
  }
  if (
    normalized.includes('signups not allowed') ||
    normalized.includes('signup is disabled')
  ) {
    return 'El registro público está deshabilitado. El acceso es solo por invitación.';
  }
  if (normalized.includes('invalid email') || normalized.includes('unable to validate email')) {
    return 'Ingresá un correo electrónico válido.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Demasiados intentos en poco tiempo. Esperá un momento y volvé a probar.';
  }

  return 'No pudimos completar la autenticación. Intentá nuevamente.';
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
