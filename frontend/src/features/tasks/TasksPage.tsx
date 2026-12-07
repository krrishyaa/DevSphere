import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ListTodo, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import type { Project, Task } from "../../lib/types";
import { Button, Card, EmptyState, ErrorPanel, Input, Loading, PageHeader, Select } from "../../components/ui";
import { TaskFormDialog } from "./TaskFormDialog";
import { TaskRow } from "./TaskRow";
import { ConfirmDialog } from "../../components/ConfirmDialog";

export function TasksPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [preset, setPreset] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task>();
  const [deleting, setDeleting] = useState<Task>();
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => {
    if (params.get("new") !== "1") return;
    setEditing(undefined);
    setFormOpen(true);
    setParams((current) => { const next = new URLSearchParams(current); next.delete("new"); return next; }, { replace: true });
  }, [params, setParams]);
  const projectQuery = useQuery({ queryKey: ["projects", "all"], queryFn: () => api<Project[]>("/projects?sort=name") });
  const taskQuery = useQuery({ queryKey: ["tasks", q, status, priority, projectId], queryFn: () => api<Task[]>(`/tasks?q=${encodeURIComponent(q)}${status !== "all" ? `&status=${status}` : ""}${priority !== "all" ? `&priority=${priority}` : ""}${projectId !== "all" ? `&project_id=${projectId}` : ""}`) });
  const refresh = async () => Promise.all([queryClient.invalidateQueries({ queryKey: ["tasks"] }), queryClient.invalidateQueries({ queryKey: ["dashboard"] }), queryClient.invalidateQueries({ queryKey: ["activity"] })]);
  const createMutation = useMutation({ mutationFn: (value: Record<string, unknown>) => api<Task>("/tasks", { method: "POST", body: JSON.stringify(value) }), onSuccess: () => { void refresh(); setFormOpen(false); setNotice(""); setSuccess("Task created."); }, onError: (error) => { setSuccess(""); setNotice(error.message); } });
  const updateMutation = useMutation({ mutationFn: ({ task, value }: { task: Task; value: Record<string, unknown> }) => api<Task>(`/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(value) }), onSuccess: (_task, variables) => { void refresh(); setEditing(undefined); setNotice(""); setSuccess(variables.value.status === "done" && variables.task.status !== "done" ? "Task completed." : "Task updated."); }, onError: (error) => { setSuccess(""); setNotice(error.message); } });
  const deleteMutation = useMutation({ mutationFn: (task: Task) => api<void>(`/tasks/${task.id}`, { method: "DELETE" }), onSuccess: () => { void refresh(); setDeleting(undefined); setSuccess("Task deleted."); }, onError: (error) => { setSuccess(""); setNotice(error.message); } });
  const tasks = taskQuery.data || [];
  const projects = projectQuery.data || [];
  useEffect(() => {
    const targetId = params.get("task_id");
    if (!targetId || !taskQuery.data) return;
    const target = taskQuery.data.find((item) => item.id === targetId);
    if (target) setEditing(target);
    setParams((current) => { const next = new URLSearchParams(current); next.delete("task_id"); return next; }, { replace: true });
  }, [params, setParams, taskQuery.data]);

  function toggleDone(task: Task) {
    updateMutation.mutate({ task, value: { status: task.status === "done" ? "todo" : "done" } });
  }

  return <div className="page-wide">
    <PageHeader eyebrow="MAKE ROOM FOR DEEP WORK" title="Tasks" description="The small steps that move your projects forward." action={<Button onClick={() => { setEditing(undefined); setNotice(""); setFormOpen(true); }}><Plus size={16} />New task</Button>} />
    {(notice || projectQuery.isError) && <div className="mb-5"><ErrorPanel message={notice || `Projects could not be loaded: ${projectQuery.error?.message || "Unknown error."}`} onRetry={projectQuery.isError ? () => void projectQuery.refetch() : undefined} /></div>}
    {success && <div className="success-alert mb-5" role="status">{success}</div>}
    <div className="task-presets"><span>Quick views</span><Select aria-label="Task filter preset" value={preset} onChange={(event) => { const value = event.target.value; setPreset(value); setStatus(value === "high" ? "all" : value); setPriority(value === "high" ? "high" : "all"); }}><option value="all">All tasks</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="blocked">Blocked</option><option value="high">High priority</option></Select><span>Presets update the filters below.</span></div>
    <div className="filter-bar task-filter-bar"><div className="filter-search"><Search size={16} /><Input aria-label="Search tasks" placeholder="Find a task…" value={q} onChange={(event) => setQ(event.target.value)} /></div><div className="filter-control"><SlidersHorizontal size={15} /><span>Filter</span><Select aria-label="Filter tasks by status" value={status} onChange={(event) => { setStatus(event.target.value); setPreset("all"); }}><option value="all">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option><option value="blocked">Blocked</option></Select></div><Select aria-label="Filter tasks by priority" value={priority} onChange={(event) => { setPriority(event.target.value); setPreset("all"); }}><option value="all">All priorities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></Select><Select aria-label="Filter tasks by project" value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="all">All projects</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</Select><span className="result-count">{taskQuery.data ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : ""}</span></div>
    {taskQuery.isLoading || projectQuery.isLoading ? <Loading label="Loading your tasks" /> : taskQuery.isError ? <ErrorPanel message={taskQuery.error.message} onRetry={() => void taskQuery.refetch()} /> : tasks.length ? <Card className="task-list">{tasks.map((task) => <TaskRow key={task.id} task={task} projects={projects} onEdit={() => { setEditing(task); setNotice(""); }} onDelete={() => setDeleting(task)} onComplete={() => toggleDone(task)} />)}</Card> : <Card><EmptyState icon={q || status !== "all" || priority !== "all" || projectId !== "all" ? <Search size={20} /> : <ListTodo size={20} />} title={q || status !== "all" || priority !== "all" || projectId !== "all" ? "No tasks match these filters" : "A clear next step starts here"} description={q || status !== "all" || priority !== "all" || projectId !== "all" ? "Adjust the filters or search for something else." : "Add a task to capture your next step, then let progress build from there."} action={q || status !== "all" || priority !== "all" || projectId !== "all" ? <Button variant="secondary" onClick={() => { setQ(""); setStatus("all"); setPriority("all"); setProjectId("all"); }}>Clear filters</Button> : <Button onClick={() => setFormOpen(true)}><Plus size={16} />Create your first task</Button>} /></Card>}
    {tasks.length > 0 && <div className="task-list-footer"><CheckCircle2 size={14} />Completed tasks stay in your list, ready to revisit.</div>}
    <TaskFormDialog open={formOpen || Boolean(editing)} onClose={() => { setFormOpen(false); setEditing(undefined); }} task={editing} projects={projects} onSubmit={(value) => editing ? updateMutation.mutate({ task: editing, value }) : createMutation.mutate(value)} busy={createMutation.isPending || updateMutation.isPending} />
    <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(undefined)} onConfirm={() => deleting && deleteMutation.mutate(deleting)} busy={deleteMutation.isPending} title="Delete this task?" description={`“${deleting?.title}” will be permanently deleted. This cannot be undone.`} />
  </div>;
}
