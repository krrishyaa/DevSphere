import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Columns3, List, ListTodo, MoreHorizontal, Pencil, Plus, Search, SlidersHorizontal, Trash2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import type { Project, Task, TaskStatus } from "../../lib/types";
import { PriorityBadge } from "../../components/StatusBadge";
import { ActionMenu, Button, Card, EmptyState, ErrorPanel, Input, Loading, PageHeader, Select } from "../../components/ui";
import { TaskFormDialog } from "./TaskFormDialog";
import { TaskRow } from "./TaskRow";
import { ConfirmDialog } from "../../components/ConfirmDialog";

const STATUS_TABS: { value: string; label: string }[] = [
  { value: "all", label: "All" },
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Done" },
];

const BOARD_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "todo", label: "To do" },
  { status: "in_progress", label: "In progress" },
  { status: "blocked", label: "Blocked" },
  { status: "done", label: "Done" },
];

export function TasksPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [preset, setPreset] = useState("all");
  const [viewMode, setViewMode] = useState<"list" | "board">(() => (localStorage.getItem("devsphere-tasks-view") === "board" ? "board" : "list"));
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

  function switchView(next: "list" | "board") {
    setViewMode(next);
    localStorage.setItem("devsphere-tasks-view", next);
  }

  const projectQuery = useQuery({ queryKey: ["projects", "all"], queryFn: () => api<Project[]>("/projects?sort=name") });
  const taskQuery = useQuery({
    queryKey: ["tasks", q, status, priority, projectId],
    queryFn: () => api<Task[]>(`/tasks?q=${encodeURIComponent(q)}${status !== "all" ? `&status=${status}` : ""}${priority !== "all" ? `&priority=${priority}` : ""}${projectId !== "all" ? `&project_id=${projectId}` : ""}`),
  });
  const refresh = async () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["tasks"] }),
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["activity"] }),
  ]);
  const createMutation = useMutation({
    mutationFn: (value: Record<string, unknown>) => api<Task>("/tasks", { method: "POST", body: JSON.stringify(value) }),
    onSuccess: () => { void refresh(); setFormOpen(false); setNotice(""); setSuccess("Task created."); },
    onError: (error) => { setSuccess(""); setNotice(error.message); },
  });
  const updateMutation = useMutation({
    mutationFn: ({ task, value }: { task: Task; value: Record<string, unknown> }) => api<Task>(`/tasks/${task.id}`, { method: "PATCH", body: JSON.stringify(value) }),
    onSuccess: (_task, variables) => {
      void refresh();
      setEditing(undefined);
      setNotice("");
      setSuccess(variables.value.status === "done" && variables.task.status !== "done" ? "Task completed." : "Task updated.");
    },
    onError: (error) => { setSuccess(""); setNotice(error.message); },
  });
  const deleteMutation = useMutation({
    mutationFn: (task: Task) => api<void>(`/tasks/${task.id}`, { method: "DELETE" }),
    onSuccess: () => { void refresh(); setDeleting(undefined); setSuccess("Task deleted."); },
    onError: (error) => { setSuccess(""); setNotice(error.message); },
  });

  const tasks = taskQuery.data || [];
  const projects = projectQuery.data || [];
  const doneCount = tasks.filter((item) => item.status === "done").length;

  useEffect(() => {
    const targetId = params.get("task_id");
    if (!targetId || !taskQuery.data) return;
    const target = taskQuery.data.find((item) => item.id === targetId);
    if (target) setEditing(target);
    setParams((current) => { const next = new URLSearchParams(current); next.delete("task_id"); return next; }, { replace: true });
  }, [params, setParams, taskQuery.data]);

  function changeStatus(task: Task, nextStatus: TaskStatus) {
    updateMutation.mutate({ task, value: { status: nextStatus } });
  }

  return (
    <div className="page-wide">
      <PageHeader
        eyebrow="WORK ITEMS"
        title="Tasks"
        description="Track issues, next actions, and blockers across your projects."
        action={
          <>
            <div className="view-toggle" role="group" aria-label="Task layout">
              <button type="button" className={viewMode === "list" ? "view-toggle-active" : ""} onClick={() => switchView("list")} aria-pressed={viewMode === "list"}>
                <List size={14} />List
              </button>
              <button type="button" className={viewMode === "board" ? "view-toggle-active" : ""} onClick={() => switchView("board")} aria-pressed={viewMode === "board"}>
                <Columns3 size={14} />Board
              </button>
            </div>
            <Button onClick={() => { setEditing(undefined); setNotice(""); setFormOpen(true); }}>
              <Plus size={15} />New task
            </Button>
          </>
        }
      />

      {(notice || projectQuery.isError) && (
        <div className="mb-4">
          <ErrorPanel
            message={notice || `Projects could not be loaded: ${projectQuery.error?.message || "Unknown error."}`}
            onRetry={projectQuery.isError ? () => void projectQuery.refetch() : undefined}
          />
        </div>
      )}
      {success && <div className="success-alert mb-4" role="status">{success}</div>}

      <div className="status-tabs" role="tablist" aria-label="Task status tabs">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={status === tab.value}
            className={`status-tab ${status === tab.value ? "status-tab-active" : ""}`}
            onClick={() => {
              setStatus(tab.value);
              setPreset(tab.value === "all" ? "all" : tab.value);
            }}
          >
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <div className="task-presets">
        <span>Quick views</span>
        <Select
          aria-label="Task filter preset"
          value={preset}
          onChange={(event) => {
            const value = event.target.value;
            setPreset(value);
            setStatus(value === "high" ? "all" : value);
            setPriority(value === "high" ? "high" : "all");
          }}
        >
          <option value="all">All tasks</option>
          <option value="todo">To do</option>
          <option value="in_progress">In progress</option>
          <option value="blocked">Blocked</option>
          <option value="high">High priority</option>
        </Select>
      </div>

      <div className="filter-bar task-filter-bar">
        <div className="filter-search">
          <Search size={15} />
          <Input aria-label="Search tasks" placeholder="Search tasks…" value={q} onChange={(event) => setQ(event.target.value)} />
        </div>
        <div className="filter-control">
          <SlidersHorizontal size={14} />
          <span>Status</span>
          <Select aria-label="Filter tasks by status" value={status} onChange={(event) => { setStatus(event.target.value); setPreset("all"); }}>
            <option value="all">All statuses</option>
            <option value="todo">To do</option>
            <option value="in_progress">In progress</option>
            <option value="done">Done</option>
            <option value="blocked">Blocked</option>
          </Select>
        </div>
        <Select aria-label="Filter tasks by priority" value={priority} onChange={(event) => { setPriority(event.target.value); setPreset("all"); }}>
          <option value="all">All priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </Select>
        <Select aria-label="Filter tasks by project" value={projectId} onChange={(event) => setProjectId(event.target.value)}>
          <option value="all">All projects</option>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </Select>
        <span className="result-count">{taskQuery.data ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : ""}</span>
      </div>

      {taskQuery.isLoading || projectQuery.isLoading ? (
        <Loading label="Loading tasks" />
      ) : taskQuery.isError ? (
        <ErrorPanel message={taskQuery.error.message} onRetry={() => void taskQuery.refetch()} />
      ) : tasks.length ? (
        viewMode === "list" ? (
          <Card className="task-list">
            <div className="task-list-header">
              <span>{tasks.length - doneCount} open · {doneCount} closed</span>
              <span>Inline status updates save immediately</span>
            </div>
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                projects={projects}
                onEdit={() => { setEditing(task); setNotice(""); }}
                onDelete={() => setDeleting(task)}
                onComplete={() => changeStatus(task, task.status === "done" ? "todo" : "done")}
                onStatusChange={(next) => changeStatus(task, next)}
              />
            ))}
          </Card>
        ) : (
          <div className="task-board">
            {BOARD_COLUMNS.map((column) => {
              const columnTasks = tasks.filter((item) => item.status === column.status);
              return (
                <section className="board-column" key={column.status} aria-label={`${column.label} column`}>
                  <div className="board-column-header">
                    <span>{column.label}</span>
                    <span className="status-tab-count">{columnTasks.length}</span>
                  </div>
                  {columnTasks.length ? (
                    columnTasks.map((task) => {
                      const project = projects.find((item) => item.id === task.project_id);
                      return (
                        <article className="board-card" key={task.id}>
                          <div className="flex items-start justify-between gap-2">
                            <h4>{task.title}</h4>
                            <ActionMenu label={`Actions for ${task.title}`} trigger={<MoreHorizontal size={15} />}>
                              <button type="button" onClick={() => { setEditing(task); setNotice(""); }}><Pencil size={14} />Edit task</button>
                              <button type="button" className="menu-danger" onClick={() => setDeleting(task)}><Trash2 size={14} />Delete task</button>
                            </ActionMenu>
                          </div>
                          {task.description && <p>{task.description}</p>}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PriorityBadge priority={task.priority} />
                            {project && <span className="text-xs text-muted-foreground">{project.name}</span>}
                          </div>
                          <div className="board-card-footer">
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <CalendarDays size={12} />{task.due_date ? formatDate(task.due_date) : "No due date"}
                            </span>
                            <select
                              className="task-quick-status"
                              aria-label={`Move ${task.title}`}
                              value={task.status}
                              onChange={(event) => changeStatus(task, event.target.value as TaskStatus)}
                            >
                              <option value="todo">To do</option>
                              <option value="in_progress">In progress</option>
                              <option value="blocked">Blocked</option>
                              <option value="done">Done</option>
                            </select>
                          </div>
                        </article>
                      );
                    })
                  ) : (
                    <p className="py-6 text-center text-xs text-muted-foreground">No tasks</p>
                  )}
                </section>
              );
            })}
          </div>
        )
      ) : (
        <Card>
          <EmptyState
            icon={q || status !== "all" || priority !== "all" || projectId !== "all" ? <Search size={19} /> : <ListTodo size={19} />}
            title={q || status !== "all" || priority !== "all" || projectId !== "all" ? "No tasks match these filters" : "No tasks yet"}
            description={q || status !== "all" || priority !== "all" || projectId !== "all" ? "Adjust your search or filters to see other tasks." : "Create a task to capture your next action item."}
            action={
              q || status !== "all" || priority !== "all" || projectId !== "all" ? (
                <Button variant="secondary" onClick={() => { setQ(""); setStatus("all"); setPriority("all"); setProjectId("all"); setPreset("all"); }}>
                  Clear filters
                </Button>
              ) : (
                <Button onClick={() => setFormOpen(true)}><Plus size={15} />Create task</Button>
              )
            }
          />
        </Card>
      )}

      {tasks.length > 0 && (
        <div className="task-list-footer">
          <CheckCircle2 size={14} />Completed tasks stay visible for reference and reporting.
        </div>
      )}

      <TaskFormDialog
        open={formOpen || Boolean(editing)}
        onClose={() => { setFormOpen(false); setEditing(undefined); }}
        task={editing}
        projects={projects}
        onSubmit={(value) => (editing ? updateMutation.mutate({ task: editing, value }) : createMutation.mutate(value))}
        busy={createMutation.isPending || updateMutation.isPending}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(undefined)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting)}
        busy={deleteMutation.isPending}
        title="Delete this task?"
        description={`“${deleting?.title}” will be permanently deleted. This cannot be undone.`}
      />
    </div>
  );
}
