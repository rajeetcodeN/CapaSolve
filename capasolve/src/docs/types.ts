export type CalloutVariant = "summary" | "info" | "warning" | "tip";

export interface DocTabItem {
  id: string;
  label: string;
  badge?: string;
  blocks: DocBlock[];
}

export type DocBlock =
  | {
      type: "paragraph";
      text: string;
    }
  | {
      type: "list";
      ordered?: boolean;
      items: string[];
    }
  | {
      type: "callout";
      variant: CalloutVariant;
      title: string;
      items?: string[];
      text?: string;
    }
  | {
      type: "table";
      caption?: string;
      headers: string[];
      rows: string[][];
    }
  | {
      type: "tabs";
      tabs: DocTabItem[];
    }
  | {
      type: "fold";
      summary: string;
      defaultOpen?: boolean;
      blocks: DocBlock[];
    }
  | {
      type: "code";
      language: string;
      title?: string;
      code: string;
    }
  | {
      type: "formula";
      title: string;
      expression: string;
      explanation: string;
      variables?: Array<{ symbol: string; meaning: string }>;
    }
  | {
      type: "flow";
      title?: string;
      steps: Array<{ label: string; detail: string }>;
    }
  | {
      type: "cards";
      columns?: 2 | 3;
      items: Array<{
        title: string;
        badge?: string;
        description: string;
        slug?: string;
      }>;
    };

export interface DocSection {
  id: string;
  title: string;
  level?: 2 | 3;
  blocks: DocBlock[];
}

export interface DocPageMeta {
  slug: string;
  title: string;
  shortTitle?: string;
  groupId: string;
  groupTitle: string;
  summary: string;
  readTimeMin: number;
  updatedAt: string;
  keywords: string[];
}

export interface DocPage extends DocPageMeta {
  sections: DocSection[];
}

export interface DocGroup {
  id: string;
  title: string;
  pages: Array<{
    slug: string;
    title: string;
  }>;
}
