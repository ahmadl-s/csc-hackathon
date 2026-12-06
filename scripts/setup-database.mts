import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { demoSeedSchema } from "../src/lib/demo-record.ts";
import { recordedDemoDiffs, recordedDemoScans } from "../src/lib/demo-tables.ts";

async function readSeed() {
  const fixtures = new URL("../db/fixtures/", import.meta.url);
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
  return seed.data;
}

const connectionString = process.env.DATABASE_MIGRATION_URL;
const databaseUrl = URL.parse(connectionString ?? "");
if (!databaseUrl || databaseUrl.hostname.split(".")[0].endsWith("-pooler")) {
  throw new Error("Set DATABASE_MIGRATION_URL to the direct PostgreSQL connection URL.");
}

const seed = process.argv.includes("--seed") ? await readSeed() : undefined;
const connectionTimeoutMillis = 10_000;
const client = new pg.Client({ connectionString, connectionTimeoutMillis });
const db = drizzle(client);
let step = "connect to Postgres";
try {
  await client.connect();
  step = "apply the recorded demo migrations";
  // Use one session to serialize migrations, seeding, and the coverage tests.
  await db.execute(sql`SELECT pg_advisory_lock(hashtext('recorded_demo_seed'))`);
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../db/migrations", import.meta.url)) });
  console.log("Recorded demo migrations are up to date.");

  if (seed) {
    step = "seed the recorded demo database";
    const { repository, scans, redactedDiff } = seed;
    await db.transaction(async (tx) => {
      await tx.insert(recordedDemoScans).values(scans.map((scan) => ({
        repository,
        commitSha: scan.sha,
        record: scan,
      }))).onConflictDoUpdate({
        target: [recordedDemoScans.repository, recordedDemoScans.commitSha],
        set: { record: sql`excluded.record` },
      });
      await tx.insert(recordedDemoDiffs).values({
        repository,
        baselineSha: redactedDiff.from,
        comparedSha: redactedDiff.to,
        diff: redactedDiff,
      }).onConflictDoUpdate({
        target: [recordedDemoDiffs.repository, recordedDemoDiffs.baselineSha, recordedDemoDiffs.comparedSha],
        set: { diff: sql`excluded.diff` },
      });
    });
    console.log("Seeded both recorded demo scans and the redacted diff.");
  }
} catch (error) {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const code = cause && typeof cause === "object" && "code" in cause ? cause.code : undefined;
  let status = typeof code === "string" && /^[A-Z0-9_]+$/.test(code) ? ` (${code})` : "";
  if (step === "connect to Postgres" && cause instanceof Error) {
    if (cause.message === "timeout expired") {
      status = ` (connection timed out after ${connectionTimeoutMillis / 1000} seconds)`;
    } else if (cause.message === "Connection terminated unexpectedly") {
      status = " (server closed the connection during startup)";
    }
  }
  console.error(`Could not ${step}${status}.`);
  process.exitCode = 1;
} finally {
  await client.end();
}
