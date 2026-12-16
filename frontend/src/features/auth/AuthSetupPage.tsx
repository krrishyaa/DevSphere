import { ArrowLeft, Code2, Fingerprint, ShieldCheck } from "lucide-react";
import { authSetupMessage } from "../../app/authConfig";
import { CopyButton } from "../../components/ui";

const envSnippet = `VITE_SUPABASE_URL=https://your-project.supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key`;

export function AuthSetupPage() {
  return (
    <main className="setup-screen">
      <div className="setup-shell">
        <div className="auth-brand">
          <span className="brand-mark"><Code2 size={17} /></span>
          <span>devsphere<span className="brand-dot">.</span></span>
        </div>
        <div className="setup-icon"><Fingerprint size={21} /></div>
        <p className="eyebrow">LOCAL SETUP</p>
        <h1>Give the desk a key.</h1>
        <p className="setup-description">
          DevSphere is ready. Add the public Supabase settings below, restart the frontend, and sign in to your projects, tasks, and activity.
        </p>
        <div className="setup-code">
          <div>
            <span className="setup-code-dots">
              <span className="setup-dot red" />
              <span className="setup-dot yellow" />
              <span className="setup-dot green" />
              <small>frontend/.env.local</small>
            </span>
            <CopyButton value={envSnippet} label="Copy env" />
          </div>
          <pre>
            <code>
              VITE_SUPABASE_URL=https://your-project.supabase.co
              <br />
              VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
            </code>
          </pre>
        </div>
        <p className="setup-exact">{authSetupMessage}</p>
        <a className="setup-doc-link" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
          Open Supabase dashboard <ArrowLeft size={14} className="rotate-180" />
        </a>
        <div className="setup-bottom">
          <span><ShieldCheck size={14} /> Credentials stay out of the app bundle</span>
          <span>DEVSPHERE · LOCAL SETUP</span>
        </div>
      </div>
    </main>
  );
}
