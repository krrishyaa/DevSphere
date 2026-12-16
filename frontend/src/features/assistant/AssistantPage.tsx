import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Check, History, ListChecks, Send, TrendingUp } from "lucide-react";
import { api } from "../../lib/api";
import type { Project, TaskPriority } from "../../lib/types";
import { Button, Card, ErrorPanel, Loading, PageHeader, Select, Textarea } from "../../components/ui";

type Conversation = { id: string; project_id: string | null; title: string; updated_at: string };
type Message = { id: string; role: "user" | "assistant"; content: string; created_at: string };
type Detail = Conversation & { messages: Message[] };
type Suggestion = { title: string; description: string | null; priority: TaskPriority };
type Suggestions = { suggestions: Suggestion[]; ai_generated: boolean };
type ChatResult = { conversation_id: string; answer: string; ai_generated: boolean };
type Insight = {
  project_id: string;
  analysis: string;
  generated_at: string;
  stalled: boolean;
  days_since_activity: number;
  overdue_tasks: number;
  blocked_tasks: number;
  completed_tasks_this_week: number;
  ai_generated: boolean;
};

export function AssistantPage() {
  const queryClient = useQueryClient();
  const [projectId, setProjectId] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [message, setMessage] = useState("");
  const [goal, setGoal] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [createNotice, setCreateNotice] = useState("");

  const projects = useQuery({ queryKey: ["projects", "assistant"], queryFn: () => api<Project[]>("/projects?sort=updated") });
  const integrationStatus = useQuery({
    queryKey: ["integrations"],
    queryFn: () => api<{ provider: string; configured: boolean; message: string | null }[]>("/integrations"),
  });
  const aiConfigured = integrationStatus.data?.find((item) => item.provider === "gemini")?.configured === true;
  const conversations = useQuery({ queryKey: ["assistant-conversations"], queryFn: () => api<Conversation[]>("/assistant/conversations") });
  const detail = useQuery({
    queryKey: ["assistant-conversation", conversationId],
    queryFn: () => api<Detail>(`/assistant/conversations/${conversationId}`),
    enabled: Boolean(conversationId),
  });

  const chat = useMutation({
    mutationFn: (input: { message: string; project_id: string; conversation_id?: string }) =>
      api<ChatResult>("/assistant/chat", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (result) => {
      setMessage("");
      setConversationId(result.conversation_id);
      void queryClient.invalidateQueries({ queryKey: ["assistant-conversations"] });
      void queryClient.invalidateQueries({ queryKey: ["assistant-conversation", result.conversation_id] });
    },
  });
  const suggest = useMutation({
    mutationFn: () => api<Suggestions>("/assistant/task-suggestions", { method: "POST", body: JSON.stringify({ project_id: projectId, goal }) }),
    onSuccess: (result) => {
      setSuggestions(result.suggestions);
      setSelected(result.suggestions.map((_, index) => index));
    },
  });
  const insights = useMutation({
    mutationFn: () => api<Insight>("/assistant/project-insights", { method: "POST", body: JSON.stringify({ project_id: projectId }) }),
  });
  const createSelected = useMutation({
    mutationFn: async () => {
      const created: number[] = [];
      for (const index of selected) {
        const suggestion = suggestions[index];
        try {
          await api("/tasks", {
            method: "POST",
            body: JSON.stringify({
              project_id: projectId,
              title: suggestion.title,
              description: suggestion.description,
              priority: suggestion.priority,
            }),
          });
          created.push(index);
        } catch (cause) {
          const error = cause instanceof Error ? cause : new Error("Some tasks could not be added.");
          Object.assign(error, { createdIndices: created });
          throw error;
        }
      }
      return created;
    },
    onSuccess: () => {
      setSuggestions([]);
      setSelected([]);
      setGoal("");
      setCreateNotice("Selected tasks were added to your project.");
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (cause) => {
      const createdIndices = (cause as Error & { createdIndices?: number[] }).createdIndices || [];
      if (createdIndices.length) {
        setSelected((current) => current.filter((index) => !createdIndices.includes(index)));
        setCreateNotice(`${createdIndices.length} task${createdIndices.length === 1 ? " was" : "s were"} added. The remaining selected suggestions are still available to retry.`);
      } else {
        setCreateNotice("");
      }
    },
  });

  function submitMessage(event: FormEvent) {
    event.preventDefault();
    if (message.trim() && projectId) chat.mutate({ message: message.trim(), project_id: projectId, conversation_id: conversationId || undefined });
  }
  function submitGoal(event: FormEvent) {
    event.preventDefault();
    if (goal.trim() && projectId) suggest.mutate();
  }

  const error = chat.error || suggest.error || createSelected.error;

  return (
    <div className="page-wide assistant-page">
      <PageHeader
        eyebrow="OPTIONAL GEMINI ASSISTANT"
        title="Project assistant"
        description="Ask questions grounded in your project and task records. Review AI output before saving tasks."
      />
      {projects.isError && <ErrorPanel message={projects.error.message} onRetry={() => void projects.refetch()} />}
      {integrationStatus.isError && (
        <div className="mb-4"><ErrorPanel message={`AI configuration status unavailable: ${integrationStatus.error.message}`} onRetry={() => void integrationStatus.refetch()} /></div>
      )}
      {integrationStatus.data && !aiConfigured && (
        <div className="assistant-disabled" role="status">
          <Bot size={16} />
          <span><b>Gemini is unconfigured.</b> Set GEMINI_API_KEY in backend/.env to enable AI requests. Project tasks and other workspace tools remain available.</span>
        </div>
      )}
      {error && <div className="mb-4"><ErrorPanel message={error.message} /></div>}

      {!projects.isLoading && projects.data?.length === 0 ? (
        <Card>
          <div className="assistant-empty">
            <Bot size={22} />
            <h2>Create a project to get started</h2>
            <p>Select an owned project as context before using the assistant.</p>
          </div>
        </Card>
      ) : (
        <>
          <div className="assistant-project-select">
            <label className="field-wrap">
              <span className="field-label">Project context</span>
              <Select value={projectId} onChange={(event) => { setProjectId(event.target.value); setConversationId(""); setSuggestions([]); }}>
                <option value="">Choose a project</option>
                {(projects.data || []).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </Select>
            </label>
            <span>Only this project’s data is sent to the configured provider.</span>
          </div>

          <div className="assistant-grid">
            <Card className="assistant-chat">
              <div className="assistant-panel-heading">
                <span><Bot size={16} /></span>
                <div>
                  <h2>Ask about your project</h2>
                  <p>Project context stays scoped to your account.</p>
                </div>
              </div>
              {conversationId && (
                <div className="assistant-history">
                  <label htmlFor="conversation-history"><History size={14} />Previous conversations</label>
                  <Select id="conversation-history" value={conversationId} onChange={(event) => setConversationId(event.target.value)}>
                    <option value={conversationId}>Current conversation</option>
                    {(conversations.data || [])
                      .filter((item) => item.id !== conversationId && (!projectId || item.project_id === projectId))
                      .map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </Select>
                  <Button size="sm" variant="ghost" onClick={() => setConversationId("")}>New chat</Button>
                </div>
              )}
              <div className="assistant-messages" aria-live="polite">
                {detail.isLoading ? (
                  <Loading label="Loading conversation" />
                ) : detail.data?.messages.length ? (
                  detail.data.messages.map((item) => (
                    <div className={`assistant-message assistant-message-${item.role}`} key={item.id}>
                      <small>{item.role === "assistant" ? "AI GENERATED RESPONSE" : "YOU"}</small>
                      <p>{item.content}</p>
                    </div>
                  ))
                ) : (
                  <div className="assistant-empty">
                    <Bot size={20} />
                    <h3>Ask about this project</h3>
                    <p>Request a status summary, identify blockers, or clarify next steps.</p>
                  </div>
                )}
              </div>
              <form className="assistant-compose" onSubmit={submitMessage}>
                <Textarea
                  aria-label="Message the project assistant"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Ask about project status, risks, or next steps…"
                  maxLength={3000}
                  disabled={!projectId || !aiConfigured || chat.isPending}
                />
                <Button disabled={!projectId || !aiConfigured || !message.trim() || chat.isPending}>
                  {chat.isPending ? "Thinking…" : <>Send <Send size={14} /></>}
                </Button>
              </form>
            </Card>

            <Card className="assistant-suggestions">
              <div className="assistant-panel-heading">
                <span><ListChecks size={16} /></span>
                <div>
                  <h2>Break down a goal</h2>
                  <p>Review suggestions before adding tasks.</p>
                </div>
              </div>
              <form className="suggestion-form" onSubmit={submitGoal}>
                <Textarea
                  aria-label="Project goal"
                  value={goal}
                  onChange={(event) => setGoal(event.target.value)}
                  placeholder="Describe what you want to accomplish…"
                  maxLength={2000}
                  disabled={!projectId || !aiConfigured || suggest.isPending}
                />
                <Button variant="secondary" disabled={!projectId || !aiConfigured || !goal.trim() || suggest.isPending}>
                  {suggest.isPending ? "Generating…" : "Generate suggestions"}
                </Button>
              </form>
              {suggestions.length > 0 && (
                <div className="suggestion-list">
                  <p className="ai-label">AI GENERATED · NOT SAVED</p>
                  {suggestions.map((item, index) => (
                    <label className="suggestion-item" key={`${index}-${item.title}`}>
                      <input
                        type="checkbox"
                        checked={selected.includes(index)}
                        onChange={(event) => setSelected(event.target.checked ? [...selected, index] : selected.filter((value) => value !== index))}
                      />
                      <span>
                        <b>{item.title}</b>
                        <small>{item.description || "No description"} · {item.priority} priority</small>
                      </span>
                    </label>
                  ))}
                  <Button className="w-full" disabled={!selected.length || createSelected.isPending} onClick={() => createSelected.mutate()}>
                    {createSelected.isPending ? "Adding selected tasks…" : <><Check size={14} />Add {selected.length} selected task{selected.length === 1 ? "" : "s"}</>}
                  </Button>
                </div>
              )}
              {createNotice && <p className="save-confirmation mt-3" role="status">{createNotice}</p>}
            </Card>
          </div>
        </>
      )}

      {projectId && aiConfigured && (
        <Card className="assistant-insight">
          <div className="assistant-panel-heading">
            <span><TrendingUp size={16} /></span>
            <div>
              <h2>Weekly project insight</h2>
              <p>Uses saved task records and the past seven days of activity. Stalled status is flagged after 14 days without recorded activity.</p>
            </div>
            <Button variant="secondary" disabled={insights.isPending} onClick={() => insights.mutate()}>
              {insights.isPending ? "Analyzing…" : "Generate insight"}
            </Button>
          </div>
          {insights.isError && <div className="mt-4"><ErrorPanel message={insights.error.message} /></div>}
          {insights.data && (
            <div className="insight-result">
              <p className="ai-label">AI GENERATED · {new Date(insights.data.generated_at).toLocaleString()}</p>
              <div className="insight-facts">
                <span><b>{insights.data.completed_tasks_this_week}</b> completed this week</span>
                <span><b>{insights.data.overdue_tasks}</b> overdue</span>
                <span><b>{insights.data.blocked_tasks}</b> blocked</span>
                <span><b>{insights.data.days_since_activity}</b> days since activity</span>
                <strong>{insights.data.stalled ? "Potentially stalled" : "Activity detected"}</strong>
              </div>
              <p className="insight-analysis">{insights.data.analysis}</p>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
