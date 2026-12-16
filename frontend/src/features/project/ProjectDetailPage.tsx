import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity as ActivityIcon, ArrowLeft, CalendarDays, GitBranch, Layers, ListTodo, Plus, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../lib/api";
import type { Activity, Project, Task, TaskStatus } from "../../lib/types";
import { formatDate, getTechColor } from "../../lib/format";
import { TaskRow } from "../tasks/TaskRow";
import { TaskFormDialog } from "../tasks/TaskFormDialog";
import { ProjectFormDialog } from "./ProjectFormDialog";
import { StatusBadge } from "../../components/StatusBadge";
import { Button, Card, CopyButton, EmptyState, ErrorPanel, Loading } from "../../components/ui";
import { ActivityRow } from "../../components/ActivityRow";
import { ConfirmDialog } from "../../components/ConfirmDialog";

export function ProjectDetailPage() {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"all" | "tasks" | "activity">("all");
  const [editOpen, setEditOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task>();
  const [deletingTask, setDeletingTask] = useState<Task>();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const projectQuery = useQuery({ queryKey: ["project", projectId], queryFn: () => api<Project>(`/projects/${projectId}`) });
  const tasksQuery = useQuery({ queryKey: ["tasks", "project", projectId], queryFn: () => api<Task[]>(`/tasks?project_id=${projectId}`) });
  const activityQuery = useQuery({ queryKey: ["activity", "project", projectId], queryFn: () => api<{ items: Activity[] }>(`/activity?limit=20&project_id=${projectId}`) });

  const refresh = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["project", projectId] }),
    queryClient.invalidateQueries({ queryKey: ["projects"] }),
    queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["activity"] }),
  ]);

  const updateProject = useMutation({
    mutationFn: (value: Record<string, unknown>) => api<Project>(`/projects/${projectId}`, { method: "PATCH", body: JSON.stringify(value) }),
    onSuccess: () => { void refresh(); setEditOpen(false); setSuccess("Project updated."); },
    onError: (cause) => setError(cause.message),
  });
  const archive = useMutation({
    mutationFn: () => api<Project>(`/projects/${projectId}/archive`, { method: "POST" }),
    onSuccess: (value) => { void refresh(); setError(""); setSuccess(value.status === "archived" ? "Project archived." : "Project restored."); },
    onError: (cause) => setError(cause.message),
  });
  const removeProject = useMutation({
    mutationFn: () => api<void>(`/projects/${projectId}`, { method: "DELETE" }),
    onSuccess: () => { void refresh(); navigate("/projects"); },
    onError: (cause) => setError(cause.message),
  });
  const createTask = useMutation({
    mutationFn: (value: Record<string, unknown>) => api<Task>("/tasks", { method: "POST", body: JSON.stringify(value) }),
    onSuccess: () => { void refresh(); setTaskOpen(false); setSuccess("Task created."); },
    onError: (cause) => setError(cause.message),
  });
  const updateTask = useMutation({
    mutationFn: ({ task, value }: { task: Task; value: Record<string, unknown> }) => api<Task>(`/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(value) }),
    onSuccess: (_task, variables) => {
      void refresh();
      setEditingTask(undefined);
      setSuccess(variables.value.status === "done" && variables.task.status !== "done" ? "Task completed." : "Task updated.");
    },
    onError: (cause) => setError(cause.message),
  });
  const deleteTask = useMutation({
    mutationFn: (task: Task) => api<void>(`/tasks/${task.id}`, { method: "DELETE" }),
    onSuccess: () => { void refresh(); setDeletingTask(undefined); setSuccess("Task deleted."); },
    onError: (cause) => setError(cause.message),
  });

  if (projectQuery.isLoading || tasksQuery.isLoading) return <div className="page-wide"><Loading label="Loading project" /></div>;
  if (projectQuery.isError) {
    return (
      <div className="page-wide">
        <ErrorPanel message={projectQuery.error.message} onRetry={() => void projectQuery.refetch()} />
        <Link to="/projects" className="back-link mt-4"><ArrowLeft size={15} />Back to projects</Link>
      </div>
    );
  }
  if (!projectQuery.data) return <div className="page-wide"><Loading label="Loading project" /></div>;
  if (tasksQuery.isError) {
    return (
      <div className="page-wide">
        <ErrorPanel message={tasksQuery.error.message} onRetry={() => void tasksQuery.refetch()} />
        <Link to="/projects" className="back-link mt-4"><ArrowLeft size={15} />Back to projects</Link>
      </div>
    );
  }

  const project = projectQuery.data;
  const tasks = tasksQuery.data || [];
  const activityItems = activityQuery.data?.items || [];
  const done = tasks.filter((task) => task.status === "done").length;

  function changeTaskStatus(task: Task, status: TaskStatus) {
    updateTask.mutate({ task, value: { status } });
  }

  return (
    <div className="page-wide project-detail-page">
      <Link to="/projects" className="back-link detail-back"><ArrowLeft size={14} />All projects</Link>
      {error && <div className="mb-4"><ErrorPanel message={error} /></div>}
      {success && <div className="success-alert mb-4" role="status">{success}</div>}

      <div className="detail-heading">
        <div>
          <div className="detail-title-row">
            <h1>{project.name}</h1>
            <StatusBadge status={project.status} />
          </div>
          <p>{project.description || "No description provided for this project."}</p>
          <div className="detail-meta">
            <span><CalendarDays size={13} />Started {formatDate(project.start_date)}</span>
            <span>Target {formatDate(project.target_date)}</span>
            {project.repository_url && (
              <span className="inline-flex items-center gap-2">
                <a href={project.repository_url} target="_blank" rel="noreferrer"><GitBranch size={13} />Open repository</a>
                <CopyButton value={project.repository_url} label="Copy URL" />
              </span>
            )}
          </div>
        </div>
        <div className="detail-actions">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>Edit project</Button>
          <Button variant="secondary" onClick={() => archive.mutate()}>{project.status === "archived" ? "Restore" : "Archive"}</Button>
          <Button aria-label="Delete project" variant="danger" size="icon" onClick={() => setDeleteOpen(true)}><Trash2 size={15} /></Button>
        </div>
      </div>

      <div className="repo-tabs" role="tablist" aria-label="Project sections">
        <button type="button" role="tab" aria-selected={tab === "all"} className={`repo-tab ${tab === "all" ? "repo-tab-active" : ""}`} onClick={() => setTab("all")}>
          <Layers size={14} />Overview
        </button>
        <button type="button" role="tab" aria-selected={tab === "tasks"} className={`repo-tab ${tab === "tasks" ? "repo-tab-active" : ""}`} onClick={() => setTab("tasks")}>
          <ListTodo size={14} />Tasks <span className="heading-count">{tasks.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "activity"} className={`repo-tab ${tab === "activity" ? "repo-tab-active" : ""}`} onClick={() => setTab("activity")}>
          <ActivityIcon size={14} />Activity <span className="heading-count">{activityItems.length}</span>
        </button>
      </div>

      <div className="detail-layout">
        <div>
          {(tab === "all" || tab === "tasks") && (
            <section className="detail-tasks">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">WORK ITEMS</p>
                  <h2>Tasks <span className="heading-count">{tasks.length}</span></h2>
                </div>
                <Button onClick={() => { setEditingTask(undefined); setTaskOpen(true); }}><Plus size={15} />Add task</Button>
              </div>
              {tasks.length ? (
                <Card className="task-list">
                  <div className="task-list-header">
                    <span>{tasks.length - done} open · {done} completed</span>
                    <span>{Math.round((done / tasks.length) * 100)}% complete</span>
                  </div>
                  {tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      projects={[project]}
                      onEdit={() => setEditingTask(task)}
                      onDelete={() => setDeletingTask(task)}
                      onComplete={() => changeTaskStatus(task, task.status === "done" ? "todo" : "done")}
                      onStatusChange={(nextStatus) => changeTaskStatus(task, nextStatus)}
                    />
                  ))}
                </Card>
              ) : (
                <Card>
                  <EmptyState
                    icon={<ListTodo size={19} />}
                    title="No project tasks yet"
                    description="Add the next concrete step for this project."
                    action={<Button onClick={() => setTaskOpen(true)}><Plus size={15} />Add task</Button>}
                  />
                </Card>
              )}
            </section>
          )}

          {(tab === "all" || tab === "activity") && (
            <section className="project-activity" style={tab === "activity" ? { marginTop: 0 } : undefined}>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">HISTORY</p>
                  <h2><ActivityIcon size={15} /> Recent activity</h2>
                </div>
                <Link to={`/activity?project_id=${project.id}`} className="section-link">View timeline</Link>
              </div>
              {activityQuery.isLoading ? (
                <Loading label="Loading project activity" />
              ) : activityQuery.isError ? (
                <ErrorPanel message={activityQuery.error.message} onRetry={() => void activityQuery.refetch()} />
              ) : activityItems.length ? (
                <Card className="activity-card">{activityItems.map((item) => <ActivityRow key={item.id} activity={item} />)}</Card>
              ) : (
                <Card><EmptyState icon={<ActivityIcon size={19} />} title="No project activity yet" description="Changes to this project and its tasks will appear here." /></Card>
              )}
            </section>
          )}
        </div>

        <aside>
          <Card className="detail-about-card">
            <h3>About</h3>
            <p className="m-0 text-[13px] text-muted-foreground">{project.description || "No summary added yet."}</p>
            {tasks.length > 0 && (
              <div className="project-task-progress">
                <span>{done} of {tasks.length} tasks complete</span>
                <span className="progress-track"><span style={{ width: `${(done / tasks.length) * 100}%` }} /></span>
              </div>
            )}
            <div>
              <p className="eyebrow mb-2">Tech stack</p>
              {project.tech_stack.length ? (
                <div className="detail-stack">
                  {project.tech_stack.map((tech) => (
                    <span className="tech-chip" key={tech}>
                      <i className="lang-dot" style={{ background: getTechColor(tech) }} />
                      {tech}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="m-0 text-xs text-muted-foreground">None listed.</p>
              )}
            </div>
            <div className="grid gap-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
              <div className="flex justify-between"><span>Start date</span><span>{formatDate(project.start_date)}</span></div>
              <div className="flex justify-between"><span>Target date</span><span>{formatDate(project.target_date)}</span></div>
              <div className="flex justify-between"><span>Updated</span><span>{formatDate(project.updated_at)}</span></div>
            </div>
          </Card>
        </aside>
      </div>

      <ProjectFormDialog open={editOpen} project={project} onClose={() => setEditOpen(false)} busy={updateProject.isPending} onSubmit={(value) => updateProject.mutate(value)} />
      <TaskFormDialog
        open={taskOpen || Boolean(editingTask)}
        onClose={() => { setTaskOpen(false); setEditingTask(undefined); }}
        task={editingTask}
        projects={[project]}
        projectId={project.id}
        busy={createTask.isPending || updateTask.isPending}
        onSubmit={(value) => (editingTask ? updateTask.mutate({ task: editingTask, value }) : createTask.mutate({ ...value, project_id: project.id }))}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => removeProject.mutate()}
        busy={removeProject.isPending}
        title="Delete this project?"
        description={`“${project.name}” and its ${tasks.length} task${tasks.length === 1 ? "" : "s"} will be permanently deleted.`}
      />
      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(undefined)}
        onConfirm={() => deletingTask && deleteTask.mutate(deletingTask)}
        busy={deleteTask.isPending}
        title="Delete this task?"
        description={`“${deletingTask?.title}” will be permanently deleted.`}
      />
    </div>
  );
}
