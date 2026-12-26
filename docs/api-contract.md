# Provn: application, checks and interview contract

All recruiter endpoints are on the recruiter Worker (`provn-careers`). JSON in and out. Errors: `{ "error": "plain sentence" }` with a 4xx or 5xx status.

## File ownership

| Area | Files |
|---|---|
| Server | `recruiter/src/worker.js`, `recruiter/schema.sql`, `recruiter/wrangler.jsonc`, `recruiter/tests/server.test.mjs` |
| Checks and questions | `recruiter/src/checks.js`, `recruiter/src/questions.js`, `recruiter/src/source.js` (shared by both), `recruiter/src/sample/`, `recruiter/tests/checks.test.mjs`, `recruiter/tests/questions.test.mjs` |
| Application form | `recruiter/public/apply.js`, `form.js`, `fill.js`, `recruiter/tests/apply.test.mjs` |
| Job board, Quick apply, share window | `jobboard/**` (calls no endpoint here) |
| Interview and review pages | `recruiter/public/interview.*`, `recruiter/public/review.*`, `recruiter/tests/pages-apply.test.mjs` |

## Endpoints

| Route | Body | Returns |
|---|---|---|
| `POST /api/code` | `{repoUrl}` | `{codeId, code, file: "provn-verify.txt", expiresAt}` |
| `POST /api/precheck` | `{jobId, repoUrl, codeId, demoUrl?, claimedSkills[]}` | `{results}` |
| `POST /api/applications` | `{jobId, name, email, draft, repoUrl, demoUrl?, codeId, claimedSkills[], claimedChecks?, sample?}` | `{interviewUrl, reviewUrl, manageToken}` |
| `GET /api/interview/:token` | | `{status: "ready"\|"in_progress"\|"done", total, answered, sample}` |
| `POST /api/interview/:token/next` | | `{done:false, position, total, prompt, file, snippet, secondsAllowed:180, shownAt}` or `{done:true}` |
| `POST /api/interview/:token/answer` | `{position, answer, warnings:{tabSwitches, pastes}}` | `{ok:true, late, fast}` |
| `GET /api/review/:token` | | `{application:{jobId,name,email,draft,repoUrl,demoUrl,createdAt,sample}, checks, claimedChecks, flags[], questions:[{position,prompt,file,snippet,answer,seconds,late,warnings}], decision, note}` |
| `POST /api/review/:token` | `{decision: "shortlist"\|"decline"\|null, note}` | `{ok:true}` |
| `DELETE /api/applications/:manageToken` | | `{ok:true}` |

The application form is on this site and calls these as same-origin requests. `draft` is the text of its required resume box.

`interviewUrl` is `/interview.html#<token>` and `reviewUrl` is `/review.html#<token>`, as absolute URLs.

## Shapes

`results` / `checks`:

```json
{ "repo": {"status": "passed", "detail": ""}, "ownership": {"status": "failed", "detail": ""},
  "skills": [{"skill": "Python", "status": "passed", "detail": ""}],
  "demo": {"status": "not_checked", "detail": ""}, "warnings": ["The repository is a fork."] }
```

`status` is `passed`, `failed` or `not_checked`. GitHub being down or rate limited is `not_checked`, never `failed`.

`flags`: `[{type, detail}]`, type one of `tampered_result`, `check_failed`, `tab_switch`, `paste`, `fast_answer`, `slow_answer`. Flags are warnings, never a score or a rejection.

## Library

```js
// checks.js
export async function runChecks({ repoUrl, code, claimedSkills, demoUrl }, { fetch, githubToken, now }) // -> { results, files: [{path, content}] }
export function compareClaimed(claimed, results) // -> flags[]
// questions.js
export function makeQuestions(files, claimedSkills, max = 3) // -> [{prompt, file, snippet}], at least 2 when any code exists
// sample/index.js
export const SAMPLE // { application, code, repoFiles, fetch }  a fake GitHub for runChecks, clearly a sample
```

## Rules

- CORS: the recruiter's own pages, plus the job board origin (`env.ALLOWED_ORIGIN`), which no longer calls the API.
- `repoUrl` is `https://github.com/<owner>/<repo>` only. `demoUrl` is public `https`, no IP address or localhost, 8 s timeout, at most 3 redirects.
- The server never trusts `claimedChecks`: it runs the checks again, stores both (of the browser's report, only statuses and skill names) and flags a difference.
- In this demo the applicant receives `reviewUrl` as well. Both sites say so. A real deployment would send it only to the employer.
- `sample: true` runs the same checks over the bundled sample data, without calling GitHub, and is labelled "sample" everywhere.
- Tokens are 32 random bytes. Body limit 64 KB. A daily limit per visitor on code, precheck and application requests. Rows older than 30 days are deleted by a daily cron.
- No AI on the server. No score. All user text is rendered with `textContent`.
- A question is hidden until `next` is called; the server does the timing.

## Filling the form from Provn (browser only, no server)

The Provn window (`share.html`, or the action bridge for the `share_application` action) and the Northwind page exchange `postMessage`s with `protocol: "provn-fill-v1"`:

| From | Message |
|---|---|
| Provn window to its opener | `{type: "offer"}` |
| Northwind to that window | `{type: "accept", nonce}` |
| Provn window | `{type: "fields", nonce, fields: {name?, email?, resume?, repoUrl?, demoUrl?}}` |
| Northwind | `{type: "filled", nonce}` |

The offer is sent only after the applicant presses Share. Provn posts only to Northwind's exact origin and listens only to its opener on that origin. Northwind listens only to Provn's exact origin, from a window that page opened, and takes `fields` only from the window and nonce it accepted. Unknown fields are dropped and lengths capped. Nothing is submitted.
