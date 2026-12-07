import { DOC_GROUPS, ORDERED_SLUGS } from "./navigation";
import { gettingStartedPages } from "./pages/gettingStarted";
import { coreSchedulingPages } from "./pages/coreScheduling";
import { factoryIngestionPages } from "./pages/factoryIngestion";
import { planningShopFloorPages } from "./pages/planningShopFloor";
import { operationsApiPages } from "./pages/operationsApi";
import { referenceModelsPages } from "./pages/referenceModels";
import { referenceDiagnosticsPages } from "./pages/referenceDiagnostics";
import type { DocBlock, DocPage } from "./types";

const RAW_PAGES: DocPage[] = [
  ...gettingStartedPages,
  ...coreSchedulingPages,
  ...factoryIngestionPages,
  ...planningShopFloorPages,
  ...operationsApiPages,
  ...referenceModelsPages,
  ...referenceDiagnosticsPages,
];

const PAGE_MAP = new Map<string, DocPage>(RAW_PAGES.map((p) => [p.slug, p]));

export const ALL_DOC_PAGES: DocPage[] = ORDERED_SLUGS.map((slug) => {
  const page = PAGE_MAP.get(slug);
  if (!page) {
    throw new Error(`Missing documentation page definition for slug "${slug}".`);
  }
  return page;
});

export function getDocPage(slug: string): DocPage | undefined {
  return PAGE_MAP.get(slug);
}

export interface DocSearchHit {
  slug: string;
  title: string;
  groupTitle: string;
  sectionId?: string;
  sectionTitle?: string;
  snippet: string;
  searchText: string;
}

function extractBlockText(block: DocBlock): string {
  switch (block.type) {
    case "paragraph":
      return block.text;
    case "list":
      return block.items.join(" ");
    case "callout":
      return [block.title, block.text || "", ...(block.items || [])].join(" ");
    case "table":
      return [block.caption || "", ...block.headers, ...block.rows.flat()].join(" ");
    case "tabs":
      return block.tabs
        .map((t) => [t.label, ...t.blocks.map(extractBlockText)].join(" "))
        .join(" ");
    case "fold":
      return [block.summary, ...block.blocks.map(extractBlockText)].join(" ");
    case "code":
      return [block.title || "", block.code].join(" ");
    case "formula":
      return [block.title, block.expression, block.explanation].join(" ");
    case "flow":
      return [block.title || "", ...block.steps.map((s) => `${s.label} ${s.detail}`)].join(" ");
    case "cards":
      return block.items.map((c) => `${c.title} ${c.description}`).join(" ");
  }
}

export const DOC_SEARCH_INDEX: DocSearchHit[] = ALL_DOC_PAGES.flatMap((page) => {
  const pageEntry: DocSearchHit = {
    slug: page.slug,
    title: page.title,
    groupTitle: page.groupTitle,
    snippet: page.summary,
    searchText:
      `${page.title} ${page.groupTitle} ${page.summary} ${page.keywords.join(" ")}`.toLowerCase(),
  };

  const sectionEntries: DocSearchHit[] = page.sections
    .filter((s) => s.id !== "in-30-seconds")
    .map((sec) => {
      const text = sec.blocks
        .map(extractBlockText)
        .join(" ")
        .replace(/[`*_#]/g, "");
      return {
        slug: page.slug,
        title: page.title,
        groupTitle: page.groupTitle,
        sectionId: sec.id,
        sectionTitle: sec.title,
        snippet: text.slice(0, 140) + (text.length > 140 ? "..." : ""),
        searchText: `${page.title} ${sec.title} ${text} ${page.keywords.join(" ")}`.toLowerCase(),
      };
    });

  return [pageEntry, ...sectionEntries];
});

export { DOC_GROUPS, ORDERED_SLUGS };
