import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderKanban, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import type { Project } from "../../lib/types";
import { ProjectCard } from "../../components/ProjectCard";
import { Button, Card, EmptyState, ErrorPanel, Input, Loading, PageHeader, Select } from "../../components/ui";
import { ProjectFormDialog } from "../project/ProjectFormDialog";
import { ConfirmDialog } from "../../components/ConfirmDialog";

export function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [q, setQ] = useState(params.get("q") || "");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("updated");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project>();
  const [deleting, setDeleting] = useState<Project>();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => { setQ(params.get("q") || ""); }, [params]);
  useEffect(() => {
    if (params.get("new") !== "1") return;
    setEditing(undefined);
    setFormOpen(true);
    setParams((current) => { const next = new URLSearchParams(current); next.delete("new"); return next; }, { replace: true });
  }, [params, setParams]);

  const projectQuery = useQuery({ queryKey: ["projects", q, status, sort], queryFn: () => api<Project[]>(`/projects?q=${encodeURIComponent(q)}${status !== "all" ? `&status=${status}` : ""}&sort=${sort}`) });
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["projects"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] }), queryClient.invalidateQueries({ queryKey: ["activity"] })]);
  const createMutation = useMutation({ mutationFn: (value: Record<string, unknown>) => api<Project>("/projects", { method: "POST", body: JSON.stringify(value) }), onSuccess: () => { void refresh(); setFormOpen(false); setError(""); setSuccess("Project created."); }, onError: (cause) => { setSuccess(""); setError(cause.message); } });
  const updateMutation = useMutation({ mutationFn: ({ id, value }: { id: string; value: Record<string, unknown> }) => api<Project>(`/projects/${id}`, { method: "PATCH", body: JSON.stringify(value) }), onSuccess: () => { void refresh(); setEditing(undefined); setError(""); setSuccess("Project updated."); }, onError: (cause) => { setSuccess(""); setError(cause.message); } });
  const archiveMutation = useMutation({ mutationFn: (project: Project) => api<Project>(`/projects/${project.id}/archive`, { method: "POST" }), onSuccess: (project) => { void refresh(); setSuccess(project.status === "archived" ? "Project archived." : "Project restored."); }, onError: (cause) => { setSuccess(""); setError(cause.message); } });
  const deleteMutation = useMutation({ mutationFn: (project: Project) => api<void>(`/projects/${project.id}`, { method: "DELETE" }), onSuccess: () => { void refresh(); setDeleting(undefined); setSuccess("Project deleted."); }, onError: (cause) => { setSuccess(""); setError(cause.message); } });

  const projects = projectQuery.data || [];
  const searched = Boolean(q.trim());
  return <div className="page-wide">
    <PageHeader eyebrow="YOUR WORKSPACE" title="My projects" description="A home for everything you’re building right now." action={<Button onClick={() => { setEditing(undefined); setError(""); setFormOpen(true); }}><Plus size={16} />New project</Button>} />
    {error && <div className="mb-5"><ErrorPanel message={error} /></div>}
    {success && <div className="success-alert mb-5" role="status">{success}</div>}
    <div className="filter-bar"><div className="filter-search"><Search size={16} /><Input aria-label="Search projects" placeholder="Find a project…" value={q} onChange={(event) => { const next = event.target.value; setQ(next); setParams(next ? { q: next } : {}); }} /></div><div className="filter-control"><SlidersHorizontal size={15} /><span>Filter</span><Select aria-label="Filter by project status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="planning">Planning</option><option value="active">Active</option><option value="on_hold">On hold</option><option value="completed">Completed</option><option value="archived">Archived</option></Select></div><label className="sort-control"><span>Sort by</span><Select aria-label="Sort projects" value={sort} onChange={(event) => setSort(event.target.value)}><option value="updated">Recently updated</option><option value="name">Name</option><option value="start_date">Start date</option></Select></label><span className="result-count">{projectQuery.data ? `${projects.length} ${projects.length === 1 ? "project" : "projects"}` : ""}</span></div>
    {projectQuery.isLoading ? <Loading label="Loading projects" /> : projectQuery.isError ? <ErrorPanel message={projectQuery.error.message} onRetry={() => void projectQuery.refetch()} /> : projects.length ? <div className="project-grid">{projects.map((project) => <ProjectCard key={project.id} project={project} onEdit={() => { setEditing(project); setError(""); }} onDelete={() => setDeleting(project)} onArchive={() => archiveMutation.mutate(project)} />)}</div> : <Card><EmptyState icon={searched ? <Search size={20} /> : <FolderKanban size={20} />} title={searched ? "No matching projects" : status !== "all" ? "Nothing in this filter" : "Your projects will feel at home here"} description={searched ? "Try another project name or clear your search." : status !== "all" ? "Choose another status to see more of your work." : "Start with one idea, a name, and a next step. You can add a description and stack whenever you’re ready."} action={searched || status !== "all" ? <Button variant="secondary" onClick={() => { setQ(""); setParams({}); setStatus("all"); }}>Clear filters</Button> : <Button onClick={() => setFormOpen(true)}><Plus size={16} />Create your first project</Button>} /></Card>}
    <ProjectFormDialog open={formOpen || Boolean(editing)} project={editing} onClose={() => { setFormOpen(false); setEditing(undefined); }} busy={createMutation.isPending || updateMutation.isPending} onSubmit={(value) => editing ? updateMutation.mutate({ id: editing.id, value }) : createMutation.mutate(value)} />
    <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(undefined)} onConfirm={() => deleting && deleteMutation.mutate(deleting)} busy={deleteMutation.isPending} title="Delete this project?" description={`“${deleting?.name}” and its tasks will be permanently deleted. This cannot be undone.`} />
  </div>;
}
