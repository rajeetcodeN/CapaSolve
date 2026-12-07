import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Search, FileText, Hash, ArrowRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DOC_SEARCH_INDEX, ALL_DOC_PAGES } from "@/docs";
import { cn } from "@/lib/utils";

export function DocsSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return ALL_DOC_PAGES.slice(0, 8).map((p) => ({
        slug: p.slug,
        title: p.title,
        groupTitle: p.groupTitle,
        snippet: p.summary,
        sectionId: undefined as string | undefined,
        sectionTitle: undefined as string | undefined,
      }));
    }
    const terms = q.split(/\s+/).filter(Boolean);
    return DOC_SEARCH_INDEX.filter((item) => terms.every((t) => item.searchText.includes(t))).slice(
      0,
      12,
    );
  }, [query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  const jumpTo = (slug: string, sectionId?: string) => {
    onOpenChange(false);
    setQuery("");
    navigate({
      to: "/documentation/$slug",
      params: { slug },
      hash: sectionId,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      const item = results[selectedIndex];
      jumpTo(item.slug, item.sectionId);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0 overflow-hidden gap-0">
        <DialogHeader className="sr-only">
          <DialogTitle>Search CapaSolve Documentation</DialogTitle>
          <DialogDescription>
            Search across all 20 documentation pages, entities, formulas, and error codes.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search docs, entities (OrderProcess, ScheduleSlot), API endpoints, or error codes..."
            className="border-0 shadow-none focus-visible:ring-0 px-0 h-8 text-sm"
          />
          <kbd className="hidden sm:inline-flex px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] font-mono text-muted-foreground">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              No documentation matches &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((hit, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={`${hit.slug}-${hit.sectionId || "root"}-${idx}`}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => jumpTo(hit.slug, hit.sectionId)}
                  className={cn(
                    "w-full text-left px-3 py-2.5 rounded-lg flex items-start justify-between gap-3 transition-colors cursor-pointer",
                    active ? "bg-primary/10 text-foreground" : "hover:bg-muted/60",
                  )}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {hit.sectionId ? (
                      <Hash className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    ) : (
                      <FileText className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">
                          {hit.sectionTitle ? `${hit.title} › ${hit.sectionTitle}` : hit.title}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground">
                          {hit.groupTitle}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">{hit.snippet}</p>
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-1" />
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
