import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CalendarDays, FolderKanban, GitBranch, LayoutGrid, List, MoreHorizontal, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate, getTechColor } from "../../lib/format";
import type { Project } from "../../lib/types";
import { ProjectCard } from "../../components/ProjectCard";
import { StatusBadge } from "../../components/StatusBadge";
import { ActionMenu, Button, Card, CopyButton, EmptyState, ErrorPanel, Input, Loading, PageHeader, Select } from "../../components/ui";
import { ProjectFormDialog } from "../project/ProjectFormDialog";
import { ConfirmDialog } from "../../components/ConfirmDialog";

export function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [q, setQ] = useState(params.get("q") || "");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("updated");
  const [viewMode, setViewMode] = useState<"grid" | "list">(() => (localStorage.getItem("devsphere-projects-view") === "list" ? "list" : "grid"));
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

  function switchView(next: "grid" | "list") {
    setViewMode(next);
    localStorage.setItem("devsphere-projects-view", next);
  }

  const projectQuery = useQuery({
    queryKey: ["projects", q, status, sort],
    queryFn: () => api<Project[]>(`/projects?q=${encodeURIComponent(q)}${status !== "all" ? `&status=${status}` : ""}&sort=${sort}`),
  });
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["projects"] }),
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["activity"] }),
  ]);
  const createMutation = useMutation({
    mutationFn: (value: Record<string, unknown>) => api<Project>("/projects", { method: "POST", body: JSON.stringify(value) }),
    onSuccess: () => { void refresh(); setFormOpen(false); setError(""); setSuccess("Project created."); },
    onError: (cause) => { setSuccess(""); setError(cause.message); },
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, value }: { id: string; value: Record<string, unknown> }) => api<Project>(`/projects/${id}`, { method: "PATCH", body: JSON.stringify(value) }),
    onSuccess: () => { void refresh(); setEditing(undefined); setError(""); setSuccess("Project updated."); },
    onError: (cause) => { setSuccess(""); setError(cause.message); },
  });
  const archiveMutation = useMutation({
    mutationFn: (project: Project) => api<Project>(`/projects/${project.id}/archive`, { method: "POST" }),
    onSuccess: (project) => { void refresh(); setSuccess(project.status === "archived" ? "Project archived." : "Project restored."); },
    onError: (cause) => { setSuccess(""); setError(cause.message); },
  });
  const deleteMutation = useMutation({
    mutationFn: (project: Project) => api<void>(`/projects/${project.id}`, { method: "DELETE" }),
    onSuccess: () => { void refresh(); setDeleting(undefined); setSuccess("Project deleted."); },
    onError: (cause) => { setSuccess(""); setError(cause.message); },
  });

  const projects = projectQuery.data || [];
  const searched = Boolean(q.trim());

  return (
    <div className="page-wide">
      <PageHeader
        eyebrow="REPOSITORIES & PROJECTS"
        title="My projects"
        description="Track active software projects, stacks, and target dates."
        action={
          <>
            <div className="view-toggle" role="group" aria-label="Project layout">
              <button type="button" className={viewMode === "grid" ? "view-toggle-active" : ""} onClick={() => switchView("grid")} aria-pressed={viewMode === "grid"}>
                <LayoutGrid size={14} />Cards
              </button>
              <button type="button" className={viewMode === "list" ? "view-toggle-active" : ""} onClick={() => switchView("list")} aria-pressed={viewMode === "list"}>
                <List size={14} />List
              </button>
            </div>
            <Button onClick={() => { setEditing(undefined); setError(""); setFormOpen(true); }}>
              <Plus size={15} />New project
            </Button>
          </>
        }
      />

      {error && <div className="mb-4"><ErrorPanel message={error} /></div>}
      {success && <div className="success-alert mb-4" role="status">{success}</div>}

      <div className="filter-bar">
        <div className="filter-search">
          <Search size={15} />
          <Input
            aria-label="Search projects"
            placeholder="Find a project…"
            value={q}
            onChange={(event) => {
              const next = event.target.value;
              setQ(next);
              setParams(next ? { q: next } : {});
            }}
          />
        </div>
        <div className="filter-control">
          <SlidersHorizontal size={14} />
          <span>Status</span>
          <Select aria-label="Filter by project status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="planning">Planning</option>
            <option value="active">Active</option>
            <option value="on_hold">On hold</option>
            <option value="completed">Completed</option>
            <option value="archived">Archived</option>
          </Select>
        </div>
        <label className="sort-control">
          <span>Sort</span>
          <Select aria-label="Sort projects" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="updated">Recently updated</option>
            <option value="name">Name</option>
            <option value="start_date">Start date</option>
          </Select>
        </label>
        <span className="result-count">{projectQuery.data ? `${projects.length} ${projects.length === 1 ? "project" : "projects"}` : ""}</span>
      </div>

      {projectQuery.isLoading ? (
        <Loading label="Loading projects" />
      ) : projectQuery.isError ? (
        <ErrorPanel message={projectQuery.error.message} onRetry={() => void projectQuery.refetch()} />
      ) : projects.length ? (
        viewMode === "grid" ? (
          <div className="project-grid">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                onEdit={() => { setEditing(project); setError(""); }}
                onDelete={() => setDeleting(project)}
                onArchive={() => archiveMutation.mutate(project)}
              />
            ))}
          </div>
        ) : (
          <Card className="project-list-table">
            {projects.map((project) => (
              <div className="project-list-row" key={project.id}>
                <div className="project-list-main">
                  <div className="project-list-title">
                    <Link to={`/projects/${project.id}`}>{project.name}</Link>
                    <StatusBadge status={project.status} />
                  </div>
                  {project.description && <p className="project-list-desc">{project.description}</p>}
                  <div className="project-list-meta">
                    {project.tech_stack.slice(0, 4).map((tech) => (
                      <span key={tech} className="inline-flex items-center gap-1.5">
                        <i className="lang-dot" style={{ background: getTechColor(tech) }} />
                        {tech}
                      </span>
                    ))}
                    <span className="inline-flex items-center gap-1"><CalendarDays size={12} />Target {formatDate(project.target_date)}</span>
                    {project.repository_url && (
                      <span className="inline-flex items-center gap-1.5">
                        <a href={project.repository_url} target="_blank" rel="noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                          <GitBranch size={12} />Repository
                        </a>
                        <CopyButton value={project.repository_url} label="Copy" />
                      </span>
                    )}
                    <span>Updated {formatDate(project.updated_at, { month: "short", day: "numeric", year: "numeric" })}</span>
                  </div>
                </div>
                <ActionMenu label={`Actions for ${project.name}`} trigger={<MoreHorizontal size={16} />}>
                  <button type="button" onClick={() => { setEditing(project); setError(""); }}><Pencil size={14} />Edit project</button>
                  <button type="button" onClick={() => archiveMutation.mutate(project)}><Archive size={14} />{project.status === "archived" ? "Restore project" : "Archive project"}</button>
                  <button type="button" className="menu-danger" onClick={() => setDeleting(project)}><Trash2 size={14} />Delete project</button>
                </ActionMenu>
              </div>
            ))}
          </Card>
        )
      ) : (
        <Card>
          <EmptyState
            icon={searched ? <Search size={19} /> : <FolderKanban size={19} />}
            title={searched ? "No matching projects" : status !== "all" ? "No projects with this status" : "No projects yet"}
            description={searched ? "Try a different keyword or clear the search filter." : status !== "all" ? "Select another status filter to view more projects." : "Create your first project to track tasks, dates, and linked code."}
            action={
              searched || status !== "all" ? (
                <Button variant="secondary" onClick={() => { setQ(""); setParams({}); setStatus("all"); }}>Clear filters</Button>
              ) : (
                <Button onClick={() => setFormOpen(true)}><Plus size={15} />Create project</Button>
              )
            }
          />
        </Card>
      )}

      <ProjectFormDialog
        open={formOpen || Boolean(editing)}
        project={editing}
        onClose={() => { setFormOpen(false); setEditing(undefined); }}
        busy={createMutation.isPending || updateMutation.isPending}
        onSubmit={(value) => (editing ? updateMutation.mutate({ id: editing.id, value }) : createMutation.mutate(value))}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(undefined)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting)}
        busy={deleteMutation.isPending}
        title="Delete this project?"
        description={`“${deleting?.name}” and its tasks will be permanently deleted. This cannot be undone.`}
      />
    </div>
  );
}
