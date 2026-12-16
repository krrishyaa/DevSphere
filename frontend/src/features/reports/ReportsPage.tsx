import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDownToLine, ClipboardList, FileBarChart, FileJson2, FileText, FolderDown } from "lucide-react";
import { Button, Card, ErrorPanel, Input, Loading, PageHeader, Select } from "../../components/ui";
import { api, downloadFile } from "../../lib/api";
import type { Project } from "../../lib/types";

type ExportResource = "projects" | "tasks" | "activity" | "analytics" | "project-report";

const resources: { value: ExportResource; label: string; description: string }[] = [
  { value: "projects", label: "Projects", description: "Project details, status, dates, and technology stacks." },
  { value: "tasks", label: "Tasks", description: "Task status, priorities, due dates, and project links." },
  { value: "activity", label: "Activity history", description: "Recorded workspace or project activity events." },
  { value: "analytics", label: "Analytics snapshot", description: "Current project/task counts and recorded trends." },
  { value: "project-report", label: "Project progress report", description: "A factual summary of one project and its tasks." },
];

export function ReportsPage() {
  const [resource, setResource] = useState<ExportResource>("projects");
  const [fileFormat, setFileFormat] = useState("json");
  const [projectId, setProjectId] = useState("");
  const [days, setDays] = useState("30");
  const [limit, setLimit] = useState("500");
  const [offset, setOffset] = useState("0");
  const [projectSearch, setProjectSearch] = useState("");
  const [debouncedProjectSearch, setDebouncedProjectSearch] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedProjectSearch(projectSearch.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [projectSearch]);

  const projects = useQuery({
    queryKey: ["projects", "reports", debouncedProjectSearch],
    queryFn: () => api<Project[]>(`/projects?sort=name${debouncedProjectSearch ? `&q=${encodeURIComponent(debouncedProjectSearch)}` : ""}`),
  });
  const exportMutation = useMutation({ mutationFn: downloadFile });
  const selected = resources.find((item) => item.value === resource) || resources[0];
  const needsProject = resource === "project-report";
  const canFilterProject = resource === "tasks" || resource === "activity" || resource === "analytics";

  function startExport() {
    const params = new URLSearchParams();
    if (resource === "project-report") {
      if (!projectId) return;
      params.set("format", fileFormat);
      exportMutation.mutate(`/exports/projects/${encodeURIComponent(projectId)}/report?${params.toString()}`);
      return;
    }
    if (resource === "analytics") {
      params.set("days", days);
      params.set("format", "json");
      if (projectId) params.set("project_id", projectId);
      params.set("grain", "day");
      exportMutation.mutate(`/exports/analytics?${params.toString()}`);
      return;
    }
    params.set("format", fileFormat);
    if (canFilterProject && projectId) params.set("project_id", projectId);
    if (resource === "activity" && days !== "all") params.set("days", days);
    params.set("limit", limit);
    params.set("offset", offset);
    exportMutation.mutate(`/exports/${resource}?${params.toString()}`);
  }

  if (projects.isLoading) return <div className="page-wide"><Loading label="Loading export options" /></div>;
  if (projects.isError) {
    return (
      <div className="page-wide">
        <PageHeader title="Reports & exports" description="Export your workspace data." />
        <ErrorPanel message={projects.error.message} onRetry={() => void projects.refetch()} />
      </div>
    );
  }

  return (
    <div className="page-wide reports-page">
      <PageHeader eyebrow="PORTABLE DATA" title="Reports & exports" description="Download owner-scoped workspace records or a project progress report." />
      <div className="reports-grid">
        <Card className="report-picker-card">
          <div className="report-card-heading">
            <span className="settings-heading-icon"><FolderDown size={16} /></span>
            <div>
              <h2>Export builder</h2>
              <p>Generated directly from your saved workspace records.</p>
            </div>
          </div>
          <div className="report-form-grid">
            <label className="field-wrap">
              <span className="field-label">Dataset</span>
              <Select
                value={resource}
                onChange={(event) => {
                  const next = event.target.value as ExportResource;
                  setResource(next);
                  setFileFormat(next === "project-report" ? "markdown" : "json");
                }}
              >
                {resources.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </label>
            {resource !== "analytics" && (
              <label className="field-wrap">
                <span className="field-label">Format</span>
                <Select value={fileFormat} onChange={(event) => setFileFormat(event.target.value)}>
                  {resource === "project-report" ? (
                    <>
                      <option value="markdown">Markdown report</option>
                      <option value="json">JSON report</option>
                    </>
                  ) : (
                    <>
                      <option value="json">JSON</option>
                      <option value="csv">CSV spreadsheet</option>
                    </>
                  )}
                </Select>
              </label>
            )}
            {(needsProject || canFilterProject) && (
              <>
                <label className="field-wrap">
                  <span className="field-label">Find a project</span>
                  <Input type="search" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Filter project names" />
                </label>
                <label className="field-wrap">
                  <span className="field-label">Project {needsProject ? "(required)" : "filter"}</span>
                  <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                    <option value="">{needsProject ? "Choose a project" : "All projects"}</option>
                    {projects.data?.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                  </Select>
                </label>
              </>
            )}
            {(resource === "analytics" || resource === "activity") && (
              <label className="field-wrap">
                <span className="field-label">Date range</span>
                <Select value={days} onChange={(event) => setDays(event.target.value)}>
                  {resource === "activity" && <option value="all">All recorded activity</option>}
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                </Select>
              </label>
            )}
            {["projects", "tasks", "activity"].includes(resource) && (
              <>
                <label className="field-wrap">
                  <span className="field-label">Rows per file</span>
                  <Select value={limit} onChange={(event) => setLimit(event.target.value)}>
                    <option value="500">500 rows</option>
                    <option value="1000">1,000 rows</option>
                    <option value="2000">2,000 rows</option>
                  </Select>
                </label>
                <label className="field-wrap">
                  <span className="field-label">Start after row</span>
                  <Input
                    type="number"
                    min="0"
                    max="1000000"
                    step="1"
                    value={offset}
                    onChange={(event) => setOffset(String(Math.floor(Math.max(0, Math.min(1_000_000, Number(event.target.value) || 0)))))}
                  />
                  <span className="field-hint">Use the next offset to download another page.</span>
                </label>
              </>
            )}
          </div>
          <div className="report-selected-description"><FileText size={15} /><span>{selected.description}</span></div>
          <div className="report-action-row">
            <Button onClick={startExport} disabled={exportMutation.isPending || (needsProject && !projectId)}>
              <ArrowDownToLine size={15} />{exportMutation.isPending ? "Preparing export…" : "Download export"}
            </Button>
            <span className="report-page-limit">Large datasets use bounded pages of up to 2,000 rows.</span>
          </div>
          {exportMutation.isError && <div className="report-feedback report-feedback-error" role="alert">{exportMutation.error.message}</div>}
          {exportMutation.isSuccess && (
            <div className="report-feedback" role="status">
              Downloaded {exportMutation.data.filename}
              {exportMutation.data.total !== null ? ` · ${exportMutation.data.total} total records` : ""}
              {exportMutation.data.truncated ? ` · this page starts at row ${offset}; increase the offset for the next page` : ""}.
            </div>
          )}
          {projects.data?.length === 0 && needsProject && <p className="field-hint mt-2">Create a project before generating a project report.</p>}
        </Card>

        <Card className="report-info-card">
          <div className="report-card-heading">
            <span className="settings-heading-icon"><FileBarChart size={16} /></span>
            <div>
              <h2>Included formats</h2>
              <p>No estimated scores or fabricated activity.</p>
            </div>
          </div>
          <ul className="report-format-list">
            <li><FileJson2 size={15} /><span><b>Structured exports</b><small>Projects, tasks, activity, and selected analytics.</small></span></li>
            <li><ClipboardList size={15} /><span><b>Project report</b><small>Saved project fields, task totals, overdue work, and task details.</small></span></li>
            <li><ArrowDownToLine size={15} /><span><b>Safe CSV output</b><small>Cells that could trigger spreadsheet formulas are escaped.</small></span></li>
          </ul>
          <p className="report-privacy-note">Only records owned by your signed-in account are included. Each download is private and marked non-cacheable.</p>
        </Card>
      </div>
    </div>
  );
}
