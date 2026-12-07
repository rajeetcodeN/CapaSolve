import { createFileRoute } from "@tanstack/react-router";
import { DocsPageView } from "@/components/docs/DocsShell";
import { getDocPage } from "@/docs";

export const Route = createFileRoute("/documentation/$slug")({
  head: ({ params }) => {
    const page = getDocPage(params.slug);
    return {
      meta: [
        { title: page ? `${page.title} | CapaSolve Docs` : "Documentation | CapaSolve" },
        {
          name: "description",
          content:
            page?.summary ||
            "CapaSolve technical documentation for finite-capacity scheduling and MES execution.",
        },
      ],
    };
  },
  component: DocumentationSlugPage,
});

function DocumentationSlugPage() {
  const { slug } = Route.useParams();
  return <DocsPageView slug={slug} />;
}
