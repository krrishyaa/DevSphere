import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, FileSearch, FolderKanban, ListTodo, PlugZap, Search as SearchIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import { Card, EmptyState, ErrorPanel, Loading, PageHeader } from "../../components/ui";

type SearchHit = {
  category: "project" | "task" | "repository" | "activity";
  id: string;
  title: string;
  preview: string;
  subtitle: string | null;
  url: string;
  updated_at: string | null;
};
type SearchResponse = { query: string; total: number; groups: { category: SearchHit["category"]; items: SearchHit[] }[] };

const categoryLabels = { project: "Projects", task: "Tasks", repository: "Repositories", activity: "Activity" };
const categoryIcons = { project: FolderKanban, task: ListTodo, repository: PlugZap, activity: Activity };

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [value, setValue] = useState(params.get("q") || "");
  const [query, setQuery] = useState(value.trim());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = value.trim();
      setQuery(next);
      setParams(next ? { q: next } : {}, { replace: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [value, setParams]);

  const results = useQuery({
    queryKey: ["search", query],
    queryFn: () => api<SearchResponse>(`/search?q=${encodeURIComponent(query)}`),
    enabled: query.length >= 2,
  });

  return (
    <div className="page-wide">
      <PageHeader eyebrow="WORKSPACE SEARCH" title="Search" description="Search across projects, tasks, linked repositories, and recorded activity." />
      <label className="search-page-input">
        <SearchIcon size={17} />
        <input
          autoFocus
          aria-label="Search your workspace"
          placeholder="Search by project, task, repository, or keyword…"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <kbd>⌘ K</kbd>
      </label>

      {query.length < 2 ? (
        <Card className="mt-5">
          <EmptyState icon={<FileSearch size={19} />} title="Start typing to search" description="Enter at least two characters to search across your workspace." />
        </Card>
      ) : results.isLoading ? (
        <Loading label="Searching workspace" />
      ) : results.isError ? (
        <ErrorPanel message={results.error.message} onRetry={() => void results.refetch()} />
      ) : results.data?.total ? (
        <div className="search-results" aria-live="polite">
          <p className="result-count">{results.data.total} result{results.data.total === 1 ? "" : "s"} for “{query}”</p>
          {results.data.groups.map((group) => {
            const Icon = categoryIcons[group.category];
            return (
              <section key={group.category} className="search-result-group">
                <h2><Icon size={15} />{categoryLabels[group.category]} <span>{group.items.length}</span></h2>
                <Card>
                  {group.items.map((hit) => (
                    <Link className="search-result" key={`${hit.category}-${hit.id}`} to={hit.url}>
                      <span className="search-result-copy">
                        <b>{hit.title}</b>
                        <span>{hit.preview}</span>
                      </span>
                      <span className="search-result-subtitle">{hit.subtitle}</span>
                    </Link>
                  ))}
                </Card>
              </section>
            );
          })}
        </div>
      ) : (
        <Card className="mt-5">
          <EmptyState icon={<SearchIcon size={19} />} title="No matches found" description={`Nothing in your workspace matched “${query}”.`} />
        </Card>
      )}
    </div>
  );
}
