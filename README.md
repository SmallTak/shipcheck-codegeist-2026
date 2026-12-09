# ShipCheck — Release readiness from your team's own Jira context

Codegeist 2026 entry. Category: **Apps for Software Teams**.
Bonus prize entered: **Best Agents — Rovo/Assignable agents**.

## The problem

"Can we ship this version?" is asked in every standup, and the answer is
usually a gut feeling. The context to answer it already exists in Jira —
done work, blocked issues, overdue dates, unassigned tickets, stale threads —
but nobody sees it in one place.

## What ShipCheck does

- **Jira project page** — pick a fixVersion and get a 0–100 readiness score
  with a verdict (Ready / Almost ready / At risk / Not ready), the score
  breakdown, ranked risks, and open work per person.
- **Jira issue panel** — on any issue: what is blocking it, what else is in
  the same version, staleness/overdue/unassigned flags, and the single most
  useful next step.
- **ShipCheck Agent (Rovo)** — ask in Rovo Chat "Is 1.0 ready to ship?" or
  "What is blocking our release?" The agent calls the same live Jira data
  through three Forge actions; it never invents issue keys, dates or owners.

## How the score works (deterministic, explainable)

| Component | Max | Rule |
|---|---|---|
| Completion | 50 | Proportional to % of issues done |
| Blockers | 20 | −8 per open issue with an open "blocks" link |
| Hygiene | 30 | −2 unassigned, −3 overdue, −1 stale (14+ days untouched), open issues only |

Risks are ranked high → low: blocked issues, overdue issues, unassigned
issues, stale issues, and workload concentration (one person holding >40%
of open work, min 3 issues).

## Tech

- Atlassian Forge, UI Kit (`@forge/react`), runtime `nodejs24.x`
- Jira Cloud REST via `api.asApp().requestJira` (POST `/rest/api/3/search/jql`)
- Scopes: `read:jira-work` only (read-only — the app never writes to Jira)
- No Forge LLM calls, no external APIs, no secrets

## Project layout

```
manifest.yml                  # modules: jira:projectPage, jira:issuePanel, rovo:agent, action x3
src/scoring.js                # pure scoring logic (unit-tested, no Atlassian deps)
src/jira.js                   # Jira REST helpers
src/index.js                  # UI resolvers + Rovo action functions
src/frontend/project-page.jsx # release-readiness dashboard
src/frontend/issue-panel.jsx  # per-issue context panel
src/icons/shipcheck.svg       # Rovo agent icon
test/scoring.test.js          # 9 unit tests (node --test)
scripts/demo-readiness.mjs    # offline demo against sample Jira data
scripts/mock-data.mjs         # sample issues (7, realistic mix)
```

## Verify offline (no Atlassian account needed)

```bash
npm install
npm test          # 9/9 unit tests for the scoring logic
npm run demo      # prints a sample readiness report (49/100, "At risk")
```

## Deploy (needs an Atlassian account — see ../TODO-USER.md)

```bash
npm install -g @forge/cli@latest
forge login                 # Atlassian email + API token (Forge scope)
forge register              # assigns the app id; paste it into manifest.yml
forge deploy
forge install --site <your-site>.atlassian.net   # or: forge install --demo-site
forge tunnel                # live-reload while developing
```

Then create an installation link for the judges:
`forge install --upgrade` / share via
https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app
and put the link in the Devpost submission (see ../SUBMISSION.md).
