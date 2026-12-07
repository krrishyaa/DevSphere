const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const urlLooksConfigured = Boolean(url && /^https?:\/\//.test(url) && !url.toLowerCase().includes("your-project"));
const keyLooksConfigured = Boolean(anonKey && !anonKey.toLowerCase().includes("your-supabase") && anonKey.length > 20);

export const authConfigured = urlLooksConfigured && keyLooksConfigured;
export const authSetupMessage = "Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.local, then restart Vite.";
