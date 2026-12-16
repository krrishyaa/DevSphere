import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Check, CheckCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { Button, Card, EmptyState, ErrorPanel, Loading, PageHeader } from "../../components/ui";

type Notice = {
  id: string;
  notification_type: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
};
type NotificationPageData = { items: Notice[]; limit: number; offset: number; unread_count: number };

export function NotificationsPage() {
  const client = useQueryClient();
  const [offset, setOffset] = useState(0);
  const query = useQuery({ queryKey: ["notification-history", offset], queryFn: () => api<NotificationPageData>(`/notifications?limit=30&offset=${offset}`) });
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["notification-history"] }), client.invalidateQueries({ queryKey: ["notifications"] })]);
  const markRead = useMutation({ mutationFn: (id: string) => api<Notice>(`/notifications/${id}/read`, { method: "POST" }), onSuccess: () => { void refresh(); } });
  const markAllRead = useMutation({ mutationFn: () => api<{ updated: number }>("/notifications/read-all", { method: "POST" }), onSuccess: () => { void refresh(); } });
  const data = query.data;

  return (
    <div className="page-wide notifications-page">
      <PageHeader
        eyebrow="INBOX"
        title="Notifications"
        description={data ? `${data.unread_count} unread · Notifications remain private to your account.` : "In-app reminders and workspace events."}
        action={
          <Button variant="secondary" disabled={!data?.unread_count || markAllRead.isPending} onClick={() => markAllRead.mutate()}>
            <CheckCheck size={15} />Mark all read
          </Button>
        }
      />

      {query.isLoading ? (
        <Loading label="Loading notifications" />
      ) : query.isError ? (
        <ErrorPanel message={query.error.message} onRetry={() => void query.refetch()} />
      ) : data?.items.length ? (
        <>
          <Card className="notification-history-list">
            {data.items.map((item) => {
              const href =
                item.entity_type === "project" && item.entity_id
                  ? `/projects/${item.entity_id}`
                  : item.entity_type === "task" && item.entity_id
                    ? `/tasks?task_id=${item.entity_id}`
                    : item.entity_type === "integration"
                      ? "/integrations"
                      : "/activity";
              return (
                <article className={`notification-history-item ${item.read_at ? "" : "notification-history-unread"}`} key={item.id}>
                  <span className="notification-history-icon"><Bell size={15} /></span>
                  <div className="notification-history-copy">
                    <div>
                      <b>{item.title}</b>
                      {!item.read_at && <span className="unread-label">Unread</span>}
                    </div>
                    <p>{item.message}</p>
                    <small>{new Date(item.created_at).toLocaleString()} · {item.notification_type.replaceAll("_", " ")}</small>
                  </div>
                  <div className="notification-history-actions">
                    <Link to={href}>Open <ChevronRight size={13} /></Link>
                    {!item.read_at && (
                      <Button size="sm" variant="ghost" disabled={markRead.isPending} onClick={() => markRead.mutate(item.id)}>
                        <Check size={14} />Mark read
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </Card>
          <div className="notification-pagination">
            <Button variant="secondary" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 30))}>
              <ChevronLeft size={14} />Newer
            </Button>
            <span>Showing {offset + 1}–{offset + data.items.length}</span>
            <Button variant="secondary" size="sm" disabled={data.items.length < data.limit} onClick={() => setOffset(offset + data.limit)}>
              Older<ChevronRight size={14} />
            </Button>
          </div>
        </>
      ) : (
        <Card>
          <EmptyState icon={<Bell size={19} />} title="No notifications yet" description="Task deadlines, project milestones, and integration events will appear here." />
        </Card>
      )}
    </div>
  );
}
