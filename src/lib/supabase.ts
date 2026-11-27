import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { APP_CONFIG, isSupabaseConfigured } from './config';

// Only initialize the Supabase client when environment variables are configured,
// so beginners see the guided setup screen instead of a crash.
export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(APP_CONFIG.supabaseUrl, APP_CONFIG.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
