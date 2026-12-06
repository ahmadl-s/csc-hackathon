import "server-only";
import pg from "pg";
import { demoCommitRole, demoRepository, type DemoIdentifiers } from "./demo-pins";
import { scanSchema } from "./demo-record";

let pool: pg.Pool | undefined;

export async function readRecordedScan(identifiers: DemoIdentifiers) {
  const role = demoCommitRole(identifiers);
  if (!role) return null;

  try {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error();

    if (!pool) {
      pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 5_000, max: 2 });
      pool.on("error", () => console.error("An idle recorded demo database connection was lost."));
    }
    const { rows } = await pool.query<{ record: unknown }>(`
      SELECT record FROM recorded_demo_scans WHERE repository = $1 AND commit_sha = $2
    `, [demoRepository, identifiers.sha]);

    const result = scanSchema.safeParse(rows[0]?.record);
    if (result.success && result.data.sha === identifiers.sha && result.data.role === role) {
      return result.data;
    }
  } catch {
    throw new Error("The recorded demo scan is unavailable.");
  }
  throw new Error("The recorded demo scan is unavailable.");
}
