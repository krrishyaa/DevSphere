import { ArrowLeft, Code2, Fingerprint, ShieldCheck } from "lucide-react";
import { authSetupMessage } from "../../app/authConfig";

export function AuthSetupPage() {
  return <main className="setup-screen"><div className="setup-shell">
    <div className="auth-brand"><span className="brand-mark"><Code2 size={19} /></span><span>devsphere</span><span className="brand-dot">.</span></div>
    <div className="setup-icon"><Fingerprint size={23} /></div>
    <p className="eyebrow">YOUR PRIVATE DEVELOPER SPACE</p>
    <h1>Your workspace starts here.</h1>
    <p className="setup-description">DevSphere is ready for your account configuration. Connect Supabase Auth to sign in and access your projects, tasks, and activity.</p>
    <div className="setup-code"><div><span className="setup-dot red" /><span className="setup-dot yellow" /><span className="setup-dot green" /><small>frontend/.env.local</small></div><pre><code>VITE_SUPABASE_URL=https://your-project.supabase.co<br />VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key</code></pre></div>
    <p className="setup-exact">{authSetupMessage}</p>
    <a className="setup-doc-link" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase dashboard <ArrowLeft size={14} className="rotate-180" /></a>
    <div className="setup-bottom"><span><ShieldCheck size={15} /> Credentials stay out of the app bundle</span><span>DEVSPHERE · LOCAL SETUP</span></div>
  </div></main>;
}
