import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ command, mode }) => {
  // Server-side env (no VITE_ prefix) — only used for the dev proxy target, never bundled.
  const env = loadEnv(mode, process.cwd(), "");
  const neonAuthBaseUrl = env.NEON_AUTH_BASE_URL;

  return {
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    plugins: [
      tailwindcss(),
      tsconfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        server: { entry: "server" },
        importProtection: {
          behavior: "error",
          client: {
            files: ["**/server/**"],
            specifiers: ["server-only"],
          },
        },
      }),
      ...(command === "build"
        ? [
            nitro({
              preset: "vercel",
              output: {
                dir: ".vercel/output",
                serverDir: ".vercel/output/functions/__server.func",
                publicDir: ".vercel/output/static",
              },
            }),
          ]
        : []),
      react(),
    ],
    server: neonAuthBaseUrl
      ? {
          proxy: {
            "/api/auth": {
              target: neonAuthBaseUrl,
              changeOrigin: true,
              rewrite: (path: string) => path.replace(/^\/api\/auth/, ""),
              secure: true,
              cookieDomainRewrite: "",
            },
          },
        }
      : undefined,
  };
});
