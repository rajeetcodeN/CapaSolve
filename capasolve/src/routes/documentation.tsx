import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";
import { DocsShell } from "@/components/docs/DocsShell";

export const Route = createFileRoute("/documentation")({
  head: () => ({
    meta: [
      { title: "Documentation | CapaSolve" },
      {
        name: "description",
        content:
          "20-page engineering documentation for CapaSolve finite-capacity scheduling, ERP CSV ingestion, shop-floor execution, and REST APIs.",
      },
    ],
  }),
  component: DocumentationLayout,
});

function DocumentationLayout() {
  const params = useParams({ strict: false }) as { slug?: string };
  const activeSlug = params.slug || "overview";

  return (
    <DocsShell activeSlug={activeSlug}>
      <Outlet />
    </DocsShell>
  );
}
