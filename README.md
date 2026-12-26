# Provn (Apply with Proof)

Provn is an entry for the Cognizant Open Agentic Web Challenge.

The idea: an AI agent helps you write a job application using only your own resume and projects, without inventing anything. Then the employer checks that you really know the work you claim.

**Live job board:** https://provn-jobs.provn-apply.workers.dev/

**Live career page (recruiter site):** https://provn-careers.provn-apply.workers.dev/

## How it works

1. An agent drafts a job application from your own resume and projects. It does not invent anything.
2. You edit and approve the draft. Nothing is sent before you approve it.
3. A separate recruiter site checks your code and asks timed questions about it.
4. A human decides. No AI scores or rejects you.

## What works today

| Part | Status |
| --- | --- |
| Job board with three made-up jobs | Live |
| Assistants on both sites, on your own AI key, and the job board asking the recruiter site about roles after you allow it | Built. Tests and the official checker use a scripted model; **no real model has been run** |
| Drafting from your pasted resume, quoting your own lines | Built; tested with a scripted model |
| One-time code, code checks, review before sending, sending | Live |
| Timed interview about your code | Live |
| Recruiter's review page with flags and a human decision | Live |
| Sample run with a made-up applicant (no AI key, no GitHub account) | Live, and checked end to end in a browser |
| Delete link, and automatic deletion after 30 days | Delete checked live; the daily clean-up is covered by tests only |

The jobs and the company are made up for this demo.

**Known limit:** the recruiter server reads GitHub without a token unless its owner sets one. GitHub limits such calls by network address, which Cloudflare Workers share, so checks of a real repository can come back "Not checked" and give no interview questions. The sample run does not call GitHub.

## Apply

1. Choose a job, paste your resume, and edit the draft (or write it yourself).
2. Give your public GitHub repository and get a one-time code. Commit it as `provn-verify.txt` in the top folder.
3. Press **Check my evidence**, then **Review application**, then **Send application**.
4. You get three links: the timed interview, the recruiter's review page, and delete. In this demo you get the review link too, so you can see the other side. A real employer would keep it.

To skip all that, press **Try the sample run**. Turn on **Try to cheat** to send a report that claims more than the server finds, and see it flagged.

## What the recruiter's server keeps

Name, email, draft, repository and demo links, check results, the interview's code snippets and answers, how long each answer took, and tab-leave and paste counts. It is deleted after 30 days, or at once with the delete link. Link and delete tokens are stored only as hashes.

## Try the job board

1. Open https://provn-jobs.provn-apply.workers.dev/.
2. You can read the jobs and press **Select this job** without any AI key.
3. To use the assistant, add your own Gemini API key in the AI model settings on the page.
4. Ask, for example, "Which jobs are open?", "How do I apply?" or "What does Northwind Labs say applicants need?"
5. To try drafting, paste made-up or real resume text into **Your resume and projects**, then ask "Tailor my resume for the backend job."

## Drafting from your resume

- The resume box, your name and email, and the draft are saved in this browser only. **Clear resume and draft** removes them.
- When you ask for a draft, the resume text goes to the AI provider you chose. Before that, code removes emails, phone numbers, links and the name and email you typed. This is best effort: it can miss some, and it does not remove addresses, employers or names of other people.
- Your name and email fields are never given to an agent.
- A second agent, `tailoring_writer`, picks a quote for each skill. Code refuses a skill your resume does not mention and a quote that is not in it, and builds the draft from your own whole lines. It checks words, not truth or meaning: a line such as "no React experience" still mentions React.
- The draft stays on the page for you to edit. Nothing is sent.
- If you paste a resume into the chat instead, it has already gone to the provider. The assistant is told to ask you to use the box.

## Linked site

The job board's assistant can ask the Northwind Labs hiring desk, `https://provn-careers.provn-apply.workers.dev/provn_hiring_desk`.

- A consent card shows the partner's name, its address and the first 140 characters of the request before anything is fetched. **Always allow** skips the card for partners on that host until the page is reloaded.
- The assistant is told to keep requests under 140 characters with no personal details or resume text. The runtime does not filter requests, so check the card.
- The partner's network runs in your browser on your key, with one read: its roles and applicant requirements. A call costs more than the card's token estimate.

## Try the career page

1. Open https://provn-careers.provn-apply.workers.dev/.
2. You can read the three roles and what applicants need without any AI key.
3. The assistant there takes your own Gemini API key, and is meant to answer questions such as "What skills does the backend role need?"

To apply, use the job board. The career site's server (a Cloudflare Worker with a D1 database) checks the code and runs the interview.

## Using a Google Cloud Agent Platform key

The assistants use a Google AI Studio key by default. Either site also accepts an API key for Google Cloud's Agent Platform (formerly Vertex AI):

1. Open **AI model settings** and paste the key first. The page fills in the AI Studio settings for it.
2. Open **Advanced settings** and replace them:
   - Model: `google/gemini-3.8-flash`
   - Provider URL: `https://aiplatform.googleapis.com/v1/projects/<PROJECT_ID>/locations/global/endpoints/openapi`, with your own Google Cloud project ID in place of `<PROJECT_ID>`.
3. Select **Save and start**.

The key and the project ID are saved in your browser and sent to Google, not to this site. Such a key acts as the service account it is bound to, so give that account no more access than it needs. The page allows only the `aiplatform.googleapis.com` address, not regional ones.

## Where the AI runs, and who pays

An "agent" here is an AI model that can use a few actions the page offers. The job board's can read the job list, select a job, read your stripped resume text and write the draft box. None sends anything to an employer: getting a code, checking and sending happen only when you press a button. The career page's has one: read the roles and what applicants need.

The career page also offers that read to the job board's web address, and to no other.

- Each assistant runs in your browser, on your own AI key. The site pays for no model and has no AI proxy.
- Your messages and the page's data go to the AI provider you choose. Gemini is the default.

The recruiter site's server calls no AI and gives no score. It checks the repository itself, does not trust what the browser reports, and builds interview questions from fixed templates applied to your functions. A question stays hidden until you start it.

## Run it yourself

You need [Node.js](https://nodejs.org/) 22.19 or newer and Git. Run all commands from the repository root.

Install the tools and fetch the upstream kit, which provides the build, local server and check scripts:

```sh
npm install
git clone https://github.com/cognizant-ai-labs/agentic-web vendor/agentic-web
```

Serve the job board at http://localhost:8080/, or the career page at http://localhost:8788/:

```sh
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs jobboard/public
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs recruiter/public --port 8788
```

To run the whole flow locally, start the recruiter Worker with a local database, and the job board, in two terminals:

```sh
npx wrangler d1 execute provn-careers --local -c recruiter/wrangler.jsonc --file recruiter/schema.sql
npx wrangler dev -c recruiter/wrangler.jsonc --port 8787 --var ALLOWED_ORIGIN:http://localhost:8080
```

```sh
node jobboard/serve_local.mjs
```

`serve_local.mjs` lets the page connect to `localhost:8787`, which the published page does not allow.

Run the tests for both sites. They need no AI key and call no model:

```sh
npm test
```

After changing a site's `.hocon` file (the description of the agent) or `agent-manifest.json` (the site's agent settings), rebuild. Add `--check` to validate without writing files:

```sh
node vendor/agentic-web/skills/agentify-website/scripts/build_network.mjs jobboard/public/provn_job_board.hocon --manifest jobboard/public/agent-manifest.json
node vendor/agentic-web/skills/agentify-website/scripts/build_network.mjs recruiter/public/provn_hiring_desk.hocon --manifest recruiter/public/agent-manifest.json
```

### Run the official checker

The checker needs a Chromium-based browser. The path below is Brave's default location on Windows, so change it if yours is different.

```sh
# local copy, with the job board server above running
node vendor/agentic-web/conformance/check_site.mjs http://localhost:8080/ --local-site --chrome "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"

# live site
node vendor/agentic-web/conformance/check_site.mjs https://provn-jobs.provn-apply.workers.dev/ --chrome "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"

# for the career page, use http://localhost:8788/ or https://provn-careers.provn-apply.workers.dev/
```

The checker can also make one optional real-model request, using the `CONFORMANCE_GEMINI_API_KEY` environment variable. Never commit a key to the repository.

### Deploy

Each site is its own Cloudflare Worker. To deploy your own copy, sign in to your Cloudflare account with Wrangler, create a database, put its `database_id` in `recruiter/wrangler.jsonc`, and set `ALLOWED_ORIGIN` there to your job board's address. Then run:

```sh
npx wrangler d1 create provn-careers
npx wrangler d1 execute provn-careers --remote -c recruiter/wrangler.jsonc --file recruiter/schema.sql
npx wrangler deploy -c jobboard/wrangler.jsonc
npx wrangler deploy -c recruiter/wrangler.jsonc
```

Optionally give the recruiter server a GitHub token with no private access, so its GitHub calls are not rate limited: `npx wrangler secret put GITHUB_TOKEN -c recruiter/wrangler.jsonc`.

The job board's address is also in `recruiter/public/roles.js`, and the recruiter's address is in `jobboard/public/api.js` and the job board's `index.html` policy. The bridge action in `recruiter/public/bridge/bridge-actions.js` names the job board's address, so change it if yours differs.

## What is in the repository

| Path | What it is |
| --- | --- |
| `jobboard/wrangler.jsonc` | Cloudflare Worker settings for the job board |
| `jobboard/public/index.html`, `styles.css` | The page |
| `jobboard/public/app.js` | The jobs and the page logic |
| `jobboard/public/apply.js`, `api.js` | Applying: code, check, review, send, links, sample run |
| `jobboard/serve_local.mjs` | Serves the job board for a local run |
| `jobboard/public/profile.js` | Removes contact details and checks a draft's claims |
| `jobboard/public/site-actions.js` | The actions the agent may use |
| `jobboard/public/site.js` | Starts the assistant |
| `jobboard/public/agent-platform.js` | Sends an Agent Platform API key in the header Google reads |
| `jobboard/public/provn_job_board.hocon` | Source of the agent's instructions and tools |
| `jobboard/public/agent-manifest.json`, `links.json`, `_headers` | Agent settings, linking and HTTP headers |
| `recruiter/` | The career site, laid out like `jobboard/`, with its agent in `public/provn_hiring_desk.hocon` |
| `recruiter/src/`, `schema.sql` | The server: API, code checks, questions, sample data, database tables |
| `recruiter/public/interview.*`, `review.*` | The applicant's interview and the recruiter's review page |
| `docs/` | The API contract and the submission notes |
| `recruiter/public/roles.js` | The roles and applicant requirements, used by the page and its actions |
| `recruiter/public/bridge/bridge-actions.js` | The read offered to the job board. Written by hand |
| `jobboard/tests/`, `recruiter/tests/` | Tests, run with `npm test` |
| `jobboard/public/runtime/`, `recruiter/public/runtime/` | Browser runtime copied unchanged from the upstream kit |
| `*.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html`, `bridge/agent-manifest.json` (in each `public/`) | Created by the build. Do not edit by hand |

## Credits and licence

Provn is built with Cognizant AI Lab's [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) kit.

The `runtime/` folder in each site is copied unchanged from that kit. It is licensed under the **Apache License 2.0**; the full text is in [`jobboard/public/runtime/LICENSE.txt`](jobboard/public/runtime/LICENSE.txt). The kit's runtime is itself a modified copy of the [nsdeploy](https://github.com/cognizant-ai-lab/nsdeploy) browser runtime, also Apache 2.0. The changes are listed in [`jobboard/public/runtime/README.md`](jobboard/public/runtime/README.md). If you redistribute it, keep the licence and those notices with it.

Provn's own code is also licensed under the **Apache License 2.0**; see [`LICENSE`](LICENSE).
