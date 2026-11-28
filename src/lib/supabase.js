import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://sdgdcpwfkwmjhxttxfjb.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_Igvq4nq5i5qQOvLAXqlaRg__5zDI8Wd';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
