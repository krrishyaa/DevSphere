import { useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, Github, GitBranch, LockKeyhole, PlugZap, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
import { Badge, Card, ErrorPanel, Loading, PageHeader } from "../../components/ui";

type Integration = { provider: string; status: string; configured: boolean; connected: boolean; message: string | null };

export function IntegrationsPage() {
  const query = useQuery({ queryKey: ["integrations"], queryFn: () => api<Integration[]>("/integrations") });
  if (query.isLoading) return <div className="page-wide"><Loading label="Checking integrations" /></div>;
  if (query.isError) return <div className="page-wide"><PageHeader title="Integrations" description="Keep your developer tools close to the work." /><ErrorPanel message={query.error.message} onRetry={() => void query.refetch()} /></div>;
  if (!query.data) return <div className="page-wide"><Loading label="Checking integrations" /></div>;
  const github = query.data.find((integration) => integration.provider === "github");
  return <div className="page-wide">
    <PageHeader eyebrow="YOUR DEVELOPER TOOLKIT" title="Integrations" description="Bring the tools you use into your project workspace." />
    <Card className="integration-card"><div className="integration-header"><div className="integration-brand github-brand"><Github size={24} /></div><div className="integration-copy"><div className="integration-title"><h2>GitHub</h2><Badge tone={github?.connected ? "green" : "neutral"}>{github?.connected ? "Connected" : "Disconnected"}</Badge></div><p>Keep repository context close to the projects you’re building.</p></div><span className="integration-status-pill"><i className={github?.connected ? "connected-dot" : ""} />{github?.connected ? "Active" : "Not connected"}</span></div>
      <div className="integration-divider" />
      <div className="integration-capabilities"><div><span><GitBranch size={15} /></span><b>Repository listing</b><small>Browse repositories you authorize.</small></div><div><span><ShieldCheck size={15} /></span><b>Minimal access</b><small>GitHub App installation permissions.</small></div><div><span><LockKeyhole size={15} /></span><b>Private by default</b><small>Repository access stays with your account.</small></div></div>
      <div className="integration-notice"><span className="notice-icon"><PlugZap size={16} /></span><div><b>{github?.connected ? "GitHub is ready" : "GitHub is disconnected"}</b><p>{github?.message || "Repository access becomes available after your GitHub App installation is authorized."}</p><span className="integration-config">App setup {github?.configured ? "detected" : "not configured"}</span></div></div>
      <div className="integration-actions"><span className="integration-unavailable">{github?.connected ? <><Check size={16} />Connection active</> : <>Authorization flow is not configured</>}</span><a className="integration-doc-link" href="https://docs.github.com/en/apps/creating-github-apps" target="_blank" rel="noreferrer">GitHub App setup <ExternalLink size={14} /></a></div>
    </Card>
    <div className="integration-footnote"><LockKeyhole size={14} />Connection controls will be enabled after the GitHub App callback and installation authorization are configured.</div>
  </div>;
}
