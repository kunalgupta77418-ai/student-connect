import { useEffect, useState } from 'react';

// Central client configuration loaded from Vite environment variables and synced with /api/config.
// Every value here is safe to expose in the browser (no secret keys).

function normalizeSupabaseUrl(rawUrl: string | undefined): string {
  const cleaned = (rawUrl || '').trim().replace(/\/+$/, '');
  return cleaned.replace(/\/rest\/v1$/i, '');
}

const initialAdminEmail =
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.toLowerCase().trim() || '';

export const APP_CONFIG = {
  collegeName: (import.meta.env.VITE_COLLEGE_NAME as string | undefined)?.trim() || 'JECRC University',
  allowedEmailDomain:
    (import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN as string | undefined)?.toLowerCase().trim() ||
    'jecrcu.edu.in',
  adminEmail: initialAdminEmail,
  supabaseUrl: normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined),
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
};

export interface PublicSiteConfig {
  collegeName: string;
  allowedEmailDomain: string;
  adminEmailConfigured: boolean;
  publicAdminEmail: string;
  showcaseAdminEmail: boolean;
  loginsEnabled: boolean;
  signupsEnabled: boolean;
  siteNotice: string;
}

let cachedPublicConfig: PublicSiteConfig = {
  collegeName: APP_CONFIG.collegeName,
  allowedEmailDomain: APP_CONFIG.allowedEmailDomain,
  adminEmailConfigured: Boolean(initialAdminEmail),
  publicAdminEmail: initialAdminEmail,
  showcaseAdminEmail: true,
  loginsEnabled: true,
  signupsEnabled: true,
  siteNotice: '',
};

const listeners = new Set<(cfg: PublicSiteConfig) => void>();

function notifyConfigListeners() {
  for (const listener of listeners) {
    listener(cachedPublicConfig);
  }
}

export async function loadPublicConfig(): Promise<PublicSiteConfig> {
  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (!res.ok) return cachedPublicConfig;
    const data = await res.json();

    const nextPublicAdminEmail =
      typeof data.publicAdminEmail === 'string' ? data.publicAdminEmail.toLowerCase().trim() : '';

    cachedPublicConfig = {
      collegeName:
        typeof data.collegeName === 'string' && data.collegeName.trim()
          ? data.collegeName.trim()
          : APP_CONFIG.collegeName,
      allowedEmailDomain:
        typeof data.allowedEmailDomain === 'string' && data.allowedEmailDomain.trim()
          ? data.allowedEmailDomain.toLowerCase().trim()
          : APP_CONFIG.allowedEmailDomain,
      adminEmailConfigured: Boolean(data.adminEmailConfigured),
      publicAdminEmail: nextPublicAdminEmail,
      showcaseAdminEmail: data.showcaseAdminEmail !== false,
      loginsEnabled: data.loginsEnabled !== false,
      signupsEnabled: data.signupsEnabled !== false,
      siteNotice: typeof data.siteNotice === 'string' ? data.siteNotice : '',
    };

    if (nextPublicAdminEmail) {
      APP_CONFIG.adminEmail = nextPublicAdminEmail;
    } else if (data.showcaseAdminEmail === false) {
      APP_CONFIG.adminEmail = '';
    }

    notifyConfigListeners();
  } catch {
    // Keep existing snapshot if offline
  }
  return cachedPublicConfig;
}

export function usePublicConfig(): PublicSiteConfig {
  const [config, setConfig] = useState<PublicSiteConfig>(cachedPublicConfig);

  useEffect(() => {
    listeners.add(setConfig);
    loadPublicConfig();
    return () => {
      listeners.delete(setConfig);
    };
  }, []);

  return config;
}

/**
 * Checks whether valid Supabase credentials have been provided in environment variables.
 */
export function isSupabaseConfigured(): boolean {
  const { supabaseUrl, supabaseAnonKey } = APP_CONFIG;
  if (!supabaseUrl || !supabaseAnonKey) return false;
  if (supabaseUrl.includes('your-project-id') || supabaseAnonKey.includes('your-supabase')) {
    return false;
  }
  return supabaseUrl.startsWith('https://') || supabaseUrl.startsWith('http://');
}

/**
 * Validates that an email belongs to the allowed campus domain (or the showcased admin email).
 */
export function isValidCampusEmail(rawEmail: string): boolean {
  const email = rawEmail.toLowerCase().trim();
  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const domain = parts[1];
  if (domain === APP_CONFIG.allowedEmailDomain) {
    return true;
  }
  const knownAdmin = cachedPublicConfig.publicAdminEmail || APP_CONFIG.adminEmail;
  if (knownAdmin && email === knownAdmin) {
    return true;
  }
  return false;
}
