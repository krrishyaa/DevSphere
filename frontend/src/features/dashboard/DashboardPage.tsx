import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, BarChart3, CheckCircle2, CirclePlus, Clock3, FolderKanban, History, ListTodo, Plus, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import type { Dashboard, Profile } from "../../lib/types";
import { relativeTime } from "../../lib/format";
import { ActivityRow } from "../../components/ActivityRow";
import { ProjectCard } from "../../components/ProjectCard";
import { StatusBadge } from "../../components/StatusBadge";
import { Button, Card, EmptyState, ErrorPanel, Loading, PageHeader } from "../../components/ui";

function ProgressRing({ progress }: { progress: number }) {
  return <div className="progress-ring" style={{ background: `conic-gradient(#777df2 ${progress * 3.6}deg, var(--ring-track) 0deg)` }}><span>{progress}%</span></div>;
}

export function DashboardPage() {
  const [lens, setLens] = useState<"orbit" | "trace" | "quiet">("orbit");
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/me") });
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: () => api<Dashboard>("/dashboard") });
  const recentAccess = useQuery({ queryKey: ["recent-access"], queryFn: () => api<{ entity_type: string; entity_id: string; title: string; url: string; accessed_at: string }[]>("/recent-access") });
  const analytics = useQuery({ queryKey: ["analytics", "dashboard"], queryFn: () => api<{ total_activity: number; completed_tasks: number; overdue_tasks: number }>("/analytics?days=7&grain=day") });
  if (dashboard.isLoading) return <div className="page-wide"><Loading label="Gathering your workspace" /></div>;
  if (dashboard.isError) return <div className="page-wide"><PageHeader title="Overview" description="Your developer command center." /><ErrorPanel message={dashboard.error.message} onRetry={() => void dashboard.refetch()} /></div>;
  if (!dashboard.data) return <div className="page-wide"><Loading label="Gathering your workspace" /></div>;
  const data = dashboard.data;
  const name = profile.data?.display_name || "there";
  const firstName = name.split(" ")[0];
  const dateText = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date());

  return <div className="page-wide dashboard-page">
    <section className={`welcome-hero hero-lens-${lens}`}><div className="welcome-ornament ornament-a" /><div className="welcome-ornament ornament-b" /><div className="hero-scanline" /><div className="welcome-copy"><p className="welcome-date"><span className="welcome-pulse" />{dateText}</p><h1>Good to have you back,<br /><span>{firstName}.</span></h1><p className="welcome-note">One place for projects, tasks, and the small changes between them.</p><div className="welcome-actions"><Link to="/projects?new=1"><Button variant="secondary"><Plus size={16} />New project</Button></Link><Link to="/tasks?new=1"><Button variant="ghost"><ListTodo size={16} />Add a task</Button></Link></div></div><div className="hero-sphere"><div className="sphere-outer"><div className="sphere-middle"><div className="sphere-core"><Code2Mark /></div></div></div><span className="sphere-arc arc-a" /><span className="sphere-arc arc-b" /><span className="sphere-star star-a">✦</span><span className="sphere-star star-b">·</span><span className="sphere-tag">Workbench view</span></div><div className="hero-signal"><span className="signal-bar" /><span className="signal-bar" /><span className="signal-bar" /><span className="signal-bar" /><span className="signal-bar" /><small>Ambient motion</small></div><div className="hero-lens-control" aria-label="Change hero lens"><span>Lens</span><button type="button" aria-label="Change visual lens" onClick={() => setLens(lens === "orbit" ? "trace" : lens === "trace" ? "quiet" : "orbit")}><i className="lens-dot" />{lens}</button></div><div className="hero-index">01 <span>—</span> Overview</div></section>

    <div className="section-kicker"><span>At a glance</span><span className="section-line" /></div>
    <section className="metric-grid" aria-label="Workspace summary">
      <MetricCard label="Projects" value={data.total_projects} icon={<FolderKanban size={18} />} iconClass="metric-purple" footer="All projects you own" />
      <MetricCard label="In progress" value={data.active_projects} icon={<ArrowUpRight size={18} />} iconClass="metric-green" footer="Projects with open work" />
      <MetricCard label="Open tasks" value={data.pending_tasks} icon={<Clock3 size={18} />} iconClass="metric-amber" footer="Tasks still on the desk" />
      <MetricCard label="Completed" value={data.completed_projects} icon={<CheckCircle2 size={18} />} iconClass="metric-blue" footer="Projects marked complete" />
    </section>

    <section className="dashboard-insights" aria-label="Weekly activity and recently accessed work"><Card className="dashboard-insight-card"><div className="dashboard-insight-heading"><span><BarChart3 size={16} /></span><div><b>This week</b><small>Changes DevSphere noticed</small></div><Link to="/analytics">Open analytics <ArrowUpRight size={13} /></Link></div>{analytics.isError ? <p className="dashboard-insight-empty">Weekly analytics are unavailable right now.</p> : analytics.data ? <div className="dashboard-insight-stats"><span><b>{analytics.data.total_activity}</b> activity events</span><span><b>{analytics.data.completed_tasks}</b> tasks completed</span><span><b>{analytics.data.overdue_tasks}</b> overdue tasks</span></div> : <Loading label="Reading this week" />}</Card><Card className="dashboard-insight-card"><div className="dashboard-insight-heading"><span><History size={16} /></span><div><b>Back on your desk</b><small>The things you touched most recently</small></div></div>{recentAccess.isError ? <p className="dashboard-insight-empty">Recent access is unavailable right now.</p> : recentAccess.isLoading ? <Loading label="Finding recent work" /> : recentAccess.data?.length ? <div className="recent-access-list">{recentAccess.data.slice(0, 4).map((item) => <Link key={`${item.entity_type}-${item.entity_id}`} to={item.url}><span>{item.title}</span><small>{item.entity_type} · {relativeTime(item.accessed_at)}</small></Link>)}</div> : <p className="dashboard-insight-empty">Projects and tasks you open will appear here.</p>}</Card></section>

    <div className="dashboard-grid">
      <section className="dashboard-section"><div className="section-heading"><div><p className="eyebrow">In motion</p><h2>Recent projects</h2></div><Link to="/projects" className="section-link">All projects <ArrowUpRight size={14} /></Link></div>
        {data.recent_projects.length ? <div className="recent-project-grid">{data.recent_projects.slice(0, 2).map((project) => <ProjectCard key={project.id} project={project} />)}</div> : <Card><EmptyState icon={<FolderKanban size={20} />} title="Start with a real project" description="Name the thing you’re building. The rest can stay rough." action={<Link to="/projects"><Button><CirclePlus size={16} />Create your first project</Button></Link>} /></Card>}
      </section>
      <section className="dashboard-section"><div className="section-heading"><div><p className="eyebrow">Your next steps</p><h2>Active work</h2></div><Link to="/tasks" className="section-link">View tasks <ArrowUpRight size={14} /></Link></div>
        <Card className="work-card">{data.project_progress.length ? data.project_progress.slice(0, 3).map((project) => <Link to={`/projects/${project.id}`} key={project.id} className="work-item"><div className="work-item-mark">{project.name.slice(0, 1).toUpperCase()}</div><div className="work-item-copy"><div><b>{project.name}</b><StatusBadge status={project.status} /></div><span>{project.completed_tasks} of {project.total_tasks} tasks complete</span><div className="progress-track"><span style={{ width: `${project.progress_percent}%` }} /></div></div><ProgressRing progress={project.progress_percent} /></Link>) : <EmptyState icon={<Sparkles size={19} />} title="Nothing is in motion yet" description="Create a project and its work will show up here." action={<Link to="/projects"><Button variant="secondary">Open projects</Button></Link>} />}</Card>
      </section>
    </div>

    <section className="bottom-grid"><div className="dashboard-section"><div className="section-heading"><div><p className="eyebrow">Recent changes</p><h2>What moved</h2></div><Link to="/activity" className="section-link">Open activity <ArrowUpRight size={14} /></Link></div><Card className="activity-card">{data.recent_activity.length ? data.recent_activity.map((item) => <ActivityRow key={item.id} activity={item} />) : <EmptyState icon={<Clock3 size={19} />} title="No entries yet" description="When you change something, it lands here." />}</Card></div>
      <Card className="focus-card"><div className="focus-top"><span className="focus-icon"><Sparkles size={17} /></span><span className="focus-label">A small nudge</span></div><h3>Make one clean move.</h3><p>A task, a note, a commit—small moves add up.</p><span className="focus-quote">“Make it work, make it right, make it fast.”</span><span className="focus-author">— Kent Beck</span><div className="focus-sun" /></Card></section>
    <div className="dashboard-footnote"><span><Sparkles size={14} />Counts come from your records.</span><span>Last checked {relativeTime(new Date().toISOString())}</span></div>
  </div>;
}

function Code2Mark() {
  return <span className="sphere-code">&lt;/&gt;</span>;
}

function MetricCard({ label, value, icon, iconClass, footer }: { label: string; value: number; icon: React.ReactNode; iconClass: string; footer: string }) {
  return <Card className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${iconClass}`}>{icon}</span></div><div className="metric-value">{value.toLocaleString()}</div><div className="metric-footer"><span>{footer}</span>{value > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}</div></Card>;
}
