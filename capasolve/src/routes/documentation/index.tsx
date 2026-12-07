import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { DocsPageView } from "@/components/docs/DocsShell";
import { LEGACY_HASH_TO_SLUG } from "@/docs/navigation";

export const Route = createFileRoute("/documentation/")({
  head: () => ({
    meta: [
      { title: "Platform Overview | CapaSolve Docs" },
      {
        name: "description",
        content:
          "What CapaSolve does, how its finite-capacity APS engine works, and how the 20-page documentation is organized.",
      },
    ],
  }),
  component: DocumentationIndexPage,
});

function DocumentationIndexPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    const targetSlug = LEGACY_HASH_TO_SLUG[hash];
    if (targetSlug) {
      navigate({ to: "/documentation/$slug", params: { slug: targetSlug }, replace: true });
    }
  }, [navigate]);

  return <DocsPageView slug="overview" />;
}
