import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Activity as ActivityIcon, Clock3 } from "lucide-react";
import { api } from "../../lib/api";
import type { Activity } from "../../lib/types";
import { ActivityRow } from "../../components/ActivityRow";
import { Button, Card, EmptyState, ErrorPanel, Loading, PageHeader } from "../../components/ui";

type ActivityPageData = { items: Activity[]; limit: number; offset: number };

export function ActivityPage() {
  const [range, setRange] = useState("all");
  const feed = useInfiniteQuery({
    queryKey: ["activity", range],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api<ActivityPageData>(`/activity?limit=30&offset=${pageParam}&period=${range}`),
    getNextPageParam: (lastPage) => lastPage.items.length === lastPage.limit ? lastPage.offset + lastPage.limit : undefined,
  });
  const items = feed.data?.pages.flatMap((page) => page.items) || [];
  return <div className="page-wide">
    <PageHeader eyebrow="A RECORD OF YOUR MOMENTUM" title="Activity" description="A quiet timeline of the work you’ve moved forward." action={<label className="activity-filter"><span>Show</span><select aria-label="Activity time range" value={range} onChange={(event) => setRange(event.target.value)}><option value="all">Everything</option><option value="week">Past week</option><option value="month">Past month</option></select></label>} />
    {feed.isLoading ? <Loading label="Loading activity" /> : feed.isError ? <ErrorPanel message={feed.error.message} onRetry={() => void feed.refetch()} /> : items.length ? <Card className="activity-feed">{items.map((item) => <ActivityRow key={item.id} activity={item} />)}{feed.hasNextPage && <div className="activity-load-more"><Button variant="secondary" onClick={() => void feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>{feed.isFetchingNextPage ? "Loading…" : "Load earlier activity"}</Button></div>}</Card> : <Card><EmptyState icon={<Clock3 size={20} />} title="Your timeline is ready" description="As you update projects and tasks, those moments will be collected here." /></Card>}
    {items.length > 0 && <p className="activity-footnote"><ActivityIcon size={14} />Every entry comes from a real change in your workspace.</p>}
  </div>;
}
