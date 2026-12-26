# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, equally important:

- Job applicants, who pick a job, ask what it needs, and draft, edit and approve an application.
- Recruiters, who read the evidence about an applicant's code, answer flags and decide.

Hackathon judges try both sides, often on a laptop, sometimes from screenshots or video only.

## Product Purpose

Provn lets an applicant apply with proof of their work. An agent drafts an application without inventing anything, a separate recruiter site checks the applicant's code and asks about it, and a human decides.

## Positioning

The recruiter's site checks the code itself and asks timed questions about it. No AI scores or rejects anyone.

## Operating Context

Two websites on separate origins: the Provn job board and the career page of Northwind Labs, a made-up company. Each has an AI assistant that runs in the visitor's browser on the visitor's own key.

## Capabilities and Constraints

- Live today: the job board lists three made-up jobs; an applicant can draft, get a one-time code, check their repository, send, take the timed interview and delete. The career site lists the same roles, and its review page shows checks, flags and answers where a person decides. A sample run needs no key or GitHub account.
- Not verified: any run with a real model.
- Plain HTML, CSS and JavaScript with no build step for the pages.
- `public/runtime/` is copied from the upstream kit and is never edited; the chat can only be styled from outside.
- A Content-Security-Policy limits what each page may load.

## Brand Commitments

- Keep the name Provn. Everything else about the current look may change.
- Northwind Labs must look clearly like a different company from Provn.

## Evidence on Hand

Three sample jobs. No users, testimonials, metrics or logos. Do not invent any.

## Product Principles

- A human always decides.
- Never claim more than the site does today.
- Say plainly what goes to the AI provider.
- No third-party trademarks or copyrighted material.
