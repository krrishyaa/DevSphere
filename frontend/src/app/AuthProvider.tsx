import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import type { Session } from "@supabase/supabase-js";
import { authConfigured } from "./authConfig";

type AuthValue = {
  session: Session | null;
  loading: boolean;
  recovery: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(authConfigured);
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!authConfigured) return;
    let active = true;
    let unsubscribe: () => void = () => {};
    void import("./supabase").then(({ supabase }) => {
      if (!active || !supabase) return;
      void supabase.auth.getSession().then(({ data, error }) => {
        if (!active) return;
        setSession(error ? null : data.session);
        setLoading(false);
      }).catch(() => {
        if (!active) return;
        setSession(null);
        setLoading(false);
      });
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
        setSession(nextSession);
        setRecovery(event === "PASSWORD_RECOVERY");
        setLoading(false);
      });
      unsubscribe = () => subscription.unsubscribe();
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; unsubscribe(); };
  }, []);

  const value = useMemo<AuthValue>(() => ({
    session,
    loading,
    recovery,
    signIn: async (email, password) => {
      const { supabase } = await import("./supabase");
      if (!supabase) throw new Error("Authentication is not configured.");
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      setSession(data.session);
      setRecovery(false);
    },
    signUp: async (email, password, displayName) => {
      const { supabase } = await import("./supabase");
      if (!supabase) throw new Error("Authentication is not configured.");
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: displayName }, emailRedirectTo: `${window.location.origin}/login` },
      });
      if (error) throw error;
      setSession(data.session);
      if (data.session) setRecovery(false);
      return !data.session;
    },
    signOut: async () => {
      const { supabase } = await import("./supabase");
      if (!supabase) {
        setSession(null);
        setRecovery(false);
        return;
      }
      // Sign out this browser session first. A global sign-out can retain the
      // local session when an expired token or a transient network error blocks
      // the server-side revoke request.
      try {
        await supabase.auth.signOut({ scope: "local" });
      } finally {
        setSession(null);
        setRecovery(false);
      }
    },
    resetPassword: async (email) => {
      const { supabase } = await import("./supabase");
      if (!supabase) throw new Error("Authentication is not configured.");
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/login` });
      if (error) throw error;
    },
    updatePassword: async (password) => {
      const { supabase } = await import("./supabase");
      if (!supabase) throw new Error("Authentication is not configured.");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setRecovery(false);
    },
  }), [loading, recovery, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
