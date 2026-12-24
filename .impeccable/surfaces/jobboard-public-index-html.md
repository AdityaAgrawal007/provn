---
version: 1
slug: "jobboard-public-index-html"
primary_target: "jobboard/public/index.html"
related_targets: ["recruiter/public/index.html"]
---

# Surface brief: job board and Northwind career page

Scope: redesign jobboard/public and recruiter/public. Mode: Operate (code-led). Audience: applicants, recruiters, hackathon judges on a laptop, screenshot or video.
Job: pick a job, see what it needs and how it will be checked, ask the assistant.
Priority (user): proof of work is noticed first. Must avoid (user): generic AI-app look, stiff HR portal, too playful, too busy.
Constraints: keep all behaviour, ids and data-ns-slot elements; runtime/ never edited; CSP stays 'self' for styles and fonts (self-hosted woff2, approved by user); claim nothing that is not built; no scores.

## Direction contract
THESIS: Every skill is a claim waiting to be proofed; refuses the card-grid job portal with a chat box.
OWN-WORLD: Proof stock #f7f8fb, ultramarine #2433b8 bar and selection, magenta #d6116e only for proof marks, ink #14161f; Schibsted Grotesk headings, Libre Franklin text; flat, hairline rules, correction marks. Northwind: its own solid colour field and masthead, clearly another company, no Provn margin marks or ultramarine.
STORY: The visitor sees the jobs, picks one, reads how each skill would be proved, asks the assistant.
FIRST VIEWPORT: The sketch .impeccable/mocks/decision/assigned.html: top bar, job list left, chosen job centre, fixed proof margin right listing each skill "Not checked yet", small assistant input. Without a choice, the centre and margin invite one. Narrow screens stack list, job, margin, assistant.
FORM: Marked proof (grounded candidate 3 of 7), seed: seed:d18c61b046b9e053. Signature: margin marks joined to each claim.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
