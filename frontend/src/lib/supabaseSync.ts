import { createClient } from "@supabase/supabase-js";

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const SUPABASE_URL = rawSupabaseUrl.startsWith("https://")
  ? rawSupabaseUrl
  : "https://upmfaoetlzfbokqrwexa.supabase.co";

const rawSupabaseKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();
const SUPABASE_KEY =
  rawSupabaseKey || "sb_publishable_KThYO5t3Pn90uL0zP0aIXQ_IV3Hf-0J";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
