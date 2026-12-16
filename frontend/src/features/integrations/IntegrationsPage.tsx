import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { Bot, Check, ExternalLink, Github, GitBranch, LockKeyhole, PlugZap, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
import { getTechColor } from "../../lib/format";
import { Badge, Button, Card, CopyButton, EmptyState, ErrorPanel, Input, Loading, PageHeader, Select } from "../../components/ui";
import type { Project } from "../../lib/types";
import { useSearchParams } from "react-router-dom";

type Integration = {
  provider: string;
  status: string;
  configured: boolean;
  connected: boolean;
  github_login?: string | null;
  last_synced_at?: string | null;
  sync_status?: string | null;
  sync_error?: string | null;
  message: string | null;
  webhook_configured?: boolean;
};

type Repository = {
  id: string;
  provider_repository_id: string;
  name: string;
  full_name: string;
  url: string;
  default_branch: string | null;
  visibility: "public" | "private";
  description: string | null;
  primary_language: string | null;
  provider_updated_at: string | null;
  pushed_at: string | null;
  synced_at: string | null;
};

type RepositoryPage = { items: Repository[]; total: number; limit: number; offset: number; sync_status: string; last_synced_at: string | null };
type RepositoryDetails = {
  repository: Repository;
  branches: { name: string; sha: string }[];
  commits: { sha: string; message: string; author: string; date: string | null; url: string }[];
  open_pull_requests: number;
  closed_pull_requests: number;
  open_issues: number | null;
  closed_issues: number | null;
  cached: boolean;
};

export function IntegrationsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [visibility, setVisibility] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [projectChoice, setProjectChoice] = useState<Record<string, string>>({});
  const [callbackNotice, setCallbackNotice] = useState<string | null>(null);

  const statusQuery = useQuery({ queryKey: ["integrations"], queryFn: () => api<Integration[]>("/integrations") });
  const github = statusQuery.data?.find((item) => item.provider === "github");
  const gemini = statusQuery.data?.find((item) => item.provider === "gemini");

  const repositoriesQuery = useQuery({
    queryKey: ["githubRepositories", debounced, visibility, offset],
    queryFn: () => api<RepositoryPage>(`/integrations/github/repositories?q=${encodeURIComponent(debounced)}&limit=20&offset=${offset}${visibility ? `&visibility=${visibility}` : ""}`),
    enabled: github?.connected === true,
  });
  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: () => api<Project[]>("/projects"), enabled: github?.connected === true });
  const detailsQuery = useQuery({
    queryKey: ["githubRepositoryDetails", selected],
    queryFn: () => api<RepositoryDetails>(`/integrations/github/repositories/${selected}`),
    enabled: Boolean(selected),
    staleTime: 60_000,
  });

  const connectMutation = useMutation({
    mutationFn: () => api<{ authorization_url: string }>("/integrations/github/connect", { method: "POST" }),
    onSuccess: ({ authorization_url }) => { window.location.assign(authorization_url); },
  });
  const syncMutation = useMutation({
    mutationFn: () => api("/integrations/github/sync", { method: "POST" }),
    onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["githubRepositories"] }), queryClient.invalidateQueries({ queryKey: ["integrations"] })]); },
  });
  const linkMutation = useMutation({
    mutationFn: ({ projectId, repositoryId }: { projectId: string; repositoryId: string }) =>
      api<Repository[]>(`/integrations/projects/${projectId}/repositories`, { method: "POST", body: JSON.stringify({ repository_id: repositoryId }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["projectRepositories"] }),
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => { setSelected(searchParams.get("repository_id")); }, [searchParams]);
  useEffect(() => { setOffset(0); }, [debounced, visibility]);
  useEffect(() => {
    const result = searchParams.get("github");
    if (result === "connected") setCallbackNotice("GitHub account connected. Sync repositories to load the latest list.");
    if (result === "error") setCallbackNotice(`GitHub connection could not finish (${searchParams.get("reason") || "unknown error"}).`);
    if (result) {
      window.history.replaceState({}, "", window.location.pathname);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    }
  }, [searchParams, queryClient]);

  if (statusQuery.isLoading) return <div className="page-wide"><Loading label="Checking integrations" /></div>;
  if (statusQuery.isError) {
    return (
      <div className="page-wide">
        <PageHeader title="Integrations" description="Connect developer tools to your project workspace." />
        <ErrorPanel message={statusQuery.error.message} onRetry={() => void statusQuery.refetch()} />
      </div>
    );
  }
  if (!statusQuery.data || !github) return <div className="page-wide"><Loading label="Checking integrations" /></div>;

  return (
    <div className="page-wide">
      <PageHeader eyebrow="CONNECTED SERVICES" title="Integrations" description="Connect services with clear permissions and real repository data." />
      {callbackNotice && (
        <div className="integration-notice mb-4" role="status">
          <PlugZap size={16} />
          <p className="flex-1">{callbackNotice}</p>
          <button type="button" onClick={() => setCallbackNotice(null)} aria-label="Dismiss notice">×</button>
        </div>
      )}

      <Card className="integration-card">
        <div className="integration-header">
          <div className="integration-brand github-brand"><Github size={22} /></div>
          <div className="integration-copy">
            <div className="integration-title">
              <h2>GitHub</h2>
              <Badge tone={github.connected ? "green" : "neutral"}>{github.connected ? "Connected" : "Disconnected"}</Badge>
            </div>
            <p>Read repository metadata, activity, branches, commits, pull requests, and issues.</p>
          </div>
          <span className="integration-status-pill">
            <i className={github.connected ? "connected-dot" : ""} />
            {github.connected ? github.github_login || "Active" : "Not connected"}
          </span>
        </div>

        <div className="integration-divider" />

        <div className="integration-capabilities">
          <div><span><GitBranch size={15} /></span><b>Read-only access</b><small>Repository, commit, and pull request reads.</small></div>
          <div><span><ShieldCheck size={15} /></span><b>GitHub App</b><small>App permissions limit repository data access.</small></div>
          <div><span><LockKeyhole size={15} /></span><b>Server-side tokens</b><small>Tokens are encrypted in the backend database.</small></div>
        </div>

        <div className="integration-notice">
          <span className="notice-icon"><PlugZap size={16} /></span>
          <div>
            <b>{github.connected ? "GitHub is connected" : "GitHub is disconnected"}</b>
            <p>{github.sync_error || github.message || (github.connected ? "Repository access is ready." : "Connect an authorized GitHub App account to begin.")}</p>
            <span className="integration-config">
              {github.connected
                ? `Last sync: ${github.last_synced_at ? new Date(github.last_synced_at).toLocaleString() : "not synced yet"}`
                : github.configured
                  ? "App configuration detected"
                  : "App configuration missing"}{" "}
              · Webhook events {github.webhook_configured ? "enabled" : "disabled (optional)"}
            </span>
          </div>
        </div>

        <div className="integration-actions">
          {!github.connected ? (
            <Button disabled={!github.configured || connectMutation.isPending} onClick={() => connectMutation.mutate()}>
              <Github size={15} />{connectMutation.isPending ? "Starting…" : "Connect GitHub"}
            </Button>
          ) : (
            <Button disabled={syncMutation.isPending || github.sync_status === "syncing"} onClick={() => syncMutation.mutate()}>
              <RefreshCw size={15} />{syncMutation.isPending || github.sync_status === "syncing" ? "Syncing…" : "Sync repositories"}
            </Button>
          )}
          {connectMutation.isError && <span role="alert" className="field-error">{connectMutation.error.message}</span>}
          {syncMutation.isError && <span role="alert" className="field-error">{syncMutation.error.message}</span>}
          {syncMutation.isSuccess && <span role="status" className="integration-unavailable"><Check size={14} />Repository sync finished</span>}
          <a className="integration-doc-link" href="https://docs.github.com/en/apps/creating-github-apps" target="_blank" rel="noreferrer">
            GitHub App setup <ExternalLink size={13} />
          </a>
        </div>
      </Card>

      {github.connected && (
        <section className="repository-workspace">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SYNCHRONIZED FROM GITHUB</p>
              <h2>Repositories {repositoriesQuery.data ? <span className="heading-count">{repositoriesQuery.data.total}</span> : null}</h2>
            </div>
          </div>
          <div className="repository-toolbar">
            <label className="repository-search">
              <Search size={15} />
              <Input aria-label="Search repositories" placeholder="Search name, description, language…" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
            <Select aria-label="Filter visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
              <option value="">All visibility</option>
              <option value="private">Private</option>
              <option value="public">Public</option>
            </Select>
          </div>

          {repositoriesQuery.isLoading ? (
            <Loading label="Loading synchronized repositories" />
          ) : repositoriesQuery.isError ? (
            <ErrorPanel message={repositoriesQuery.error.message} onRetry={() => void repositoriesQuery.refetch()} />
          ) : repositoriesQuery.data?.items.length ? (
            <div className="repository-grid">
              {repositoriesQuery.data.items.map((repository) => (
                <Card className={`repository-card ${selected === repository.id ? "repository-card-selected" : ""}`} key={repository.id}>
                  <div className="repository-title">
                    <div>
                      <h3>{repository.name}</h3>
                      <small>{repository.full_name}</small>
                    </div>
                    <Badge tone={repository.visibility === "private" ? "amber" : "blue"}>{repository.visibility}</Badge>
                  </div>
                  <p className="repository-description">{repository.description || "No description provided."}</p>
                  <div className="repository-meta">
                    <span>
                      {repository.primary_language && <i className="lang-dot" style={{ background: getTechColor(repository.primary_language) }} />}
                      {repository.primary_language || "Language unavailable"}
                    </span>
                    <span><GitBranch size={13} />{repository.default_branch || "Branch unavailable"}</span>
                  </div>
                  <div className="repository-meta">
                    <span>Updated {repository.provider_updated_at ? new Date(repository.provider_updated_at).toLocaleDateString() : "unknown"}</span>
                    <a href={repository.url} target="_blank" rel="noreferrer" aria-label={`Open ${repository.full_name} on GitHub`}>
                      <ExternalLink size={14} />
                    </a>
                  </div>
                  <div className="repository-linker">
                    <Select
                      aria-label={`Choose a project for ${repository.full_name}`}
                      value={projectChoice[repository.id] || ""}
                      onChange={(event) => setProjectChoice((current) => ({ ...current, [repository.id]: event.target.value }))}
                    >
                      <option value="">Associate with a project…</option>
                      {(projectsQuery.data || []).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </Select>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!projectChoice[repository.id] || linkMutation.isPending}
                      onClick={() => linkMutation.mutate({ projectId: projectChoice[repository.id], repositoryId: repository.id })}
                    >
                      Link
                    </Button>
                  </div>
                  <Button
                    className="repository-details-button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelected((current) => (current === repository.id ? null : repository.id))}
                  >
                    {selected === repository.id ? "Hide details" : "Repository details"}
                  </Button>
                  {selected === repository.id && <RepositoryOverview query={detailsQuery} />}
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <EmptyState
                icon={<Github size={19} />}
                title="No repositories found"
                description={repositoriesQuery.data?.total ? "Try a different search or visibility filter." : "Sync your authorized GitHub repositories to see them here."}
                action={!repositoriesQuery.data?.total ? <Button variant="secondary" onClick={() => syncMutation.mutate()}><RefreshCw size={14} />Sync repositories</Button> : undefined}
              />
            </Card>
          )}

          {repositoriesQuery.data && repositoriesQuery.data.total > 20 && (
            <div className="repository-pagination">
              <span>{offset + 1}–{Math.min(offset + 20, repositoriesQuery.data.total)} of {repositoriesQuery.data.total}</span>
              <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</Button>
              <Button variant="secondary" size="sm" disabled={offset + 20 >= repositoriesQuery.data.total} onClick={() => setOffset(offset + 20)}>Next</Button>
            </div>
          )}
          {linkMutation.isError && <p className="field-error" role="alert">{linkMutation.error.message}</p>}
          {linkMutation.isSuccess && <p className="field-success" role="status">Repository linked to the selected project.</p>}
        </section>
      )}

      <Card className="integration-card ai-integration-card">
        <div className="integration-header">
          <div className="integration-brand"><Bot size={20} /></div>
          <div className="integration-copy">
            <div className="integration-title">
              <h2>Gemini AI</h2>
              <Badge tone={gemini?.configured ? "green" : "neutral"}>{gemini?.configured ? "Configured" : "Optional"}</Badge>
            </div>
            <p>Project analysis and assistant requests run through the backend.</p>
          </div>
        </div>
        <p className="integration-footnote">{gemini?.message || "Gemini is available for the AI assistant."} API keys stay on the backend and are never included in browser bundles.</p>
      </Card>

      <div className="integration-footnote">
        <LockKeyhole size={14} />GitHub access uses a GitHub App user token with repository metadata, contents, pull request, and issues read permissions. Tokens stay encrypted server-side.
      </div>
    </div>
  );
}

function RepositoryOverview({ query }: { query: UseQueryResult<RepositoryDetails, Error> }) {
  if (query.isLoading) return <Loading label="Loading repository activity" />;
  if (query.isError) return <ErrorPanel message={query.error.message} onRetry={() => void query.refetch()} />;
  const details = query.data;
  if (!details) return null;
  return (
    <div className="repository-overview">
      <div className="repository-counts">
        <span>{details.open_pull_requests} open PRs</span>
        <span>{details.closed_pull_requests} closed PRs</span>
        <span>{details.open_issues === null ? "Issues unavailable" : `${details.open_issues} open issues`}</span>
      </div>
      {details.open_issues !== null && (
        <div className="repository-counts">
          <span>{details.closed_issues} closed issues</span>
          <span>{details.cached ? "Cached details" : "Fetched now"}</span>
        </div>
      )}
      <div className="repository-detail-columns">
        <div>
          <b>Branches</b>
          {details.branches.length ? (
            details.branches.slice(0, 8).map((branch) => (
              <span className="repository-detail-row" key={branch.name}>
                <span className="truncate">{branch.name}</span>
                <CopyButton value={branch.sha} label={branch.sha.slice(0, 7)} />
              </span>
            ))
          ) : (
            <small>No branch information returned.</small>
          )}
        </div>
        <div>
          <b>Recent commits</b>
          {details.commits.length ? (
            details.commits.slice(0, 5).map((commit) => (
              <a className="repository-detail-row" href={commit.url} target="_blank" rel="noreferrer" key={commit.sha}>
                <span className="truncate">{commit.message.split("\n")[0]}</span>
                <small>{commit.author}{commit.date ? ` · ${new Date(commit.date).toLocaleDateString()}` : ""}</small>
              </a>
            ))
          ) : (
            <small>No recent commits returned.</small>
          )}
        </div>
      </div>
    </div>
  );
}
