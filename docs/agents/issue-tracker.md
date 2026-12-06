# GitHub Issues

Issues and specs for this repo live in GitHub Issues for `ahmadl-s/csc-hackathon`.
Use `gh` from the repo checkout and pass `--repo ahmadl-s/csc-hackathon` on writes to pin the target.

## Issue operations

| Operation | Command |
| --- | --- |
| Publish a spec or issue | `gh issue create --title "..." --body-file <file>` |
| Read a ticket with comments | `gh issue view <number> --json number,title,body,labels,comments` |
| List matching tickets | `gh issue list --state <state> --label <label> --json number,title,body,labels,comments` |
| Add a sub-issue | `gh issue create --parent <parent> ...` or `gh issue edit <parent> --add-sub-issue <child>` |
| Record a blocker | `gh issue edit <child> --add-blocked-by <blocker>` |
| Comment | `gh issue comment <number> --body-file <file>` |
| Apply or remove a label | `gh issue edit <number> --add-label <label>` or `gh issue edit <number> --remove-label <label>` |
| Close an issue | Post the explanation with `gh issue comment`, then run `gh issue close <number>` |

Use GitHub's native sub-issues and issue dependencies for parent and blocker links.
If the GitHub CLI lacks the relevant flags, use GitHub's REST API through `gh api`.
Pass the linked issue's numeric database ID in the request body, which you can look up with `gh api repos/ahmadl-s/csc-hackathon/issues/<number> --jq .id`.
If GitHub's native links are unavailable, put `Part of #<parent>` and `Blocked by: #<blocker>` at the top of the child issue as applicable.
An issue becomes startable when every blocker is closed.
Read the live count with `gh api repos/ahmadl-s/csc-hackathon/issues/<number> --jq .issue_dependencies_summary.blocked_by`.

## Pull requests as a triage surface

**PRs as a request surface: no.**

When set to `yes`, include external open pull requests and use the same triage labels and states as issues.
Use the `gh pr` commands to read the PR body, comments, and diff, then apply the relevant action.
Use `gh pr view <number>` followed by `gh issue view <number>` when you need to resolve an ambiguous GitHub number.

## Wayfinding operations

Use a `wayfinder:map` issue for the map's notes, decisions, and open questions.
Link each ticket as a sub-issue and label it `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`, or `wayfinder:task`.
If sub-issues are unavailable, list the tickets in a task list on the map and add `Part of #<map>` to each ticket.

Pick the first open, unassigned ticket with zero open blockers in map order.
List native sub-issues with `gh api --paginate repos/ahmadl-s/csc-hackathon/issues/<map>/sub_issues`.
Claim a ticket with `gh issue edit <number> --add-assignee @me` before starting work.
When resolving a ticket, post the answer, close the issue, and add a short decision with the issue link to the map.
