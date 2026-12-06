import pg from "pg";
import pins from "../db/fixtures/pins.json" with { type: "json" };

export const repository = `${pins.owner}/${pins.repository}`;

export type EditableRecord = {
  checks: Record<string, Record<string, unknown> & { status: string; reason?: string }>;
  credentials: Record<string, unknown>[];
  advisories: { advisory?: string; aliases?: string[]; fixedVersion?: string; resolved: object[] }[];
};

type Change = (record: EditableRecord) => void;

/** Temporarily edits recorded scans on the disposable test branch, then restores the originals. */
export async function withRecordedRecords(
  connectionString: string,
  changes: { baseline?: Change; compared?: Change },
  verify: () => Promise<void>,
) {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10_000 });
  try {
    await client.connect();
    const lock = await client.query<{ acquired: boolean }>(
      "SELECT pg_try_advisory_lock(hashtext('recorded_demo_seed')) AS acquired",
    );
    if (!lock.rows[0].acquired) {
      throw new Error("Another seed or coverage test is using this test branch.");
    }
    const select = "SELECT record FROM recorded_demo_scans WHERE repository = $1 AND commit_sha = $2";
    const update = "UPDATE recorded_demo_scans SET record = $3 WHERE repository = $1 AND commit_sha = $2";
    const originals: [string, unknown][] = [];
    try {
      for (const [sha, change] of [[pins.baseline, changes.baseline], [pins.compared, changes.compared]] as const) {
        const { rows } = await client.query(select, [repository, sha]);
        if (!rows[0]) throw new Error("Seed the dedicated test database before running coverage variations.");
        originals.push([sha, rows[0].record]);
        if (change) {
          const edited = structuredClone(rows[0].record);
          change(edited);
          await client.query(update, [repository, sha, edited]);
        }
      }
      await verify();
    } finally {
      for (const [sha, record] of originals) await client.query(update, [repository, sha, record]);
    }
  } finally {
    await client.end();
  }
}

export function withRecordedRecord(connectionString: string, change: Change, verify: () => Promise<void>) {
  return withRecordedRecords(connectionString, { baseline: change }, verify);
}
