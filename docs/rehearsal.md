# Public demo deployment and rehearsal

Public URL: https://signal-in-the-noise-nine.vercel.app

## Deployment checks (automated)

- Neon production branch migrated and seeded with `npm run db:seed`. Both recorded results return 200 from `/api/demo/ahmadl-s/csc-hackathon/:sha`.
- Production serves `DATABASE_URL` for the SELECT-only `demo_reader` role. The migration credential is not set on Vercel.
- `DEMO_TEST_BASE_URL=<url> npx playwright test` passes against the public URL (controlled tests skip without a test branch).
- `tests/public-smoke.spec.ts` walks landing, Baseline, walkthrough, and comparison in about 3 seconds and records no browser requests to another origin. The source has no server-side `fetch`, GitHub, or AI provider calls.

## Presenter run (90 seconds)

1. Open the URL, select **Open Baseline**.
2. Start the walkthrough, answer "Revoke or rotate it with the provider", go through to Finish.
3. Select **Compare Baseline with the fix commit** and read "What this result establishes".

Timed by automation: about 3 seconds. Record the presenter's wall-clock time here: ___ s

## Five-person rehearsal

Each learner, unprompted after the walkthrough, should (a) point to the evidence, (b) choose revocation or rotation first for a real exposure, (c) explain what the fix-commit scan establishes (the rule no longer matches; the credential still needs revoking).

| Learner | Evidence | Revoke/rotate first | Explains fix scan | Notes |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

Pass: at least 4 of 5 pass all three columns.
