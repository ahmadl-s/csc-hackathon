import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import pg from "pg";
import { demoSeedSchema } from "../src/lib/demo-record.ts";


const connectionString = process.env.DATABASE_MIGRATION_URL;
if (!connectionString) {
  throw new Error("Set DATABASE_MIGRATION_URL to the direct PostgreSQL connection URL.");
}

const fixtures = new URL("../db/fixtures/", import.meta.url);
const migrations = new URL("../db/migrations/", import.meta.url);
const pins = JSON.parse(await readFile(new URL("pins.json", fixtures), "utf8"));
const seed = demoSeedSchema.safeParse(JSON.parse(await readFile(new URL("recorded-demo.json", fixtures), "utf8")));
if (!seed.success) {
  throw new Error("The recorded demo seed contains unapproved data.");
}
const { repository, scans, redactedDiff } = seed.data;
if (repository !== `${pins.owner}/${pins.repository}` ||
    scans[0].sha !== pins.baseline || scans[0].role !== "baseline" ||
    scans[1].sha !== pins.compared || scans[1].role !== "compared" ||
    redactedDiff.from !== pins.baseline || redactedDiff.to !== pins.compared) {
  throw new Error("The recorded demo seed does not match the pinned commits.");
}

const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
try {
  await client.connect();
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('recorded_demo_seed'))");
  await client.query(`
    CREATE TABLE IF NOT EXISTS recorded_demo_migrations (
      version text PRIMARY KEY,
      checksum text NOT NULL
    )
  `);
  const { rows } = await client.query<{ version: string; checksum: string }>(
    "SELECT version, checksum FROM recorded_demo_migrations",
  );
  const applied = new Map(rows.map(({ version, checksum }) => [version, checksum]));
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
    const sql = await readFile(new URL(file, migrations), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    if (applied.has(file)) {
      if (applied.get(file) !== checksum) {
        throw new Error(`Applied migration ${file} has changed.`);
      }
      continue;
    }
    await client.query(sql);
    await client.query("INSERT INTO recorded_demo_migrations VALUES ($1, $2)", [file, checksum]);
  }
  for (const scan of scans) {
    await client.query(`
      INSERT INTO recorded_demo_scans (repository, commit_sha, record) VALUES ($1, $2, $3)
      ON CONFLICT (repository, commit_sha) DO UPDATE SET record = EXCLUDED.record
    `, [repository, scan.sha, scan]);
  }
  await client.query(`
    INSERT INTO recorded_demo_diffs (repository, baseline_sha, compared_sha, diff)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (repository, baseline_sha, compared_sha) DO UPDATE SET diff = EXCLUDED.diff
  `, [repository, redactedDiff.from, redactedDiff.to, redactedDiff]);
  await client.query("COMMIT");
  console.log("Seeded both recorded demo scans and the redacted diff.");
} catch (error) {
  if (error instanceof Error && error.message.startsWith("Applied migration ")) {
    console.error(error.message);
  } else {
    console.error("Could not migrate and seed the recorded demo database.");
  }
  process.exitCode = 1;
} finally {
  await client.end();
}
