# csc-hackathon

## Team agent skills

The repository includes Matt Pocock's engineering and productivity skills in [`.agents/skills/`](.agents/skills/), along with their templates and reference files.
The bundle is pinned to [upstream revision `f72828b`](https://github.com/mattpocock/skills/tree/f72828b1963140a33111a18bb3c4c64ebac305bc) and includes the [MIT license](.agents/skills/LICENSE).

Open a Codex session from this checkout and invoke a skill by name, such as `$ask-matt`, `$to-spec`, or `$to-tickets`. [Codex skills documentation](https://learn.chatgpt.com/docs/build-skills)
For Claude Code, copy the bundled skill folders you want into `.claude/skills/` in your local checkout and invoke them with `/skill-name`. [Claude Code skills documentation](https://code.claude.com/docs/en/skills)

GitHub Issues and the triage labels are already configured for this project.
See [AGENTS.md](AGENTS.md) for the repository conventions the skills use.

## Run the recorded demo

Use Node.js 22.18 or newer and a Neon Postgres branch dedicated to this app.
Copy `.env.example` to `.env.local` and use the branch's direct owner connection for `DATABASE_MIGRATION_URL`.

```sh
npm ci
npm run db:seed
```

The seed runs the versioned SQL migrations through Drizzle ORM, then upserts both approved scan records and their redacted diff in one transaction.
Run `npm run db:migrate` to apply pending migrations on their own.
Run the same command against each preview and production branch before serving traffic.

Use a [Postgres role created through SQL](https://neon.com/docs/manage/roles) for the runtime connection and grant it access to the recorded demo tables.
For example, after creating the login role `demo_reader` with a generated password, grant these permissions as the migration owner.

```sql
GRANT USAGE ON SCHEMA public TO demo_reader;
GRANT SELECT ON recorded_demo_scans, recorded_demo_diffs TO demo_reader;
```

Set the role's pooled Neon connection as `DATABASE_URL` for the Next.js server.
On Vercel, set it separately for Preview and Production and keep the migration credential in the environment running the seed.

```sh
npm run dev
```

The landing page opens the Baseline.
The same two exact owner, repository, and SHA combinations are available through the read-only endpoint documented by the route `/api/demo/:owner/:repository/:sha`.

## Verify the fixtures

The two Git SHAs in `db/fixtures/pins.json` pin the source.
Each commit's `demo-repository/` tree is exported as the prepared scan root.
The fixture lockfile is historical input for the scanner and is independent of the application's dependencies.
The commit-pinned source link resolves on GitHub once the fixture commits are published.

Use Python 3.12 or newer and install the pinned scanners. [Gitleaks 8.30.1](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1) · [OSV-Scanner 2.7.1](https://github.com/google/osv-scanner/releases/tag/v2.7.1)
The Gitleaks scan uses the committed demo rule against tracked files in each snapshot.
OSV-Scanner checks the root npm lockfile offline against a one-advisory snapshot of [GHSA-xvch-5gv4-984h](https://github.com/advisories/GHSA-xvch-5gv4-984h), pinned to Git blob `bdcd11acee7005463cbbe4fa3f90cf8f17206500` from GitHub's advisory database.
The recording script validates scanner versions, check results, and masked evidence before producing the seed.

```sh
npm run demo:verify
```

## Browser tests

Seed a dedicated Neon test branch and configure its reader connection in `.env.local`.
Playwright starts the Next.js app, or uses a running instance if `DEMO_TEST_BASE_URL` is set.
For the controlled coverage tests, set `DEMO_TEST_MIGRATION_URL` to the direct connection for the dedicated test branch.
Playwright then starts the app against that same branch, so stop any running dev server first and leave `DEMO_TEST_BASE_URL` unset.
These tests temporarily replace and restore the Baseline record.
Use a separate test branch for concurrent runs.

```sh
npx playwright install chromium
npm test
DEMO_TEST_MIGRATION_URL='postgresql://...' npm test  # also runs the controlled coverage tests
```
