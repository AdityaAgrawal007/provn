---
name: Provn
description: Marked proof. Every skill is a claim waiting to be proofed.
colors:
  proof-stock: "#f7f8fb"
  sheet-white: "#ffffff"
  ultramarine: "#2433b8"
  proof-magenta: "#d6116e"
  ink: "#14161f"
  soft-ink: "#4a4f63"
  hairline: "#d5d8e6"
  field-stroke: "#7d829b"
  blue-wash: "#eef0fa"
  inactive-fill: "#eceef6"
  inactive-stroke: "#c3c7da"
  northwind-green: "#0b5d52"
  northwind-amber: "#ffc83d"
  northwind-ink: "#10211e"
  northwind-soft-ink: "#45574f"
  northwind-rule: "#cbd9d5"
  northwind-pale: "#eef4f2"
  northwind-mast-rule: "#3c7d74"
  northwind-field-stroke: "#6d827a"
typography:
  display:
    fontFamily: "Schibsted Grotesk, Arial, sans-serif"
    fontSize: "40px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Schibsted Grotesk, Arial, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: "Schibsted Grotesk, Arial, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.15
  lead:
    fontFamily: "Libre Franklin, Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Libre Franklin, Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Libre Franklin, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.5
  northwind-display:
    fontFamily: "Libre Franklin, Arial, sans-serif"
    fontSize: "clamp(36px, 6vw, 68px)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  northwind-headline:
    fontFamily: "Libre Franklin, Arial, sans-serif"
    fontSize: "30px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  northwind-body:
    fontFamily: "Libre Franklin, Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
rounded:
  none: "0px"
  sm: "4px"
  round: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
  xl: "24px"
  note: "28px"
  gutter: "40px"
components:
  bar:
    backgroundColor: "{colors.ultramarine}"
    textColor: "{colors.sheet-white}"
    height: "56px"
    padding: "0 24px"
  job-row:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink}"
    padding: "16px 24px"
  job-row-hover:
    backgroundColor: "{colors.blue-wash}"
  job-row-selected:
    backgroundColor: "{colors.ultramarine}"
    textColor: "{colors.sheet-white}"
  input:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "42px"
    padding: "0 12px"
  button-disabled:
    backgroundColor: "{colors.inactive-fill}"
    textColor: "{colors.soft-ink}"
    rounded: "{rounded.sm}"
    height: "42px"
    padding: "0 18px"
  query-mark:
    backgroundColor: "{colors.sheet-white}"
    textColor: "{colors.proof-magenta}"
    rounded: "{rounded.round}"
    size: "36px"
  northwind-masthead:
    backgroundColor: "{colors.northwind-green}"
    textColor: "{colors.sheet-white}"
  northwind-check-panel:
    backgroundColor: "{colors.northwind-pale}"
    textColor: "{colors.northwind-ink}"
    rounded: "{rounded.none}"
    padding: "16px 20px"
---

# Design System: Provn

## Overview
**Creative North Star: "Marked Proof"**

Every skill is a claim waiting to be proofed. The page reads like a printer's proof: cool stock, ink text, hairline rules, and correction marks in the margin that stay until the code is checked. The proof of work is what a visitor notices first. It is an operating surface, not a card-grid job portal with a chat box.

The system holds two identities on two origins. Provn is the proofing desk: ultramarine bar and selection, magenta marks, Schibsted Grotesk headings. Northwind Labs is a made-up employer with its own look: a deep green field, one amber compass, Libre Franklin throughout and square corners. The two must never be mistaken for one company.

Confirmed rejections: a generic AI-app look, a stiff HR portal, anything too playful or too busy.

**Key Characteristics:**
- Flat surfaces separated by hairline rules.
- Magenta is reserved for proof marks.
- Each claim is joined to its margin note by a drawn leader and query mark.
- Status is written out in words; there are no scores.
- Northwind shares none of Provn's marks or ultramarine.

## Colors
A cool print palette with one working blue and one correction ink; Northwind has a separate green and amber set.

### Primary
- **Ultramarine** (`ultramarine`): the top bar, the selected job, links, focus outlines, text selection and caret, and the assistant's primary controls.

### Secondary
- **Proof Magenta** (`proof-magenta`): the margin rule, leader lines, wavy underlines, query marks, check boxes and the "Not checked yet" status.

### Neutral
- **Proof Stock** (`proof-stock`): the page and the claim column.
- **Sheet White** (`sheet-white`): the job list, the proof margin, inputs and chat.
- **Ink** (`ink`) and **Soft Ink** (`soft-ink`): text, and secondary text.
- **Hairline** (`hairline`): rules between jobs and claims.
- **Field Stroke** (`field-stroke`): input borders.
- **Blue Wash** (`blue-wash`): job hover and reply bubbles.
- **Inactive Fill and Stroke** (`inactive-fill`, `inactive-stroke`): disabled controls; the stroke also frames the chat.

### Northwind (separate company)
- **Northwind Green** (`northwind-green`): masthead, links, focus, assistant primary controls.
- **Northwind Amber** (`northwind-amber`): the compass mark, text selection, and focus on the green field. Nowhere else.
- **Northwind Ink, Soft Ink, Rule, Pale** (`northwind-ink`, `northwind-soft-ink`, `northwind-rule`, `northwind-pale`): text, secondary text, inner rules, and the check panel and reply bubbles.
- **Mast Rule and Field Stroke** (`northwind-mast-rule`, `northwind-field-stroke`): the line under the masthead bar, and control borders.

### Named Rules
**The Correction Ink Rule.** Magenta marks something awaiting proof. It is never a button, link or decoration.

**The Two Companies Rule.** No Provn color, margin mark or display face appears on Northwind, and no Northwind green or amber appears on Provn.

## Typography
**Display Font:** Schibsted Grotesk 700 and 800 (Arial fallback), Provn only.
**Body Font:** Libre Franklin 400 and 600 (Arial fallback); 800 carries Northwind's headings.

Both are self-hosted Latin woff2 files under each site's `fonts/`, so the policy stays `'self'`.

### Hierarchy
- **Display** (800, 40px, -0.015em; 32px at 760px and below): the chosen job title.
- **Headline** (700, 28px): each claimed skill.
- **Title** (700, 16px to 22px; 17px for job titles): list, margin and section headings. The bar wordmark is 800 at 23px.
- **Lead** (400, 18px, at most 62ch): the job summary.
- **Body** (400, 15px/1.5): default Provn text.
- **Label** (600, 14px): field labels and controls. Captions and notes run 13px to 14px at 400.
- **Northwind** (`northwind-display`, `northwind-headline`, `northwind-body`): hero, section heads at 30px (role titles 23px), and 16px body with measures of 60ch to 68ch.

## Layout
Provn is a full-height work board: a 300px job list, a claim column, and a fixed proof margin (`clamp(340px, 34vw, 492px)`) drawn as one white column with a 2px magenta edge running the whole work area. Every row uses the same two tracks, so each claim lines up with its note. Claim padding is 40px; the margin is 28px to 30px. The assistant sits in the claim column.

At 1180px and below the list narrows to 260px and each note moves under its claim, ruled off with 2px magenta. At 760px and below everything is one column, ordered list, job, margin, assistant, with 20px padding.

Northwind is a centred 1120px document with 32px padding: masthead and hero, then roles as ruled rows split 5fr to 7fr, requirements, and the assistant (760px measure). At 760px and below the rows stack and padding is 20px.

## Elevation & Depth
No shadows. Depth is tonal (stock against white on Provn, pale panels on Northwind) and structural (1px hairlines, 2px mark and section rules).

## Shapes
Provn uses a gentle 4px radius on controls, chat and dialogs; the job list and claims are unrounded full-width rows. The only circle is the 36px query mark. Its drawn forms are the wavy underline, the leader line with its caret head, and the 13px outlined check box. Northwind is square everywhere, with 2px ink rules and the clipped-arrow compass.

## Components

### Buttons
Quiet and literal.
- **Job select:** an underlined ultramarine text button whose hit area covers the whole job row; reads "Selected" without underline once chosen.
- **Unavailable action:** 42px, inactive fill and stroke, soft ink, and truly disabled.
- **Assistant:** Send is filled with the site's primary; secondary runtime buttons are white with a field-stroke border.

### Inputs
42px, 1px field stroke, 4px radius (square on Northwind), 12px inline padding, soft-ink placeholder. Disabled: inactive fill and stroke with a caption saying why.

### Navigation
A single bar. Provn: 56px ultramarine, wordmark, current place underlined with 3px white, demo notice and one jump link; the place label hides on phones. Northwind: compass, name and one jump link on green.

### Job row
White row with hairline separators; blue wash on hover; solid ultramarine with white text when selected; 3px inset focus outline around the whole row (white when selected).

### Claim and margin note (signature)
The skill name with a magenta wavy underline, a leader line with a caret running to a circled "?" on the margin rule, and opposite it the status in words with an outlined check list. When a job opens the marks are written in from the left (0.5s, note delayed 0.12s); no motion under reduced-motion.

### Northwind role row
Two columns between 2px ink rules: role facts, and a pale square panel listing each skill (800) with what is looked for. The application form follows the requirements: square fields in one 760px column, typed by hand, with a filled green button only for review and send.

### Quick apply and share window (Provn)
The quick apply form uses the same fields as the saved details, under a claim-column heading with its note in the margin. A job row says how it is applied to; "Quick apply" sits in a 4px outlined tag. The share window is one narrow column listing each value before a filled ultramarine "Share with Northwind" and an outlined Cancel.

### Interview and review pages (Northwind)
One narrow column in Northwind's look. The interview shows one question at a time with its code, a countdown in words and the counts it records. The review page puts a mismatch between the two sets of check results first, in an inverted block, then flags, checks, answers and the decision. Sample data is labelled in a bordered box.

### Assistant and dialogs
The runtime is themed only from outside through `--ns-*` variables and overrides under `#agent-app`. The review dialog has a two-column detail list and an outlined decline button so the two choices differ.

### Focus
3px solid outline in the site's primary, 2px offset; white on Provn's bar, amber on Northwind's masthead.

## Do's and Don'ts

### Do:
- **Do** keep magenta for proof marks and their status.
- **Do** join every claim to its note, on the margin at wide widths and directly under it when narrow.
- **Do** state status in words, such as "Not checked yet", and never label something as working before it does.
- **Do** keep surfaces flat and separate them with rules and tone.
- **Do** keep Northwind square, green and clearly another company.

### Don't:
- **Don't** show scores, or claim a check that is not running.
- **Don't** turn jobs into a card grid with a chat box beside it.
- **Don't** use Provn's marks, ultramarine or Schibsted Grotesk on Northwind.
- **Don't** load fonts or styles from another origin.
- **Don't** edit `public/runtime/`; theme it from outside.
