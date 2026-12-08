const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY)?.trim();
const urlLooksConfigured = Boolean(url && /^https?:\/\//.test(url) && !url.toLowerCase().includes("your-project"));
const keyLooksConfigured = Boolean(publishableKey && !publishableKey.toLowerCase().includes("your-supabase") && publishableKey.length > 20);

export const authConfigured = urlLooksConfigured && keyLooksConfigured;
export const authSetupMessage = "Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in frontend/.env.local, then restart Vite.";
