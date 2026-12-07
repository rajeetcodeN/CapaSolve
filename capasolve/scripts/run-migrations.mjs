/**
 * Versioned migration runner.
 *
 * Applies every `migrations/NNNN_name.sql` file that is not yet recorded in
 * `public.schema_migrations`, in order, each inside its own transaction.
 *
 *   npm run db:migrate          # baseline (idempotent) + pending versioned migrations
 *   npm run db:migrate:status   # list applied / pending, change nothing
 *
 * Rules:
 *  - Never edit a migration that has been applied anywhere; add a new one instead.
 *    (The runner refuses to continue if an applied file's checksum changed.)
 *  - Every migration documents its rollback steps in a `-- Rollback:` comment block.
 *  - Test on a Neon branch first: create a branch, point DATABASE_URL at it, run, verify.
 */
import { Pool, neonConfig } from "@neondatabase/serverless";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

const statusOnly = process.argv.includes("--status");
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("No DATABASE_URL / DATABASE_URL_UNPOOLED in environment.");
  process.exit(1);
}

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

async function main() {
  const files = (await readdir(migrationsDir))
    .filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f))
    .sort();

  const pool = new Pool({ connectionString });
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        version TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    const { rows } = await client.query("SELECT version, checksum FROM public.schema_migrations");
    const applied = new Map(rows.map((r) => [r.version, r.checksum]));

    let pending = 0;
    for (const file of files) {
      const version = file.replace(/\.sql$/, "");
      const sqlText = await readFile(path.join(migrationsDir, file), "utf8");
      const checksum = createHash("sha256").update(sqlText).digest("hex");

      if (applied.has(version)) {
        if (applied.get(version) !== checksum) {
          throw new Error(
            `Migration ${file} was modified after being applied. Create a new migration instead.`,
          );
        }
        console.log(`  applied  ${version}`);
        continue;
      }

      pending++;
      if (statusOnly) {
        console.log(`  PENDING  ${version}`);
        continue;
      }

      console.log(`  applying ${version} ...`);
      try {
        await client.query("BEGIN");
        await client.query(sqlText);
        await client.query(
          "INSERT INTO public.schema_migrations (version, checksum) VALUES ($1, $2)",
          [version, checksum],
        );
        await client.query("COMMIT");
        console.log(`  ✔ ${version}`);
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw new Error(`Migration ${file} failed and was rolled back: ${err.message}`);
      }
    }

    console.log(
      statusOnly
        ? `${pending} pending migration(s).`
        : pending
          ? `Applied ${pending} migration(s).`
          : "Database is up to date.",
    );
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("❌", err.message);
  process.exit(1);
});
