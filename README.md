# Provn (Apply with Proof)

Provn is an entry for the Cognizant Open Agentic Web Challenge.

The idea: an AI agent helps you write a job application using only your own resume and projects, without inventing anything. Then the employer checks that you really know the work you claim.

**Live job board:** https://provn-jobs.provn-apply.workers.dev/

**Live career page (recruiter site):** https://provn-careers.provn-apply.workers.dev/

**This project is unfinished.** Only a small first part works today. The table below shows which part.

## How it is meant to work

1. An agent drafts a job application from your own resume and projects. It does not invent anything.
2. You edit and approve the draft. Nothing is sent before you approve it.
3. A separate recruiter site checks your code and asks timed questions about it.
4. A human decides. No AI scores or rejects you.

## What works today, and what does not yet

| Part | Status |
| --- | --- |
| Job board page with three made-up jobs and a button to select one | Works |
| Assistant that answers questions about those jobs and selects one for you, on your own AI key | Works |
| Recruiter site (a separate website): a bare career page listing the same three roles and what you need to apply | Live |
| Assistant on the career page that answers about those three roles, on your own AI key | Built; its tests use a scripted model, not a real one |
| Job board asking the recruiter site about roles and requirements, after you allow it | Built; its tests use a scripted model, not a real one |
| Resume and projects box and an editable draft box, saved only in your browser | Works |
| Assistant drafting from your resume box, quoting your own lines | Built; its tests use a scripted model, not a real one |
| Applying, or being interviewed, on the recruiter site | Not possible yet |
| Approving and sending an application | Planned |
| Code checks | Planned |
| Timed interview questions about your code | Planned |
| Recruiter view, where a human makes the decision | Planned |
| Clearly labelled sample run for visitors without an AI key | Planned |

The jobs and the company are made up for this demo. The job board can draft an application, but neither site can send or accept one.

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

The site is static files only: no server code and no database.

## Using a Google Cloud Agent Platform key

The assistants use a Google AI Studio key by default. Either site also accepts an API key for Google Cloud's Agent Platform (formerly Vertex AI):

1. Open **AI model settings** and paste the key first. The page fills in the AI Studio settings for it.
2. Open **Advanced settings** and replace them:
   - Model: `google/gemini-3.8-flash`
   - Provider URL: `https://aiplatform.googleapis.com/v1/projects/<PROJECT_ID>/locations/global/endpoints/openapi`, with your own Google Cloud project ID in place of `<PROJECT_ID>`.
3. Select **Save and start**.

The key and the project ID are saved in your browser and sent to Google, not to this site. Such a key acts as the service account it is bound to, so give that account no more access than it needs. The page allows only the `aiplatform.googleapis.com` address, not regional ones.

## Where the AI runs, and who pays

An "agent" here is an AI model that can use a few actions the page offers. The job board's can read the job list, select a job, read your stripped resume text and write the draft box. None sends anything to an employer. The career page's has one: read the roles and what applicants need.

The career page also offers that read to the job board's web address, and to no other.

- Each assistant runs in your browser, on your own AI key. The site pays for no model and has no AI proxy.
- Your messages and the page's data go to the AI provider you choose. Gemini is the default.

Planned design for the recruiter site's server, which does not exist yet: it calls no AI. It will build interview questions from fixed templates applied to the applicant's code, so the questions stay secret until they are asked.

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

Each site is a set of static files served by its own Cloudflare Worker. To deploy your own copy, sign in to your Cloudflare account with Wrangler, then run:

```sh
npx wrangler deploy -c jobboard/wrangler.jsonc
npx wrangler deploy -c recruiter/wrangler.jsonc
```

The bridge action in `recruiter/public/bridge/bridge-actions.js` names the job board's address, so change it if yours differs.

## What is in the repository

| Path | What it is |
| --- | --- |
| `jobboard/wrangler.jsonc` | Cloudflare Worker settings for the job board |
| `jobboard/public/index.html`, `styles.css` | The page |
| `jobboard/public/app.js` | The jobs and the page logic |
| `jobboard/public/profile.js` | Removes contact details and checks a draft's claims |
| `jobboard/public/site-actions.js` | The actions the agent may use |
| `jobboard/public/site.js` | Starts the assistant |
| `jobboard/public/agent-platform.js` | Sends an Agent Platform API key in the header Google reads |
| `jobboard/public/provn_job_board.hocon` | Source of the agent's instructions and tools |
| `jobboard/public/agent-manifest.json`, `links.json`, `_headers` | Agent settings, linking and HTTP headers |
| `recruiter/` | The career page, laid out like `jobboard/`, with its agent in `public/provn_hiring_desk.hocon` |
| `recruiter/public/roles.js` | The roles and applicant requirements, used by the page and its actions |
| `recruiter/public/bridge/bridge-actions.js` | The read offered to the job board. Written by hand |
| `jobboard/tests/`, `recruiter/tests/` | Tests, run with `npm test` |
| `jobboard/public/runtime/`, `recruiter/public/runtime/` | Browser runtime copied unchanged from the upstream kit |
| `*.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html`, `bridge/agent-manifest.json` (in each `public/`) | Created by the build. Do not edit by hand |

## Credits and licence

Provn is built with Cognizant AI Lab's [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) kit.

The `runtime/` folder in each site is copied unchanged from that kit. It is licensed under the **Apache License 2.0**; the full text is in [`jobboard/public/runtime/LICENSE.txt`](jobboard/public/runtime/LICENSE.txt). The kit's runtime is itself a modified copy of the [nsdeploy](https://github.com/cognizant-ai-lab/nsdeploy) browser runtime, also Apache 2.0. The changes are listed in [`jobboard/public/runtime/README.md`](jobboard/public/runtime/README.md). If you redistribute it, keep the licence and those notices with it.

Provn's own code is also licensed under the **Apache License 2.0**; see [`LICENSE`](LICENSE).
