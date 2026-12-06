# Signal in the Noise

Signal in the Noise teaches developers how to read security findings, respond to a possible credential leak, and interpret a commit comparison.

## Current MVP

Before changing app behavior, demo data, or release criteria, read the [MVP specification in issue #1](https://github.com/ahmadl-s/csc-hackathon/issues/1).
The first release is an anonymous, read-only demo of two pinned commits in one prepared repository.
GitHub sign-in, connected repositories, and on-demand scans belong to a later release.

- **Stack.** Use Next.js App Router with TypeScript, Neon Postgres for recorded results, and Vercel for deployment.
- **UI.** Use shadcn/ui for shared controls and theme tokens, Arc UI for selected components, PanelUI for the review panels, and Driver.js for the walkthrough.
- **Demo data.** Seed both commit results ahead of deployment and label each **Recorded demo scan**.
  Keep Neon credentials server-side and expose only redacted evidence for the prepared pair.
- **Comparison.** Use **Baseline** and **Compared commit** as the labels.
  **No longer detected in this commit** describes the scan result.
  A real exposed credential still needs revocation or rotation.

## Agent skills

### Issue tracker

Use GitHub Issues for `ahmadl-s/csc-hackathon`.
Read [issue tracker conventions](docs/agents/issue-tracker.md) before working with issues.

### Triage labels

Read the [triage label mapping](docs/agents/triage-labels.md) when triaging issues.

### Domain docs

This repo uses a single domain context.
Read [domain documentation conventions](docs/agents/domain.md) before exploring the codebase.
