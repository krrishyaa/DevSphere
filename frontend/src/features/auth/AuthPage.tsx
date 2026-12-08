import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Code2, Fingerprint, LoaderCircle, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { authConfigured, authSetupMessage } from "../../app/authConfig";
import { useAuth } from "../../app/AuthProvider";
import { Button } from "../../components/ui";

type Mode = "signin" | "signup" | "reset" | "update";

export function AuthPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (auth.recovery) setMode("update"); }, [auth.recovery]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "signup") {
        const verificationRequired = await auth.signUp(email, password, name);
        if (verificationRequired) setMessage("Account created. Check your inbox for the verification link before signing in.");
        else navigate("/");
      } else if (mode === "reset") {
        await auth.resetPassword(email);
        setMessage("If that address has an account, Supabase will send a password reset link.");
      } else if (mode === "update") {
        if (password !== confirmPassword) throw new Error("The passwords do not match.");
        await auth.updatePassword(password);
        setMessage("Your password has been updated.");
        navigate("/");
      } else {
        await auth.signIn(email, password);
        navigate("/");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Authentication could not be completed.");
    } finally { setBusy(false); }
  }

  return <main className="auth-screen">
    <section className="auth-left">
      <div className="auth-brand"><span className="brand-mark"><Code2 size={19} /></span><span>devsphere</span><span className="brand-dot">.</span></div>
      <div className="auth-copy"><span className="auth-kicker"><Sparkles size={14} /> Your work, in one place</span><h1>Make room<br /><span>for the real work.</span></h1><p>Projects, tasks, notes and the changes between them—kept close and easy to find.</p>
        <div className="auth-feature"><span><Check size={14} /></span><div><b>See what needs attention</b><small>Open work, recent changes and the next useful step.</small></div></div>
        <div className="auth-feature"><span><Check size={14} /></span><div><b>Keep your things yours</b><small>Your workspace is private and scoped to your account.</small></div></div>
      </div>
      <div className="auth-footer"><ShieldCheck size={15} /> Private by design <span>·</span> Built for the long haul</div>
    </section>
    <section className="auth-right">
      <div className="auth-card-wrap">
        <div className="mobile-auth-brand auth-brand"><span className="brand-mark"><Code2 size={19} /></span><span>devsphere</span><span className="brand-dot">.</span></div>
        <a href="/" className="back-link"><ArrowLeft size={15} /> Back to workspace</a>
        <div className="auth-heading"><span className="auth-icon"><Fingerprint size={20} /></span><h2>{mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : mode === "update" ? "Choose a new password" : "Welcome back"}</h2><p>{mode === "signup" ? "A quiet place for the work you’re actually doing." : mode === "reset" ? "We’ll send a reset link to your inbox." : mode === "update" ? "Choose a new password for your account." : "Pick up where you left off."}</p></div>
        {!authConfigured && <div className="setup-alert" role="status"><span className="setup-alert-icon"><LockKeyhole size={16} /></span><div><b>Authentication needs setup</b><p>Add your Supabase project’s public client settings, then restart the frontend.</p><code>VITE_SUPABASE_URL<br />VITE_SUPABASE_PUBLISHABLE_KEY</code><small>{authSetupMessage}</small></div></div>}
        {message && <div className="success-alert" role="status">{message}</div>}
        {error && <div className="error-alert" role="alert">{error}</div>}
        <form className="auth-form" onSubmit={submit}>
          {mode === "signup" && <label className="auth-label">Your name<input value={name} onChange={(event) => setName(event.target.value)} placeholder="Alex Morgan" autoComplete="name" required disabled={!authConfigured} /></label>}
          <label className="auth-label">Email address<span className="auth-input-wrap"><Mail size={16} /><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="you@example.com" autoComplete="email" required disabled={!authConfigured} /></span></label>
          {mode !== "reset" && <label className="auth-label">{mode === "update" ? "New password" : "Password"}<span className="auth-input-wrap"><LockKeyhole size={16} /><input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="At least 8 characters" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required disabled={!authConfigured} /></span></label>}
          {mode === "update" && <label className="auth-label">Confirm new password<span className="auth-input-wrap"><LockKeyhole size={16} /><input value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} type="password" placeholder="Type it once more" autoComplete="new-password" minLength={8} required disabled={!authConfigured} /></span></label>}
          {mode === "signin" && <button type="button" className="auth-link auth-forgot" onClick={() => { setMode("reset"); setMessage(""); setError(""); }}>Forgot password?</button>}
          <Button className="w-full" size="lg" disabled={!authConfigured || busy}>{busy && <LoaderCircle className="animate-spin" size={16} />}{mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : mode === "update" ? "Update password" : "Sign in"}<span aria-hidden="true">→</span></Button>
        </form>
        <div className="auth-switch">{mode === "reset" || mode === "update" ? <button className="auth-link" onClick={() => setMode("signin")}>Back to sign in</button> : <>{mode === "signin" ? "New to DevSphere?" : "Already have an account?"} <button className="auth-link" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); setError(""); }}>{mode === "signin" ? "Create an account" : "Sign in"}</button></>}</div>
        <p className="auth-terms">By continuing, you agree to keep your workspace secure and respect the privacy of your connected projects.</p>
      </div>
    </section>
  </main>;
}
