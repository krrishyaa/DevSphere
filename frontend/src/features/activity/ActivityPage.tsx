import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Activity as ActivityIcon, Clock3 } from "lucide-react";
import { api } from "../../lib/api";
import type { Activity } from "../../lib/types";
import { ActivityRow } from "../../components/ActivityRow";
import { Button, Card, EmptyState, ErrorPanel, Loading, PageHeader } from "../../components/ui";

type ActivityPageData = { items: Activity[]; limit: number; offset: number };

export function ActivityPage() {
  const [params] = useSearchParams();
  const projectId = params.get("project_id");
  const activityId = params.get("activity_id");
  const [range, setRange] = useState("all");

  const feed = useInfiniteQuery({
    queryKey: ["activity", range, projectId, activityId],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      api<ActivityPageData>(
        `/activity?limit=30&offset=${pageParam}&period=${range}${projectId ? `&project_id=${projectId}` : ""}${activityId ? `&activity_id=${activityId}` : ""}`,
      ),
    getNextPageParam: (lastPage) => (lastPage.items.length === lastPage.limit ? lastPage.offset + lastPage.limit : undefined),
  });
  const items = feed.data?.pages.flatMap((page) => page.items) || [];

  return (
    <div className="page-wide">
      <PageHeader
        eyebrow="WORKSPACE LOG"
        title={projectId ? "Project activity" : "Activity"}
        description={activityId ? "Selected activity entry." : "Chronological log of project, task, and integration updates."}
        action={
          !activityId && (
            <label className="activity-filter">
              <span>Range</span>
              <select aria-label="Activity time range" value={range} onChange={(event) => setRange(event.target.value)}>
                <option value="all">All time</option>
                <option value="week">Past week</option>
                <option value="month">Past month</option>
              </select>
            </label>
          )
        }
      />

      {feed.isLoading ? (
        <Loading label="Loading activity" />
      ) : feed.isError ? (
        <ErrorPanel message={feed.error.message} onRetry={() => void feed.refetch()} />
      ) : items.length ? (
        <Card className="activity-feed">
          {items.map((item) => (
            <div id={`activity-${item.id}`} key={item.id}>
              <ActivityRow activity={item} />
            </div>
          ))}
          {feed.hasNextPage && (
            <div className="activity-load-more">
              <Button variant="secondary" onClick={() => void feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
                {feed.isFetchingNextPage ? "Loading…" : "Load earlier activity"}
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card>
          <EmptyState icon={<Clock3 size={19} />} title="No activity yet" description="Updates to your projects and tasks will appear here." />
        </Card>
      )}
      {items.length > 0 && <p className="activity-footnote"><ActivityIcon size={14} />Entries reflect recorded workspace changes.</p>}
    </div>
  );
}
