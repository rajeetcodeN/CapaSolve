import React, { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  ChevronDown,
  Copy,
  Hash,
  Info,
  Lightbulb,
  AlertTriangle,
  Zap,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { DocBlock, DocPage, DocTabItem } from "@/docs/types";

/** Renders inline **bold**, `code`, and [link](/documentation/...) tokens safely. */
function renderInlineText(text: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-muted border border-border/60 font-mono text-[0.82em] text-foreground break-words"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (href.startsWith("/documentation/")) {
        const slug = href.replace(/^\/documentation\//, "");
        return (
          <Link
            key={idx}
            to="/documentation/$slug"
            params={{ slug }}
            className="text-primary font-medium underline underline-offset-4 hover:text-primary/80 transition-colors"
          >
            {label}
          </Link>
        );
      }
      if (href.startsWith("/")) {
        return (
          <Link
            key={idx}
            to={href as "/"}
            className="text-primary font-medium underline underline-offset-4 hover:text-primary/80 transition-colors"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-medium underline underline-offset-4 hover:text-primary/80 transition-colors"
        >
          {label}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlock({ code, language, title }: { code: string; language: string; title?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      toast.success("Copied snippet");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Unable to copy to clipboard");
    }
  };

  return (
    <div className="rounded-xl border border-border/80 bg-slate-950 text-slate-100 overflow-hidden shadow-xs">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 bg-slate-900/90 text-[11px] font-mono text-slate-400">
        <span>{title || language}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-slate-800 text-slate-300 transition-colors cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-4 text-xs leading-relaxed font-mono overflow-x-auto">{code}</pre>
    </div>
  );
}

function DocTabs({ tabs }: { tabs: DocTabItem[] }) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? "");
  const activeTab = tabs.find((t) => t.id === activeId) || tabs[0];

  if (!activeTab) return null;

  return (
    <div className="rounded-xl border border-border/80 bg-card overflow-hidden shadow-xs">
      <div
        role="tablist"
        aria-label="Entity schema tabs"
        className="flex flex-wrap gap-1 p-1.5 border-b border-border/70 bg-muted/40"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(tab.id)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer",
                isActive
                  ? "bg-background text-foreground shadow-xs border border-border/80"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/60",
              )}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={cn(
                    "text-[10px] font-mono px-1.5 py-0.2 rounded-full",
                    isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" className="p-4 sm:p-5 space-y-4">
        {activeTab.blocks.map((block, i) => (
          <BlockRenderer key={i} block={block} />
        ))}
      </div>
    </div>
  );
}

function BlockRenderer({ block }: { block: DocBlock }) {
  switch (block.type) {
    case "paragraph":
      return (
        <p className="text-[14.5px] leading-7 text-muted-foreground">
          {renderInlineText(block.text)}
        </p>
      );

    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag
          className={cn(
            "space-y-2 pl-5 text-[14px] leading-6 text-muted-foreground",
            block.ordered ? "list-decimal" : "list-disc",
          )}
        >
          {block.items.map((item, i) => (
            <li key={i} className="pl-1">
              {renderInlineText(item)}
            </li>
          ))}
        </ListTag>
      );
    }

    case "callout": {
      const styles = {
        summary: {
          wrap: "border-primary/25 bg-primary/[0.04] dark:bg-primary/10",
          icon: Zap,
          iconColor: "text-primary",
        },
        info: {
          wrap: "border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20",
          icon: Info,
          iconColor: "text-blue-600 dark:text-blue-400",
        },
        warning: {
          wrap: "border-amber-300 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/25",
          icon: AlertTriangle,
          iconColor: "text-amber-600 dark:text-amber-400",
        },
        tip: {
          wrap: "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20",
          icon: Lightbulb,
          iconColor: "text-emerald-600 dark:text-emerald-400",
        },
      }[block.variant];
      const Icon = styles.icon;

      return (
        <aside className={cn("rounded-xl border p-4 sm:p-5 space-y-2.5", styles.wrap)}>
          <div className="flex items-center gap-2 font-bold text-sm text-foreground">
            <Icon className={cn("h-4 w-4 shrink-0", styles.iconColor)} />
            <span>{block.title}</span>
          </div>
          {block.text && (
            <p className="text-[13.5px] leading-6 text-muted-foreground">
              {renderInlineText(block.text)}
            </p>
          )}
          {block.items && (
            <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] leading-6 text-muted-foreground">
              {block.items.map((item, idx) => (
                <li key={idx}>{renderInlineText(item)}</li>
              ))}
            </ul>
          )}
        </aside>
      );
    }

    case "table":
      return (
        <div className="space-y-1.5">
          {block.caption && (
            <div className="text-xs font-semibold text-foreground/90 font-mono">
              {block.caption}
            </div>
          )}
          <div className="overflow-x-auto rounded-xl border border-border/80 bg-card">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead className="bg-muted/60 border-b border-border/80">
                <tr>
                  {block.headers.map((h, i) => (
                    <th
                      key={i}
                      className="px-3.5 py-2.5 font-semibold text-foreground whitespace-nowrap"
                    >
                      {renderInlineText(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {block.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-muted/25 transition-colors align-top">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2.5 text-muted-foreground leading-relaxed"
                      >
                        {renderInlineText(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );

    case "tabs":
      return <DocTabs tabs={block.tabs} />;

    case "fold":
      return (
        <details
          open={block.defaultOpen}
          className="group rounded-xl border border-border/80 bg-muted/20 open:bg-card transition-colors"
        >
          <summary className="flex items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-foreground cursor-pointer list-none select-none">
            <span>{block.summary}</span>
            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180 shrink-0" />
          </summary>
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-border/50">
            {block.blocks.map((b, i) => (
              <BlockRenderer key={i} block={b} />
            ))}
          </div>
        </details>
      );

    case "code":
      return <CodeBlock code={block.code} language={block.language} title={block.title} />;

    case "formula":
      return (
        <div className="rounded-xl border border-border/80 bg-muted/25 p-4 space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-primary font-mono">
            {block.title}
          </div>
          <div className="p-3 rounded-lg bg-background border border-border/70 font-mono text-xs sm:text-sm text-foreground overflow-x-auto">
            {block.expression}
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            {renderInlineText(block.explanation)}
          </p>
          {block.variables && block.variables.length > 0 && (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
              {block.variables.map((v, i) => (
                <div
                  key={i}
                  className="flex items-start gap-2 bg-background/70 p-2 rounded-lg border border-border/50"
                >
                  <dt className="font-mono font-bold text-foreground shrink-0">{v.symbol}</dt>
                  <dd className="text-muted-foreground">{renderInlineText(v.meaning)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      );

    case "flow":
      return (
        <div className="rounded-xl border border-border/80 bg-card p-4 sm:p-5 space-y-3">
          {block.title && <h4 className="text-sm font-bold text-foreground">{block.title}</h4>}
          <ol className="space-y-3">
            {block.steps.map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-foreground">
                    {renderInlineText(step.label)}
                  </div>
                  <p className="text-[13px] text-muted-foreground leading-relaxed">
                    {renderInlineText(step.detail)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      );

    case "cards":
      return (
        <div
          className={cn(
            "grid grid-cols-1 gap-3",
            block.columns === 3 ? "md:grid-cols-3" : "sm:grid-cols-2",
          )}
        >
          {block.items.map((item, i) => {
            const inner = (
              <div className="h-full rounded-xl border border-border/80 bg-card p-4 hover:border-primary/50 hover:bg-muted/20 transition-all flex flex-col justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-foreground">{item.title}</span>
                    {item.badge && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {renderInlineText(item.description)}
                  </p>
                </div>
                {item.slug && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary pt-1">
                    Read guide <ArrowRight className="h-3 w-3" />
                  </span>
                )}
              </div>
            );

            return item.slug ? (
              <Link
                key={i}
                to="/documentation/$slug"
                params={{ slug: item.slug }}
                className="block h-full"
              >
                {inner}
              </Link>
            ) : (
              <div key={i}>{inner}</div>
            );
          })}
        </div>
      );
  }
}

export function DocsArticleRenderer({ page }: { page: DocPage }) {
  const copyAnchor = async (id: string, title: string) => {
    const url = `${window.location.origin}/documentation/${page.slug}#${id}`;
    window.history.replaceState(null, "", `#${id}`);
    try {
      await navigator.clipboard.writeText(url);
      toast.success(`Copied link to "${title}"`);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="space-y-8">
      {page.sections.map((section) => {
        const isIntro = section.id === "in-30-seconds";
        return (
          <section key={section.id} id={section.id} className="scroll-mt-24 space-y-4">
            {!isIntro && (
              <div className="group flex items-center gap-2 pt-2 border-t border-border/50">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  {section.title}
                </h2>
                <a
                  href={`#${section.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(section.id)?.scrollIntoView({ behavior: "smooth" });
                    void copyAnchor(section.id, section.title);
                  }}
                  aria-label={`Copy link to ${section.title}`}
                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded hover:bg-muted text-muted-foreground hover:text-primary transition-all"
                >
                  <Hash className="h-4 w-4" />
                </a>
              </div>
            )}
            <div className="space-y-4">
              {section.blocks.map((block, idx) => (
                <BlockRenderer key={idx} block={block} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
