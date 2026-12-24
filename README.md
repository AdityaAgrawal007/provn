# Provn (Apply with Proof)

Provn is an entry for the Cognizant Open Agentic Web Challenge.

The idea: an AI agent helps you write a job application using only your own resume and projects, without inventing anything. Then the employer checks that you really know the work you claim.

**Live job board:** https://provn-jobs.provn-apply.workers.dev/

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
| Recruiter site (a separate website) | Being built |
| Drafting an application from your resume and projects | Planned |
| Editing, approving and sending an application | Planned |
| Code checks | Planned |
| Timed interview questions about your code | Planned |
| Recruiter view, where a human makes the decision | Planned |
| Clearly labelled sample run for visitors without an AI key | Planned |

The jobs and the company are made up for this demo. The job board cannot draft or send applications.

## Try the job board

1. Open https://provn-jobs.provn-apply.workers.dev/.
2. You can read the jobs and press **Select this job** without any AI key.
3. To use the assistant, add your own Gemini API key in the AI model settings on the page.
4. Ask, for example, "Which jobs are open?" or "Select the backend job for me."

## Where the AI runs, and who pays

An "agent" here is an AI model that can use a few actions the page offers. This one has two: read the job list, and select a job. Neither sends anything to an employer.

- The assistant runs in your browser, on your own AI key. The site pays for no model and has no AI proxy.
- Your messages and the page's data go to the AI provider you choose. Gemini is the default.

Planned design for the recruiter site: its server calls no AI. It will build interview questions from fixed templates applied to the applicant's code, so the questions stay secret until they are asked.

## Run it yourself

You need [Node.js](https://nodejs.org/) 22.19 or newer and Git. Run all commands from the repository root.

Install the tools and fetch the upstream kit, which provides the build, local server and check scripts:

```sh
npm install
git clone https://github.com/cognizant-ai-labs/agentic-web vendor/agentic-web
```

Serve the job board at http://localhost:8080/:

```sh
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs jobboard/public
```

After changing `provn_job_board.hocon` (the description of the agent) or `agent-manifest.json` (the site's agent settings), rebuild. Add `--check` to validate without writing files:

```sh
node vendor/agentic-web/skills/agentify-website/scripts/build_network.mjs jobboard/public/provn_job_board.hocon --manifest jobboard/public/agent-manifest.json
```

### Run the official checker

The checker needs a Chromium-based browser. The path below is Brave's default location on Windows, so change it if yours is different.

```sh
# local copy, with the server above running
node vendor/agentic-web/conformance/check_site.mjs http://localhost:8080/ --local-site --chrome "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"

# live site
node vendor/agentic-web/conformance/check_site.mjs https://provn-jobs.provn-apply.workers.dev/ --chrome "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe"
```

The checker can also make one optional real-model request, using the `CONFORMANCE_GEMINI_API_KEY` environment variable. Never commit a key to the repository.

### Deploy

The job board is a set of static files served by a Cloudflare Worker. To deploy your own copy, sign in to your Cloudflare account with Wrangler, then run:

```sh
npx wrangler deploy -c jobboard/wrangler.jsonc
```

## What is in the repository

| Path | What it is |
| --- | --- |
| `jobboard/wrangler.jsonc` | Cloudflare Worker settings for the job board |
| `jobboard/public/index.html`, `styles.css` | The page |
| `jobboard/public/app.js` | The jobs and the page logic |
| `jobboard/public/site-actions.js` | The actions the agent may use |
| `jobboard/public/site.js` | Starts the assistant |
| `jobboard/public/provn_job_board.hocon` | Source of the agent's instructions and tools |
| `jobboard/public/agent-manifest.json`, `links.json`, `_headers` | Agent settings, linking and HTTP headers |
| `jobboard/public/runtime/` | Browser runtime copied unchanged from the upstream kit |
| `provn_job_board.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/` (in `jobboard/public/`) | Created by the build. Do not edit by hand |

## Credits and licence

Provn is built with Cognizant AI Lab's [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) kit.

The `runtime/` folder is copied unchanged from that kit. It is licensed under the **Apache License 2.0**; the full text is in [`jobboard/public/runtime/LICENSE.txt`](jobboard/public/runtime/LICENSE.txt). The kit's runtime is itself a modified copy of the [nsdeploy](https://github.com/cognizant-ai-lab/nsdeploy) browser runtime, also Apache 2.0. The changes are listed in [`jobboard/public/runtime/README.md`](jobboard/public/runtime/README.md). If you redistribute it, keep the licence and those notices with it.

Provn's own code is also licensed under the **Apache License 2.0**; see [`LICENSE`](LICENSE).
