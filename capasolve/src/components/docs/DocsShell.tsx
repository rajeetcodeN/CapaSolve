import React, { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  Factory,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeProvider } from "@/components/ThemeProvider";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DOC_GROUPS, getPrevNextSlugs } from "@/docs/navigation";
import { getDocPage } from "@/docs";
import { DocsArticleRenderer } from "./DocsRenderer";
import { DocsSearchDialog } from "./DocsSearchDialog";

export function DocsPageView({ slug }: { slug: string }) {
  const page = getDocPage(slug);
  const [activeSectionId, setActiveSectionId] = useState<string>("");

  useEffect(() => {
    const current = getDocPage(slug);
    if (!current) return;
    const sections = current.sections.filter((s) => s.id !== "in-30-seconds");
    setActiveSectionId(sections[0]?.id ?? "");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSectionId(entry.target.id);
          }
        }
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0.05 },
    );

    for (const sec of sections) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [slug]);

  const tocSections = page ? page.sections.filter((s) => s.id !== "in-30-seconds") : [];

  if (!page) {
    return (
      <div className="py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-foreground">Documentation page not found</h1>
        <p className="text-sm text-muted-foreground">
          The page <code className="font-mono">{slug}</code> does not exist in the CapaSolve docs.
        </p>
        <Button asChild size="sm">
          <Link to="/documentation">Return to Platform Overview</Link>
        </Button>
      </div>
    );
  }

  const { prev, next } = getPrevNextSlugs(page.slug);

  return (
    <div className="flex gap-10">
      {/* Main Article Column */}
      <article id="doc-article" className="min-w-0 flex-1 max-w-3xl pb-16 space-y-8 text-left">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link to="/documentation" className="hover:text-foreground transition-colors">
            Documentation
          </Link>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span>{page.groupTitle}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <span className="text-foreground font-medium">{page.title}</span>
        </nav>

        {/* Title & Metadata */}
        <header className="space-y-3 border-b border-border/60 pb-6">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted-foreground">
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold">
              {page.groupTitle}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" /> {page.readTimeMin} min read
            </span>
            <span>· Updated {page.updatedAt}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground">
            {page.title}
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            {page.summary}
          </p>
        </header>

        {/* Sections */}
        <DocsArticleRenderer page={page} />

        {/* Previous / Next Pager */}
        <nav
          aria-label="Previous and next pages"
          className="pt-8 border-t border-border/60 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {prev ? (
            <Link
              to="/documentation/$slug"
              params={{ slug: prev.slug }}
              className="group rounded-xl border border-border/80 bg-card p-4 hover:border-primary/50 hover:bg-muted/30 transition-all flex flex-col gap-1"
            >
              <span className="text-[11px] font-mono text-muted-foreground inline-flex items-center gap-1">
                <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                Previous · {prev.groupTitle}
              </span>
              <span className="text-sm font-bold text-foreground">{prev.title}</span>
            </Link>
          ) : (
            <div />
          )}
          {next ? (
            <Link
              to="/documentation/$slug"
              params={{ slug: next.slug }}
              className="group rounded-xl border border-border/80 bg-card p-4 hover:border-primary/50 hover:bg-muted/30 transition-all flex flex-col items-end text-right gap-1"
            >
              <span className="text-[11px] font-mono text-muted-foreground inline-flex items-center gap-1">
                Next · {next.groupTitle}
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="text-sm font-bold text-foreground">{next.title}</span>
            </Link>
          ) : (
            <div />
          )}
        </nav>

        <footer className="pt-4 border-t border-border/40 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>&copy; {new Date().getFullYear()} Digital Biz Tech · CapaSolve</span>
          <div className="flex items-center gap-4">
            <Link to="/api-reference" className="hover:text-foreground transition-colors">
              API Reference
            </Link>
            <Link to="/support" className="hover:text-foreground transition-colors">
              Contact support
            </Link>
          </div>
        </footer>
      </article>

      {/* Right Sticky On-This-Page TOC */}
      {tocSections.length > 0 && (
        <aside className="hidden xl:block w-56 shrink-0">
          <div className="sticky top-24 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-border/70">
              <span className="w-1.5 h-3.5 rounded-full bg-primary" />
              <h3 className="text-xs font-bold uppercase tracking-wider font-mono text-foreground">
                On this page
              </h3>
            </div>
            <ul className="space-y-1 border-l-2 border-border/60">
              {tocSections.map((sec) => {
                const isActive = activeSectionId === sec.id;
                return (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        setActiveSectionId(sec.id);
                        document.getElementById(sec.id)?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className={cn(
                        "-ml-[2px] block border-l-2 pl-3 py-1.5 text-[12.5px] leading-snug rounded-r-md transition-colors",
                        isActive
                          ? "border-primary text-foreground font-semibold bg-primary/5"
                          : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40",
                      )}
                    >
                      {sec.title}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      )}
    </div>
  );
}

export function DocsShell({
  activeSlug,
  children,
}: {
  activeSlug: string;
  children: React.ReactNode;
}) {
  const { theme, setTheme } = useAppStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const sidebarNav = (
    <nav aria-label="Documentation pages" className="space-y-6">
      {DOC_GROUPS.map((group) => (
        <div key={group.id} className="space-y-1.5">
          <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground font-mono">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.pages.map((p) => {
              const isActive = activeSlug === p.slug;
              return (
                <li key={p.slug}>
                  <Link
                    to="/documentation/$slug"
                    params={{ slug: p.slug }}
                    onClick={() => setMobileNavOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "block px-2.5 py-1.5 rounded-lg text-[13px] transition-colors",
                      isActive
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60",
                    )}
                  >
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <ThemeProvider>
      <DocsSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        {/* Sticky Docs Header */}
        <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
          <div className="mx-auto max-w-[1440px] h-14 px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(!mobileNavOpen)}
                aria-label="Toggle documentation menu"
                className="lg:hidden p-1.5 rounded-lg border border-border/70 hover:bg-muted cursor-pointer"
              >
                {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
              <Link
                to="/"
                className="flex items-center gap-2 font-bold text-base tracking-tight hover:opacity-90 shrink-0"
              >
                <Factory className="h-5 w-5 text-primary" />
                <span>CapaSolve</span>
              </Link>
              <span className="text-border hidden sm:inline">/</span>
              <Link
                to="/documentation"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-muted text-foreground"
              >
                <BookOpen className="h-3 w-3 text-primary" />
                Engineering Docs
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="h-8 px-2.5 sm:w-64 rounded-lg border border-border/80 bg-muted/40 hover:bg-muted text-xs text-muted-foreground flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Search docs, entities, errors...</span>
                  <span className="sm:hidden">Search</span>
                </span>
                <kbd className="hidden sm:inline-flex px-1.5 py-0.2 rounded border border-border bg-background text-[10px] font-mono">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="h-8 w-8 rounded-lg border border-border/70 hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title="Toggle Dark/Light Mode"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-500" />
                )}
              </button>

              <Button
                asChild
                variant="outline"
                size="sm"
                className="hidden md:inline-flex h-8 text-xs"
              >
                <Link to="/api-reference">API Reference</Link>
              </Button>

              <Button asChild size="sm" className="h-8 text-xs">
                <Link to="/dashboard">Open App</Link>
              </Button>
            </div>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden fixed inset-0 top-14 z-30 bg-background/95 backdrop-blur-md overflow-y-auto p-5 border-b border-border">
            {sidebarNav}
          </div>
        )}

        {/* 3-Column Docs Shell */}
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 pt-8 flex-1 flex gap-8">
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2 pb-8">
              {sidebarNav}
            </div>
          </aside>

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </ThemeProvider>
  );
}
