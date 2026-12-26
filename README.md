# Provn (Apply with Proof)

Provn is an entry for the Cognizant Open Agentic Web Challenge.

The idea: an AI agent helps you write a job application using only your own resume and projects, without inventing anything. Then the employer checks that you really know the work you claim.

**Live job board:** https://provn-jobs.provn-apply.workers.dev/

**Live career page (recruiter site):** https://provn-careers.provn-apply.workers.dev/

## How it works

1. An agent tailors your resume into a draft for one job, naming its skills and your most relevant project, using only your own lines. It does not invent anything.
2. You edit the draft. Nothing is sent or submitted unless you press the button for it.
3. A separate recruiter site checks your code and asks timed questions about it.
4. A human decides. No AI scores or rejects you.

The demo also shows two ways of applying. **Quick apply** (the made-up Bluepeak Systems job) happens on the job board, with your saved details already in the form. **Redirect** (the Northwind Labs jobs) sends you to the company's own site, where you fill a form again by hand, or have it filled from Provn after you approve.

## What works today

"Built" means it is in this repository and tested locally; the live sites may still run the previous version until the next deploy.

| Part | Status |
| --- | --- |
| Job board: three Northwind jobs that link to Northwind's site, and one Bluepeak "Quick apply" job | Built |
| Quick apply: filled from saved details, reviewed and submitted by you. A demo: **nothing is sent anywhere**; a record stays in your browser | Built |
| Northwind's application form, with a required resume text box | Built |
| Filling Northwind's form from Provn, by button or through the two assistants | Built; checked in Brave on a local copy of both sites, without a model |
| Assistants on both sites, on your own AI key | Built. Tests use a scripted model; **no real model has been run** |
| Drafting from your pasted resume, quoting your own lines | Built; tested with a scripted model |
| One-time code, code checks, review before sending, sending, timed interview, review page, delete | On the server as before; the form now lives on Northwind's site |
| Sample run with a made-up applicant (no AI key, no GitHub account) | Built, on Northwind's site |

The jobs and both companies are made up for this demo.

**Known limit:** the recruiter server reads GitHub without a token unless its owner sets one. GitHub limits such calls by network address, which Cloudflare Workers share, so checks of a real repository can come back "Not checked" and give no interview questions. The sample run does not call GitHub.

## Apply with Quick apply (Bluepeak Systems)

1. On the job board, save your name, email and links, and paste your resume.
2. Choose **Junior Product Engineer**. The form under **Quick apply** is already filled, with your draft (or your resume) in its required resume text box.
3. Press **Review application**, then **Submit application**. This is a demo: nothing is sent anywhere, and the record stays in your browser.

No code check or interview belongs to this job.

## Apply on Northwind's site

1. On the job board, choose a Northwind job and follow **Apply on Northwind's site**.
2. The form there starts empty. Type your name, email, resume text (required; no files) and repository, or press **Fill from Provn**.
3. Get a one-time code. Commit it as `provn-verify.txt` in the top folder of your repository.
4. Press **Check my evidence**, then **Review application**, then **Send application**.
5. You get three links: the timed interview, the recruiter's review page, and delete. In this demo you get the review link too, so you can see the other side. A real employer would keep it.

To skip all that, press **Try the sample run** on Northwind's site. Turn on **Try to cheat** to send a report that claims more than the server finds, and see it flagged.

## Filling Northwind's form from Provn

Both ways end in a window on the Provn site that lists exactly what will be shared: your name, email, links and resume text (your draft, or your resume if there is no draft). Nothing goes until you press **Share with Northwind**, and filling never submits.

- **Fill from Provn** (button, no AI key): Northwind's page opens that window itself.
- **Through the assistants** (your AI key): ask Northwind's assistant to fill the form. After a consent card, the Northwind hiring desk asks the Provn job board agent, which has one shared action, `share_application`. The chat then shows a button that opens the Provn window.

What is agent-to-agent: the fixed request ("share the applicant's saved details into the application form") and the reply (approved or cancelled). What is not: the details. They go from the Provn window to the Northwind page by `postMessage`, browser to browser, so no model, agent request or agent result carries your name, email, links or resume text. Each side accepts a message only from the other's exact origin and from the expected window.

## What the recruiter's server keeps

Name, email, resume text, repository and demo links, check results, the interview's code snippets and answers, how long each answer took, and tab-leave and paste counts. It is deleted after 30 days, or at once with the delete link. Link and delete tokens are stored only as hashes.

## Try the job board

1. Open https://provn-jobs.provn-apply.workers.dev/.
2. You can read the jobs and press **Select this job** without any AI key.
3. To use the assistant, add your own Gemini API key in the AI model settings on the page.
4. Ask, for example, "Which jobs are open?", "How do I apply?" or "What does Northwind Labs say applicants need?"
5. To try drafting, paste made-up or real resume text into the resume box, then ask "Tailor my resume for the backend job."

## Drafting from your resume

- Your saved details, resume box and draft are kept in this browser only. **Clear saved details, resume and draft** removes them.
- When you ask for a draft, the resume text goes to the AI provider you chose. Before that, code removes emails, phone numbers, links and the name and email you typed. This is best effort: it can miss some, and it does not remove addresses, employers or names of other people.
- Your name, email and link fields are never given to an agent.
- A second agent, `tailoring_writer`, picks the project closest to the job's summary and a quote for each of the job's skills. Code refuses a skill the job does not ask for or your resume does not mention, and a project title or quote that is not in it, and builds the draft from your own whole lines. A quote from a bare skill list gives way to a line about your work. It checks words, not truth or meaning: a line such as "no React experience" still mentions React.
- The draft stays on the page for you to edit or copy. Nothing is sent from it.
- If you paste a resume into the chat instead, it has already gone to the provider. The assistant is told to ask you to use the box.

## Linked sites

Each site's assistant can ask the other's:

| From | To | What the partner can do |
| --- | --- | --- |
| Job board | `https://provn-careers.provn-apply.workers.dev/provn_hiring_desk` | Read the roles and applicant requirements |
| Northwind | `https://provn-jobs.provn-apply.workers.dev/provn_job_board` | Open the Provn share window described above |

- A consent card shows the partner's name, its address and the first 140 characters of the request before anything is fetched. **Always allow** skips the card for partners on that host until the page is reloaded.
- The assistants are told to keep requests under 140 characters with no personal details or resume text. The runtime does not filter requests, so check the card.
- The partner's network runs in your browser on your key. A call costs more than the card's token estimate.

## Try the career page

1. Open https://provn-careers.provn-apply.workers.dev/.
2. You can read the three roles, fill the form and run the sample without any AI key.
3. The assistant there takes your own Gemini API key. It answers questions such as "What skills does the backend role need?" and can ask Provn to fill the form.

The career site's server (a Cloudflare Worker with a D1 database) checks the code and runs the interview.

## Using a Google Cloud Agent Platform key

The assistants use a Google AI Studio key by default. Either site also accepts an API key for Google Cloud's Agent Platform (formerly Vertex AI):

1. Open **AI model settings** and paste the key first. The page fills in the AI Studio settings for it.
2. Open **Advanced settings** and replace them:
   - Model: `google/gemini-3.8-flash`
   - Provider URL: `https://aiplatform.googleapis.com/v1/projects/<PROJECT_ID>/locations/global/endpoints/openapi`, with your own Google Cloud project ID in place of `<PROJECT_ID>`.
3. Select **Save and start**.

The key and the project ID are saved in your browser and sent to Google, not to this site. Such a key acts as the service account it is bound to, so give that account no more access than it needs. The page allows only the `aiplatform.googleapis.com` address, not regional ones.

## Where the AI runs, and who pays

An "agent" here is an AI model that can use a few actions the page offers. The job board's can read the job list, select a job, read your stripped resume text and write the draft box. Northwind's can read the roles and what applicants need. Neither can submit, send, get a code or run a check.

Across sites, the job board is offered Northwind's roles read, and Northwind is offered the job board's share action, which only opens a window where you decide. Each is offered to that one web address and no other.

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

To run the whole flow locally, start the recruiter Worker with a local database on port 8787, and the job board on port 8080, in two terminals:

```sh
npx wrangler d1 execute provn-careers --local -c recruiter/wrangler.jsonc --file recruiter/schema.sql
npx wrangler dev -c recruiter/wrangler.jsonc --port 8787
```

```sh
node vendor/agentic-web/skills/agentify-website/scripts/serve_site.mjs jobboard/public
```

On `localhost`, **Apply on Northwind's site** and **Fill from Provn** use these two ports. The assistants' calls to each other still name the live sites.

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

The two addresses are written into each site: `jobboard/public/share.js` and `recruiter/public/fill.js`, `roles.js`, both `index.html` policies, both `.hocon` files and `agent-manifest.json` files (then rebuild), `recruiter/wrangler.jsonc` and `recruiter/public/bridge/bridge-actions.js`. Change them if yours differ.

## What is in the repository

| Path | What it is |
| --- | --- |
| `jobboard/wrangler.jsonc` | Cloudflare Worker settings for the job board |
| `jobboard/public/index.html`, `styles.css` | The page |
| `jobboard/public/app.js` | The jobs and the page logic |
| `jobboard/public/quick.js` | Quick apply (demo, stays in the browser) |
| `jobboard/public/share.js`, `share.html`, `share-page.js` | The window that shares saved details with Northwind |
| `jobboard/public/bridge/bridge-actions.js` | The share action offered to Northwind. Written by hand |
| `jobboard/public/profile.js` | Removes contact details and checks a draft's claims |
| `jobboard/public/site-actions.js` | The actions the agent may use |
| `jobboard/public/site.js` | Starts the assistant |
| `jobboard/public/agent-platform.js` | Sends an Agent Platform API key in the header Google reads |
| `jobboard/public/provn_job_board.hocon` | Source of the agent's instructions and tools |
| `jobboard/public/agent-manifest.json`, `links.json`, `_headers` | Agent settings, linking and HTTP headers |
| `recruiter/` | The career site, laid out like `jobboard/`, with its agent in `public/provn_hiring_desk.hocon` |
| `recruiter/src/`, `schema.sql` | The server: API, code checks, questions, sample data, database tables |
| `recruiter/public/apply.js`, `form.js`, `fill.js` | Northwind's application form, sending, and receiving details from Provn |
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
