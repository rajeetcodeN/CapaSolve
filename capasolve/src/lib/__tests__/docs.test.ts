import { describe, it, expect } from "vitest";
import { ALL_DOC_PAGES, DOC_GROUPS, DOC_SEARCH_INDEX, getDocPage } from "@/docs";
import { getPrevNextSlugs, LEGACY_HASH_TO_SLUG } from "@/docs/navigation";
import { isPublicRoute } from "@/lib/auth-guard";
import type { DocBlock } from "@/docs/types";

function collectInternalDocSlugs(block: DocBlock): string[] {
  const found: string[] = [];
  const scanText = (t: string) => {
    for (const m of t.matchAll(/\/documentation\/([a-z0-9-]+)/g)) {
      found.push(m[1]);
    }
  };
  switch (block.type) {
    case "paragraph":
      scanText(block.text);
      break;
    case "list":
      block.items.forEach(scanText);
      break;
    case "callout":
      if (block.text) scanText(block.text);
      block.items?.forEach(scanText);
      break;
    case "table":
      block.rows.flat().forEach(scanText);
      break;
    case "tabs":
      block.tabs.forEach((t) => t.blocks.forEach((b) => found.push(...collectInternalDocSlugs(b))));
      break;
    case "fold":
      block.blocks.forEach((b) => found.push(...collectInternalDocSlugs(b)));
      break;
    case "cards":
      block.items.forEach((c) => {
        if (c.slug) found.push(c.slug);
      });
      break;
  }
  return found;
}

describe("CapaSolve 20-page Engineering Documentation", () => {
  it("exposes exactly 20 unique pages ordered across groups", () => {
    expect(ALL_DOC_PAGES).toHaveLength(20);
    const slugs = ALL_DOC_PAGES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(20);
    const groupCount = DOC_GROUPS.reduce((acc, g) => acc + g.pages.length, 0);
    expect(groupCount).toBe(20);
  });

  it("includes an In 30 seconds section and valid prev/next links on every page", () => {
    ALL_DOC_PAGES.forEach((page, idx) => {
      expect(page.sections[0]?.id).toBe("in-30-seconds");
      expect(page.sections.length).toBeGreaterThanOrEqual(2);

      const { prev, next } = getPrevNextSlugs(page.slug);
      if (idx === 0) expect(prev).toBeNull();
      else expect(prev?.slug).toBe(ALL_DOC_PAGES[idx - 1].slug);

      if (idx === ALL_DOC_PAGES.length - 1) expect(next).toBeNull();
      else expect(next?.slug).toBe(ALL_DOC_PAGES[idx + 1].slug);
    });
  });

  it("resolves every legacy hash and internal cross-link to a real doc slug", () => {
    for (const target of Object.values(LEGACY_HASH_TO_SLUG)) {
      expect(getDocPage(target)).toBeDefined();
    }

    for (const page of ALL_DOC_PAGES) {
      for (const sec of page.sections) {
        for (const block of sec.blocks) {
          for (const linkedSlug of collectInternalDocSlugs(block)) {
            expect(getDocPage(linkedSlug)).toBeDefined();
          }
        }
      }
    }
  });

  it("marks /documentation and /documentation/* as public routes and indexes all pages", () => {
    expect(isPublicRoute("/documentation")).toBe(true);
    expect(isPublicRoute("/documentation/overview")).toBe(true);
    expect(isPublicRoute("/documentation/data-models")).toBe(true);
    expect(DOC_SEARCH_INDEX.length).toBeGreaterThan(60);
  });
});
