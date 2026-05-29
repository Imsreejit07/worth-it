import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Hardcoded failsafe — never crash due to .env load order
const SUPABASE_URL = 'https://wjlkcyokpqhhcvsjjqyi.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_9-vAUrY-G5Vdq_LHNFT7hQ_-X_2hbYR';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
