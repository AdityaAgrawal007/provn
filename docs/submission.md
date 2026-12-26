# Provn: submission notes

Deadline: 11 Jan 2027, 9:30 PM IST. Target: 9 Jan. Keep both sites up until 19 Jan 2027, 6:30 AM IST.

**Only you can do these:** record the video, upload it (public, YouTube), and press Submit.

## Text description

**Provn: apply with proof.** A job application can claim anything, and an AI can now write the claims. Provn makes the applicant show the work.

On the Provn job board an applicant picks a job, and an assistant running in their own browser, on their own AI key, tailors their resume by quoting lines from it. Code refuses a skill the resume does not mention.

The board shows the problem and the fix side by side. A made-up company, Bluepeak Systems, has a demo Quick apply: the saved details are already in the form, and nothing is sent anywhere. The made-up Northwind Labs does what many listings do: it sends you to its own site, where you type everything again. There, the applicant can let Provn fill the form: a Provn window lists exactly what will be shared, and after one click it goes browser to browser, never through a model.

Northwind then checks the repository itself: that it exists, that a one-time code is in it, that each claimed skill appears in the source, and that the demo answers. It does not trust the report the applicant's page sends. A difference is shown to the recruiter first. The applicant then gets timed questions about functions in their own code, built from fixed templates, hidden until each one is started and timed by the server. A person reads everything and decides. No AI scores or rejects anyone, and the employer's server calls no AI.

The two sites are linked through the open agentic web: each assistant can ask the other's after a consent card. The job board's asks about roles; Northwind's asks Provn to open the share window. No assistant can submit or send an application, get a code or run a check.

Try it without a key or an account: press **Try the sample run** on Northwind's site, and turn on **Try to cheat**.

- Job board: https://provn-jobs.provn-apply.workers.dev/
- Employer site: https://provn-careers.provn-apply.workers.dev/

In this demo the applicant also receives the recruiter's review link, so one person can see both sides. The jobs, the companies and the sample applicant are made up.

**Limits.** The checks look for evidence in the code; they do not measure skill. Tab and paste counts come from the applicant's browser and can be avoided. The assistants have been tested with a scripted model, not a real one. Checking a real repository depends on the code host's rate limits.

*Before pasting: deploy both sites, and update the last two sentences if you have since tried a real model or set `GITHUB_TOKEN`.*

## Screenshots

In `docs/screenshots/`, taken from the live sites with sample data only. **They predate Quick apply and Northwind's own form; retake 01 to 05 after deploying.**

| File | Shows |
| --- | --- |
| `01-job-board.png` | The job board |
| `02-job-selected-proof-margin.png` | Each required skill marked "Not checked yet" |
| `03-sample-run-cheat-switch.png` | The sample run with "Try to cheat" on |
| `04-review-before-sending.png` | Everything that will be sent, before sending |
| `05-sent-and-sample-checks.png` | The server's own check results |
| `06-interview-rules.png` | What the interview records, said before it starts |
| `07-interview-question.png` | A timed question about the applicant's function |
| `08-review-tampered-flag.png` | The mismatch the recruiter sees first |
| `09-review-checks.png` | The server's checks |
| `10-review-answers.png` | Answers with their timing |
| `11-human-decision.png` | A person decides |

## Video script (about 1 minute 50 seconds)

You speak; the screen shows the real sites.

**The demo applicant** is in `docs/demo-resume.txt` (made up): 6 skills, 3 projects. Bluepeak asks for TypeScript, React and CSS, and its work is like TailorCV. Northwind's Backend role asks for Python, FastAPI and SQL, and the closest project is Aesculapius.

**Before recording:**

1. Paste `docs/demo-resume.txt` into the resume box and save the name Alex Demo and the email. For the repository use https://github.com/AdityaAgrawal007/project_Aesculapius.
2. Set up the assistant with your AI key, out of frame. Ask it once for each job and read the draft: a real model may pick differently from the tests.
3. On Northwind, get the one-time code, commit it as `provn-verify.txt` in the top folder of that repository, and try **Check my evidence**. SQL shows **Not checked** for this repository; that is expected.
4. Practise once with a timer, then start fresh.

| Time | On screen | You say |
| --- | --- | --- |
| 0:00 | Northwind's empty application form | "You found a job on a portal. It sent you to the company's site. Now type everything again." |
| 0:10 | Job board, the Bluepeak job, ask "Tailor my resume for this job", the marked picks | "One resume, six skills, three projects. For this job it marks TypeScript, React and CSS, and names TailorCV, in my own words." |
| 0:28 | The filled Quick apply form | "Where the portal holds your details, you read and submit. This is a demo company, and nothing is sent." |
| 0:36 | Ask "Tailor my resume for the Northwind backend job", the marked picks | "Same resume, other job: Python, FastAPI, SQL, and Aesculapius." |
| 0:48 | Northwind's Backend form, Fill from Provn, the list, press Share | "For the other kind, Provn fills the form. I see exactly what is shared, and it never passes through an AI." |
| 1:00 | Check my evidence, the results | "Northwind checks the code itself. SQL says not checked, and it says so instead of guessing." |
| 1:14 | Send, interview rules, press Start, type an answer | "Then timed questions about my own functions, from fixed templates." |
| 1:28 | Review page, choose Shortlist, Save | "A person reads it all and decides. No score, and no AI decides." |
| 1:40 | Sent applications, press Delete | "I can delete it at any time. Provn: apply with proof." |

If GitHub's rate limit stops the check, use **Try the sample run** with **Try to cheat** for 1:00 to 1:40, and say it is the sample.

Recording notes:

- Record only the page, not the browser's address bar, tabs or bookmarks. No music.
- Keep the assistant's **AI model settings** closed and out of frame: it names other companies.
- The repository address on screen contains a code host's domain name. Scroll past it quickly or crop it, if the rules on third-party marks are read strictly.
- Say only what you see. The tailoring part needs a real model run: do not record it as done if it was not.
