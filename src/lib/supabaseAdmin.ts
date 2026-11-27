import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function normalizeUrl(raw: string | undefined): string {
  return (raw || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
}

/**
 * Creates a server-only Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Never import this module in any client/browser component.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const url = normalizeUrl(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL);
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !serviceRoleKey || serviceRoleKey.includes('your-supabase')) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export interface VerifiedBearerUser {
  id: string;
  email: string;
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  appMetadata: Record<string, unknown>;
}

/**
 * Verifies the caller's Supabase JWT from an Authorization: Bearer <token> header
 * and returns the authenticated user's id, email, verification state, and metadata.
 */
export async function verifyBearerUser(
  authHeader: string | undefined
): Promise<VerifiedBearerUser | null> {
  const admin = getSupabaseAdmin();
  if (!admin || !authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user || !data.user.email) {
    return null;
  }

  return {
    id: data.user.id,
    email: data.user.email.toLowerCase(),
    emailConfirmedAt: data.user.email_confirmed_at ?? null,
    lastSignInAt: data.user.last_sign_in_at ?? null,
    appMetadata: (data.user.app_metadata as Record<string, unknown> | undefined) || {},
  };
}
