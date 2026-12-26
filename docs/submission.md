# Provn: submission notes

Deadline: 11 Jan 2027, 9:30 PM IST. Target: 9 Jan. Keep both sites up until 19 Jan 2027, 6:30 AM IST.

**Only you can do these:** record the video, upload it (public, YouTube), and press Submit.

## Text description

**Provn: apply with proof.** A job application can claim anything, and an AI can now write the claims. Provn makes the applicant show the work.

On the Provn job board an applicant picks a job, and an assistant running in their own browser, on their own AI key, drafts an application by quoting lines from their resume. Code refuses a skill the resume does not mention. The applicant edits the draft, gets a one-time code and commits it to their public repository to show they can change it.

The employer's site, a separate website for the made-up company Northwind Labs, then checks the repository itself: that it exists, that the code is in it, that each claimed skill appears in the source, and that the demo answers. It does not trust the report the applicant's page sends. A difference is shown to the recruiter first. The applicant then gets timed questions about functions in their own code, built from fixed templates, hidden until each one is started and timed by the server. A person reads everything and decides. No AI scores or rejects anyone, and the employer's server calls no AI.

The two sites are linked through the open agentic web: the job board's assistant asks the employer's agent about roles, after the visitor agrees on a consent card. The assistant cannot send an application, get a code or run a check; only the applicant's own button presses can.

Try it without a key or an account: press **Try the sample run** on the job board, and turn on **Try to cheat**.

- Job board: https://provn-jobs.provn-apply.workers.dev/
- Employer site: https://provn-careers.provn-apply.workers.dev/

In this demo the applicant also receives the recruiter's review link, so one person can see both sides. The jobs, the company and the sample applicant are made up.

**Limits.** The checks look for evidence in the code; they do not measure skill. Tab and paste counts come from the applicant's browser and can be avoided. The assistants have been tested with a scripted model, not a real one. Checking a real repository depends on the code host's rate limits.

*Before pasting: update the last two sentences if you have since tried a real model or set `GITHUB_TOKEN`.*

## Screenshots

In `docs/screenshots/`, taken from the live sites with sample data only.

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

## Video script (about 1 minute 45 seconds)

You speak; the screen shows the real sites. Practise once with a timer. Before recording, run through the sample once, then start fresh.

| Time | On screen | You say |
| --- | --- | --- |
| 0:00 | A timed interview question with its code and countdown | "This is a question about the applicant's own function, on a three minute clock. They did not see it until this moment." |
| 0:10 | Job board, sample run, the list of check results | "Anyone can write 'I know Python' in an application. In Provn, the employer's site reads the code and checks it itself." |
| 0:23 | Turn on "Try to cheat", open the review, send | "Now I'll cheat. My page will report that everything passed, including a skill nobody checked." |
| 0:37 | Open "See what the recruiter sees": the dark block at the top | "The employer ran the checks again, did not take my word, and put the difference at the top." |
| 0:50 | Open the interview, read the rules, press Start, type an answer | "The questions come from fixed templates on my functions. The server keeps the time, and counts when I leave the tab or paste. I'm told that before I start." |
| 1:10 | Review page: answers with timing, choose Shortlist, Save | "The recruiter reads my answers. No score, and no AI decides. A person does." |
| 1:22 | Job board: the proof margin, then the resume box and assistant | "On the job board each required skill stays marked until its code is checked. An assistant in my browser, on my own key, can draft from my resume. It cannot send anything." |
| 1:37 | Sent applications, press Delete | "I can delete my application at any time. Provn: apply with proof." |

Recording notes:

- Record only the page, not the browser's address bar, tabs or bookmarks. No music.
- Keep the assistant's **AI model settings** closed and out of frame: it names other companies.
- The sample repository address on screen contains a code host's domain name. Scroll past it quickly or crop it, if the rules on third-party marks are read strictly.
- Say only what you see. Do not say the assistant was tested with a real model unless you have done it.
