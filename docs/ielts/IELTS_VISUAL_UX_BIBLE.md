# Brains Heist IELTS Visual & UX Bible

**Status:** CANONICAL DESIGN CONTRACT — repository acceptance policy
**Version:** 1.43.1
**Effective date:** 2026-12-29\
**Scope:** All Brains Heist IELTS routes, embedded IELTS views, student experiences, teacher workspaces, school and platform administration, screeners, practice tasks, exam interfaces, results, feedback, billing and responsive states.  
**Audience:** Designers, frontend developers, maintainers, Codex/AI coding agents, QA, product reviewers.

> **Mandatory rule:** Read this Bible, [the IELTS Diagnostic Bible](./IELTS_DIAGNOSTIC_BIBLE.md), and [the Themely token reference](./IELTS_DESIGN_SYSTEM_THEMELY.md) before creating or modifying any IELTS interface.

## 1. Authority and conflict resolution

This file is the **source of truth for IELTS visual and UX presentation**. The [IELTS Diagnostic Bible](./IELTS_DIAGNOSTIC_BIBLE.md) remains the **higher authority** for academic meaning, grading, scoring, evidence, readiness estimates, access rules, privacy, assessments, review publication, assignment eligibility and workflow safeguards. A design decision must never alter or imply an exception to those rules. Server-side authority always remains server-side.

**Order of precedence:** (1) security/access and Diagnostic Bible invariants; (2) this Visual & UX Bible; (3) `IELTS_DESIGN_SYSTEM_THEMELY.md` and actual semantic CSS tokens; (4) page-specific implementation details; (5) legacy styling. In case of disagreement, explicitly resolve it in the PR, never silently bypass a higher authority.

This is a *governance document*, not evidence that every screen has passed visual QA. A token migration or green build alone does **not** establish pixel-perfect acceptance.

## 2. Product design character

**Identity:** Evidence Blue — calm, premium, credible, academically rigorous, inviting and readable. Brains Heist IELTS should feel like **one product** regardless of role or skill, not separate microsites.

- Prioritize one obvious next step and clear navigation context.
- Establish hierarchy through spacing, typography and surfaces, not decorative color overload.
- Use clear, concrete, student-safe copy. Never promise an official IELTS result or invent evidence.
- Minimize form friction without hiding the reason, eligibility, prior-use or review safeguards.
- Prefer a light academic canvas. Retain restrained distinctive hero treatments for Prime and low-distraction exam/recording modes.
- No speculative progress labels, decorative “mastered” badges, fake completed states, invented grades, or misleading gamification.

## 3. Themely tokens and source of truth

**Reference:** [Themely — Evidence Blue](./IELTS_DESIGN_SYSTEM_THEMELY.md). **Runtime tokens:** `src/styles/ielts-design-system.css`. **Page implementation:** `src/styles/ielts-experience.css` and existing IELTS-scoped stylesheets. Use semantic variables rather than hardcoded arbitrary colors.

| Purpose | Semantic token | Value |
|---|---|---|
| Canvas | `--bh-ielts-background` | `#F5F7FC` |
| Main surface | `--bh-ielts-surface` | `#FFFFFF` |
| Secondary surface | `--bh-ielts-surface-muted` | `#F5F8FC` |
| Primary ink | `--bh-ielts-foreground` | `#15243A` |
| Muted ink | `--bh-ielts-foreground-muted` | `#4C6076` |
| Primary action | `--bh-ielts-primary` | `#1746B0` |
| Primary action text | `--bh-ielts-primary-foreground` | `#FFFFFF` |
| Secondary action | `--bh-ielts-secondary` | `#EEF3FA` |
| Secondary action text | `--bh-ielts-secondary-foreground` | `#284B72` |
| Accent/focus | `--bh-ielts-accent`, `--bh-ielts-focus` | `#0E7490` |
| Borders | `--bh-ielts-border` | `#DCE5EF` |

Type: **IBM Plex Sans**, fallback Inter/system sans. Base 16px, small 14px; headings weight 700 and tracking `-0.02em`; typical body line-height 1.6. Spacing follows the 4/8/16/24/32/48px scale. Radius: 10/13/24px and pill 999px. Shadows use the three `--bh-ielts-shadow-*` tokens.

Preserve separate semantic success/warning/error treatment. Status must be expressed **in text and accessible metadata**, not color alone. Strong colored surfaces must be contrast-tested against actual foregrounds. Avoid global element selectors that recolor the non-IELTS Brains Heist game, and never normalize all colored cards if doing so obscures academic or workflow state.

### Token changes

To change branding, update the Themely specification, CSS variables, and this document **in the same reviewed PR**. Record the reason, affected components, contrast evidence and screenshots. Do not create page-local competing palettes or silently change token meanings.

## 4. Global page shell and layout

- **Header:** Brains Heist IELTS branding, current area, suitable breadcrumb/back navigation. On school screens show school/programme identity only where authorized.
- **Hero:** page title + purpose + one primary action if appropriate. Compact enough that meaningful content remains visible.
- **Content hierarchy:** summary or status, task/evidence content, then supporting history or secondary actions. Critical warnings appear beside the control they govern.
- **Navigation:** the teacher tab bar (section 13.12: Today, Reviews, Students, Speaking, then the management tabs) is the canonical top-level structure, and Today's IELTS map lists the same destinations. Within the Practice Desk keep the genuine Practice history / Assign targeted practice / School assignments controls. Avoid redundant parallel sidebars or nav duplicates.
- **Content width:** readable prose generally 65–75 characters per line; practical workspace max-width around 1100–1200px; long forms use a narrow column with contextual evidence alongside only where space allows.
- **Density:** dashboards may use a tighter rhythm; reading, writing and review content need breathing room. Tables use real headings and horizontal scrolling on small screens rather than clipping.
- **Spacing:** use theme scale, consistent panel padding and section rhythm. Do not impose viewport-height scroll traps on embedded content.

## 5. Reusable component contracts

**Buttons:** one high-priority filled primary action per decision area; secondary actions quieter; links for navigation. Expose loading, disabled, failure and retry states. Disabling requires a nearby explanation when the user could reasonably act to unblock.

**Cards and panels:** white surface, subtle border, restrained shadow, theme radii. Distinguish selectable cards (keyboard-operable, selected state) from passive information panels. Never rely on a hover-only affordance.

**Forms:** labels remain visible, required/optional status explicit, helper/error text adjacent and associated with controls, entered data preserved on validation failure. Confirm irreversible actions. Respect existing academic preconditions.

**Tabs:** semantic buttons with `aria-selected`/`aria-pressed` (as appropriate), clearly visible active state, keyboard focus, stable tab content. Preserve routing and authorization semantics.

**Status and feedback:** distinguish `not started`, `started`, `submitted`, `meaningfully completed`, `review pending`, `review finalized`, and `feedback shared`. No UI decoration may collapse them into a single “done” state. Reading/Listening objective results must never be presented as teacher-reviewed feedback.

**Tables:** captions/headings, empty/loading/error states, sortable state announced when sortable, readable dates, and consistent compact typography; do not put protected answers in unauthorized views.

**Dialogs, menus and notices:** predictable focus management, escape/close behavior where safe, clear scope/action consequences, readable destructive confirmations, no overlay that blocks an in-progress exam or recording unexpectedly.

## 6. Screen-specific blueprints

### 6.1 Teacher Programme workspace
Calm Programme header and school context; the teacher tab bar of section 13.12; actionable summary first, not a wall of competing cards. Each panel has a clear owner, status and next decision. Preserve school scope, existing permissions, all live filters and real data.

### 6.2 Teacher Practice Desk
The decision flow is **select eligible student → inspect/select material → examine evidence/history/reuse restrictions → record pedagogical rationale → confirm**. Student search, page controls, eligibility, source screener link, task usage, prior assignments, repeat acknowledgement and server-side gates stay visible and functional. The evidence panel is contextual, not a mock score. Previously exposed independent-check material must not become eligible through visual changes.

### 6.3 Student Journey and assigned practice
Show immediate next action, assigned work, saved attempts and progress **with their true statuses**. Do not depict an assignment as completed when only submitted. Keep teacher-shared feedback distinct from automated objective results; explain missing evidence instead of displaying zeros or weaknesses.

### 6.4 Four skill practice flows
A consistent task header, progress orientation, answer area, save/submit action, and response states across Listening, Reading, Writing and Speaking. Accommodate passage/audio controls, timers, word counts, microphone permissions, recording preview and reconnection/interruptions without changing their governing rules. Mobile answer options must be touch-friendly and never obscure source material.

### 6.5 Screeners, exam mode and monitoring
Low-distraction exam canvas, stable timer/audio positions and honest progress. No decorative animation that competes with concentration. Warnings, connectivity, timed/locked states and accessibility must remain clear. Avoid accidental submission, losing responses, exposing answer keys or changing authorized launch restrictions.

### 6.6 Reviews and feedback
Review queues show ownership, skill, submission date, meaningful state and next action. A review editor separates evidence, provisional notes and finalized/shared feedback. Explicitly preserve when only school admin/admin can finalize Writing/Speaking. Prevent visual language from suggesting unpublished feedback is visible to students.

### 6.7 School and platform administration
Shared light administration cards, filters, tables, and confirmation UI across Practice, Results, Analytics, Exams, Settings, Content and monitoring. Preserve embedded host navigation and school scope. Analytics placeholder screens must remain candid when evidence is absent; never fabricate trends, ranks or bands.

### 6.8 Prime and acquisition
May use a restrained high-contrast premium hero, but typography, inputs, navigation and component spacing follow the design system. Keep pricing, entitlement, checkout, limitations and screener-versus-diagnostic claims precise. Theme work does not authorize changing billing behavior.

### 6.9 Empty, error, loading and denied states
Every route must have a specific, plain-language empty state; a usable loading state; actionable error/retry path; and a clear access-denied explanation without leaking protected data. No unexplained blank screens, fake content or spinner loops.

## 7. Responsive, accessibility and motion acceptance

**Mandatory target viewport widths:** 375px, 768px, 1440px. Also inspect 320px for overflow risks and common zoom levels. Cards and forms become single-column when necessary. Navigation remains discoverable without relying on hover; tables and long passages scroll *within intended containers*. No text clipping, overlapping CTAs, side-to-side page overflow or obscured timer/recording actions.

**WCAG 2.2 AA aim:** normal text contrast at least 4.5:1; large text at least 3:1; interactive boundary/focus indicators at least 3:1 against adjacent colors where applicable. Visible focus and accessible names, clear errors, logical tab/focus order, keyboard activation, labels, live status announcements, and adequate target sizes are mandatory. Respect `prefers-reduced-motion`; meaningful loading/progress must work without animation.

No “pixel-perfect” sign-off solely from a CSS change or desktop screenshot. Verify real rendered components, conditional states, representative browsers and role-specific permissions. Keep baseline screenshots in test artifacts when available.

## 7A. Strict responsive acceptance gates — release blockers

**A responsive bug is a release blocker, not a minor cosmetic issue.** A build, token compliance or a CSS media query does not prove a working mobile/tablet experience.

- **Zero overlapping navigation labels or controls.** Every Programme tab must have its own readable and tappable box; no clipped, superimposed or inaccessible labels at any supported viewport. At narrow widths prefer a two-column tab grid, wrapping labels, or an explicitly accessible horizontal scroll control with an obvious affordance; never force a single `nowrap` row that hides destinations.
- **Zero horizontal page overflow** at 320px, 375px, 390px, 768px, 1024px and 1440px except intentional inner scroll containers for wide tables or passages. Verify at 200% browser zoom and with larger system text.
- **No action obstruction:** browser chrome, sticky footers, safe-area insets, on-screen keyboard, audio player, timers or recording controls must not obscure primary actions, validation feedback or answer inputs.
- **Visual hierarchy on phones:** back/navigation, page purpose and next action must remain usable without excessive hero padding. Preserve important academic caveats and student/school identity where relevant rather than hiding them to save space.
- **Inputs, states and reachability:** each tab, action, error, search, form and confirmation must work via touch and keyboard. Verify active, hover-equivalent, focus, disabled, loading, empty and error states; selection remains recognizable without color alone.
- **Evidence is mandatory:** for each redesigned page family capture or review actual browser renderings at phone (375px), tablet (768px) and desktop (1440px), with a written pass/fail record covering navigation, overlap, clipping, scroll, focus, readable contrast and form interaction. Source inspection, screenshots of just one page, or green automated tests alone do not satisfy the gate.
- **Failure policy:** any reproduced responsive defect requires a linked issue/patch, regression check and reviewer verification before signing off a broad UX PR. Never label the experience “pixel-perfect,” “production-verified,” or “mobile complete” while a required viewport/state is untested or failing.

**Required QA matrix:** IELTS Programme Today, Student progress, Review desk and Programme team; Practice Desk history/assign; student Journey/assigned work; four skill practice flows; reviews; screeners/exam mode; school-admin management; Prime and results. Test genuinely populated states as well as loading/error/empty states where access allows. For exam/recording views, verify no timer, audio or submission controls are obstructed.

---

## 8. UX governance: the DO NOT BREAK list

**Never touch while executing a visual-only task:** assessment calculations, eligibility/repetition/exposure guards, submission thresholds, recording duration, score/result authority, review publication rules, school isolation, authorization, Supabase schema/RLS/RPC, paid entitlement/checkout, source provenance and stored student history.

Do not remove controls because they look cluttered. Instead improve grouping and presentation while preserving accessibility and functional affordances. Do not use `!important` or attribute-matching CSS as a blanket substitute for component refactors unless narrowly scoped and verified. Avoid replacing entire working screens with static mockups.

**Change strategy:** small, surgical diffs; preserve routes, state and event handling; prefer shared components and tokens; validate each role/skill before extending; avoid regression-prone global selectors. Significant visual changes need reviewed before/after comparisons at target widths.

## 9. Implementation map

- Canonical academic rules: `docs/ielts/IELTS_DIAGNOSTIC_BIBLE.md`
- Canonical visual/UX rules: **this file**
- Theme reference and token mapping: `docs/ielts/IELTS_DESIGN_SYSTEM_THEMELY.md`
- Semantic CSS: `src/styles/ielts-design-system.css`
- Route/embedded styling: `src/styles/ielts-experience.css`
- Existing page styles: `src/styles/ielts-*.css`, `src/styles/ielts.css`
- React routes: `index.tsx`; school admin IELTS surfaces under `components/school-admin/tabs/`
- Current feature implementation: `src/pages/ielts/`, `src/components/ielts/`, `components/ielts/`

## 10. Definition of done and evidence required

A visual change is **not finished** until all are true:

1. Relevant Diagnostic Bible invariants confirmed unchanged; permissions and evidence flow verified.
2. Theme tokens and component states conform to this Bible; no arbitrary palette introduced.
3. `npm run guard:school-admin-portal`, `npm run typecheck`, `npm run security:migrations`, `npm run build`, `npm test`, and `git diff --check` pass, or failures are disclosed and resolved.
4. At 375/768/1440px, verify populated, empty, loading, validation-error, submitted, completed, and reviewed states as relevant.
5. Test student, teacher, school admin and platform admin views; school permissions and protected data boundaries remain unchanged.
6. Keyboard, touch, focus, audio, recording, contrast, zoom and reduced-motion checks completed.
7. PR contains representative screenshot comparisons and lists any unverified routes or known visual debt. No acceptance claim without evidence.
8. No production merge for a broad redesign while required browser QA is pending; draft status is appropriate.

## 11. Change-control rule for Codex and all AI agents

Before coding: **read both Bibles**, inspect the affected components and their CSS, identify higher-order academic/security invariants, plan minimal UI-only diffs, and list roles/states to QA.

After coding: report files changed, screenshots reviewed, test outcomes, remaining gaps, and whether any nonvisual behavior changed. If a request contradicts a Bible, **stop that specific change and document the conflict** rather than silently weakening a rule.

This Visual & UX Bible is versioned alongside the code. Change it only through an explicit reviewed update. The Themely reference may evolve, but this document governs visual decision-making across the whole IELTS product.


## 12. Native interaction and navigation contract — v1.1.0

This revision implements the owner's request for professional IELTS frontend quality. It strengthens component ownership and testable acceptance without changing assessment, access, data or release rules. Diagnostic Bible **1.9.0** remains authoritative. It does not certify the untested screens or production capacity.

### 12.1 Shared components

`src/components/ielts/IeltsUi.tsx` and `src/styles/ielts-ui.css` define native Evidence Blue buttons, notices, confirmation dialogs, fields, rows, statuses and panels. `IeltsSkillTrack.tsx` owns the common independent/Prime skill-card interaction. New and migrated screens consume semantic classes directly. Do not add attribute-string matching or `!important` to compensate for incorrect markup. Keep compatibility CSS only for screens that have not yet migrated and list that debt in the acceptance record.

Use the loaded IBM Plex Sans faces: **400, 500, 600, 700**. Supported weights apply to headings, badges, SVG text and body text. Do not request invented 750–950 faces. The font token/reference must change together if the supported font is intentionally changed.

### 12.2 Canonical interaction dictionary

| Area | Label | Behavior / destination |
| --- | --- | --- |
| Programme | Today / Reviews / Students / Speaking / Assign / Batches / Lessons / Exams / Team (+ School in school administration) | Section 13.12. Permissions per tab are unchanged; Speaking is open to every reviewing teacher. The same bar appears on teacher pages outside the workspace. |
| Practice Desk | Practice history / Assign targeted practice / School assignments | Preserve distinct workflows; record selected tool in the URL. |
| Class assignments | New assignment | Opens the focused creation flow. |
| Assignment overview | Filter assignments by class | Filters visible assignment records; never sets creation recipients. |
| Creation | Assign to class | Selects the actual recipients of new work. |
| Creation | Class & instructions → Materials → Review & assign | Preserve entered data across steps and return to the overview. |
| Creation | Confirm & assign to class | Available only after content, recipient, prior-use and repeat checks pass. |
| Saved draft | Retry class allocation / Allocate saved assignment | Allocates the same saved identity; never creates another record. |
| Assignment | View progress | Loads the exact authorized assignment, including closed/archived history. |
| Assignment | Close to new work | Confirm read-only consequences; preserve saved work. |
| Assignment | Archive assignment | Confirm hiding from the active list; preserve history. |
| Archived assignment | Restore as closed | Confirm it returns closed, without accepting submissions. |
| Completed skill track | View progress & feedback | `/ielts/journey`; never invent a skill base route or task ID. |
| Public skill overview | Reading / Listening / Writing / Speaking | Informational cards until a verified discovery destination exists; never dead buttons. |
| Prime | Explore IELTS Prime | Clearly describes optional access; does not promise band improvement. |

A history deep link uses the existing Programme URL with `practice=school&assignment=<saved-id>`. Targeted mode uses `practice=targeted`; history removes these two keys. Preserve other query parameters. Query parameters select presentation only: scoped services must authorize the actual school and saved assignment. Browser back/forward must restore the tool, not silently create work.

### 12.3 Failure and async-state contracts

- Preserve a successfully created assignment identity when allocation fails. The UI must distinguish saved work from confirmed class allocation. Retry the existing class-allocation operation only, with its original class; the existing server uniqueness/authorization contracts still apply.
- Draft rows expose a recovery action after reopening the screen. If creation itself has an uncertain outcome, direct the user to check the list before creating again. This frontend behavior does not claim network-level idempotency for creation; an atomic/idempotent server API requires a separately reviewed change.
- Prevent rapid-click duplicate creation and lifecycle mutations synchronously. Disabled-state rendering alone is insufficient.
- Keep detail selection authoritative while status/class filters change. An assignment absent from the filtered list is not an authorization failure or a reason to discard its detail.
- Ignore stale list/catalogue/detail responses when a newer request, school context or unmount supersedes them. Never show earlier work under a newly selected title.
- Dialogs name their consequences, trap keyboard focus, isolate background interaction, restore focus, and retain failure state until the operation succeeds or the user cancels.
- Selected materials must preserve their provenance label. Changing skill clears the old material identity and stale metadata before another selection.

### 12.4 Release evidence

Navigation tests cover unavailable, unfinished, completed and locked skill cards; assignment tests cover scoped usage, intentional repeats, partial allocation recovery, rapid clicks, history outside active lists, independent list filters, and contextual browser back/forward. Existing authorization, academic and persistence suites remain mandatory.

Finite entrance motion may remain; remove continuous CTA movement and decorative loops. Presentational animation cannot decide application state or delay save/feedback. Keep GSAP targets component-scoped and respect reduced motion.

The full rendered-screen matrix in sections 7A and 10 remains a release gate. Passing DOM tests, typecheck or a build never replaces browser/device acceptance. Record covered and uncovered families in `IELTS_FRONTEND_QUALITY_2026-10-10.md` before promoting a broad redesign. Do not silently waive this gate or declare every screen professional without evidence.

## 13. Closed-loop presentation contract — v1.2.0

This section adds the presentation rules for Diagnostic Bible 2.0.0. The Diagnostic Bible decides what these elements mean; this section decides how they look.

### 13.1 Indicative band range (Diagnostic Bible section 9.5)
- Show the range as the headline, for example **6.0–7.0**, set in the same weight as the raw score. Never show the central value alone or larger than the range.
- Always visible beside it:
  - "Indicative band range";
  - "Not an official IELTS result";
  - a confidence chip in text (for example "Confidence: low"), not colour alone;
  - the form code, the date and the raw score (for example "M1 · 29/40").
- A range bar on the 0–9 scale may show the span. It never animates up to a score.
- Ineligible evidence, such as practice, screeners or partial forms, shows the raw score and constructs, with "Indicative range needs a full mock".

### 13.2 Learning states (Diagnostic Bible section 8A.4A)
- Teacher views show the state name followed by "(provisional policy v1)" in secondary text, plus a "Why?" disclosure listing the sources, counts and dates.
- Student views use the plain section 15B.2 wording and no policy names.
- States use icon, text and colour together. "Persistent difficulty" is never red-alarm styling; use the neutral attention style plus a next-step action.

### 13.3 AI practice feedback (Diagnostic Bible section 10.5)
- Place the label "AI practice feedback — your teacher may adjust it" at the top of the feedback panel, not in a footnote.
- For learners without a school (Diagnostic Bible 10.6) the label at the top is "Brains Heist feedback — an estimate, not an official IELTS result". Never show "teacher" wording to them.
- When a teacher has confirmed the feedback, the label changes to "Checked by [teacher name], [date]".
- Quoted examples from the student's work are highlighted inline, each with one revision action.
- Practice indications appear as ranges per criterion, never as an overall band. Writing practice adds the AI estimated task band of 13.10.

### 13.4 Weekly loop batch view (Diagnostic Bible section 15B.5)
- One screen per batch, with four groups in this order:
  - needs next step;
  - improving;
  - stuck after practice;
  - practice bank gaps.
- One primary action: "Assign this week's practice".
- Shared targets show the matching extension lesson as a secondary suggestion.
- The batch view must load as one scoped, paginated read; no per-student requests.

### 13.5 Report a problem and paper capture
- Every practice task has a quiet "Report a problem" text control, reachable by keyboard, that opens a short form.
- The mock capture screen is keyboard-first: one row per student, one column per item, Tab moves to the next item, and the save state is visible per row.

### 13.6 Self-paced course (Diagnostic Bible section 10.6)
- The course is a list of chapters that fold, each holding its units in order (1.40.0, record 14.58; before that, a single winding path); the current unit is always identifiable by text ("You are here"), not only by colour or motion.
- A lesson is shown one section per card with visible step progress and Previous/Next buttons (44 px), swipe optional; every card remains readable with reduced motion.
- Celebration motion (confetti) is decorative, short, never blocks input and is skipped under reduced motion.
- Criterion estimate ranges may be drawn on a 0–9 scale bar; the bar always carries the text range and never an overall band.

### 13.9 Speaking transcripts and Part bands (Diagnostic Bible section 10.7) — v1.8.0
- Criterion colours: Fluency & Coherence blue, Lexical Resource violet, Grammar amber, Pronunciation rose. Every highlight also carries a text tag (FC, LR, GR, P with a number) and a numbered note, so meaning never relies on colour alone; a colour key with counts sits above the transcript.
- *To improve* highlights add a wavy underline; *done well* highlights do not. Tapping or pressing Enter on a highlight shows its note.
- Pronunciation words show the word, the dictionary transcription between slashes and a 44 px ▶ Play button; the source of the transcription is named in small print. Without device speech, the button is hidden.
- Teachers see transcripts open. Students see them in a collapsible section, closed by default.
- Interviews read as a dialogue: each teacher question sits on its own grey line with a "T" tag and is never coloured or marked; the colour key adds "Teacher's questions".
- Feedback made before highlights existed shows a short note instead of an empty colour key, and teachers get an "Upgrade with highlights and pronunciation" button. "Word-by-word pronunciation was not checked" replaces any claim that no words stood out.
- **Interview review is one guided screen (1.9.0).** A three-step bar (1 Listen and read, 2 Check feedback, 3 Bands and share) shows what is done. Transcripts, the feedback editor and the band panel sit in that order on one page; the AI draft starts by itself when the teacher has written nothing yet, and "Restore my notes" undoes it. Step 3 has a 0–9 half-band picker for each criterion, each Part and the Teacher Speaking band; the plain criterion average is shown as "Average of your criterion bands", never pre-filled. One "Share with student" button sends feedback and bands together; the button stays enabled and says exactly what is still missing when pressed. No message ever asks the teacher to share before grading.
- **AI estimates (1.11.0, Diagnostic Bible 10.10).** Step 3 opens with a violet bar: a spinner while AI estimates, then "AI estimates are ready" with the basis and a "Use the AI estimates" button. Each band tile shows an "AI estimate 5.5" chip and the one-line reason; the chip turns orange when the teacher's band differs. The overall panel shows the AI estimate under the criterion average. Nothing about Speaking AI estimates appears in any student view.
- **Result polish (1.12.0).** Once feedback is shared, the student page opens straight on the result hero (the "Your Speaking starting point" card stays only while waiting, or for same-form and interruption notes). People are shown by full name when stored. On phones the criterion tiles sit two by two, Part names stay readable on the dark card and the hero labels wrap left. In step 3 a short amber note appears when the Teacher Speaking band is above or below every criterion band. The AI's "Pronunciation was not assessed" placeholder can never be shared: Share lists it as still to do, and the server refuses it. Cached AI drafts written with older instructions are not reused.
- **Floating player and listening-based Pronunciation draft (1.13.0, owner request 2026-11-18).** The recording played last stays in a small bar fixed to the bottom of the interview page (play/pause, back and forward 5 seconds, position, speed, close; 44 px targets, labelled controls). It controls the clip's own audio element, never starts by itself, and the page gains bottom padding while it is open so it cannot cover Share or any other action. When the AI draft leaves the "not assessed" Pronunciation placeholder and the audio listening pass (Diagnostic Bible 10.7) listed mispronounced words, those words and tips become the Pronunciation draft with the recording they were heard in as its audio span; the teacher checks and confirms it like every other criterion. When the listening pass listed nothing, the placeholder stays, still cannot be shared, and Share tells the teacher the comment is theirs and shows the teacher-only AI listening note. No band is set and nothing is built from transcript text.
- **Words in time with the audio (1.14.0, owner request 2026-11-18).** When a recording has word times, the word being spoken is ringed and underlined in its transcript while that recording plays (never colour alone), and tapping any word, the teacher's questions included, opens a small "Play from here? 1:23" prompt with Play and Cancel (44 px targets, Escape and outside tap close it). Play opens the recording if needed and starts it at that word in the floating player. The page never scrolls by itself to follow the audio. Word times come from the transcription the AI draft already makes; a recording without them shows the teacher a "Match words to the audio" button that says it runs one extra transcription per recording. The timed words are never displayed, scored or used as evidence; they only place times on the transcript already shown, and students get them only for transcripts they may already see. Without word times the transcript reads exactly as before.
- The interview student result leads with the **Teacher Speaking band** as the hero number, then the three Part tiles and four criterion tiles, then feedback and collapsible transcripts, with "Checked by", the date, "Not an official IELTS result" and "Confidence: low".
- The student result leads with a hero card: the teacher's Part band as the headline, "Checked by [teacher], [date]" and "Not an official IELTS result", then one tile per criterion, then the transcript, then teacher feedback. Interview results show three Part tiles. No band animates up to its value.

### 13.10 Writing highlights and the AI estimated task band (Diagnostic Bible section 10.9) — v1.10.0
- Writing uses the same highlight panel as Speaking. Criterion colours: Task Response / Task Achievement teal (TR / TA), Coherence & Cohesion blue (CC), Vocabulary violet (LR), Grammar amber (GR). Each highlight carries its tag and number, and a colour key with counts sits above the essay.
- The essay keeps its paragraphs and uses the reading font. *To improve* highlights have a wavy underline. The note shows the student's words struck through, an arrow, and the correction in a green chip, so the fix is readable without colour.
- Filter buttons show All, To improve and Done well with counts.
- The AI estimated band sits in a gradient card above the criteria: "AI estimated band · Task N", the number, "Likely range x–y" directly under it, and "Not an official IELTS result". School learners see "Waiting for your teacher to confirm"; teachers see "Suggestion only · you confirm or change it in Your bands".
- Teachers see the highlighted essay open. Students see it in a collapsible section, closed by default inside the practice panel and open on the finalized result.
- The teacher's "Your bands" panel shows the AI estimate with a "Use AI bands, then check" button and an "AI estimates x · you decide" hint under the task band. Nothing is filled in automatically.
- The finalized student result uses the 13.9 hero: "Task N band" from the teacher, "Checked by your teacher, date", the earlier AI estimate in a quiet chip, criterion tiles, the essay, then teacher feedback.
- On a screener, the teacher's AI draft shows the highlighted essay under the original, with the line "Only you see these highlights".
- **Writing screener starting band (1.15.0, Diagnostic Bible 10.11).** In the teacher review a "Starting band" card sits above the next step: the AI starting band in the 13.10 gradient card (label "AI starting band · Task 2", the number, "Likely range x–y", "Suggestion only · you confirm or change it", "Not an official IELTS result"), then a band menu (44 px, 1.0–9.0 in half bands) with "Use AI band x" and, once feedback is shared, "Save starting band". A changed band shows "You changed the AI band (x → y)". Sharing an answered essay without a band shows "Choose a starting band for this essay before sharing." The student result shows the teacher's band in the same gradient card under the result heading: "Writing starting point · Task 2", the number, "Likely range x–y", and chips "Checked by your teacher", "Not an official IELTS result" and "One Task 2 essay · Confidence: low"; while waiting a quiet blue note says the starting band will appear after the teacher checks the essay. The AI band alone never appears in any student view.
- Highlights now include fixed-check findings (missing spaces, capitals, double spaces, common misspellings) styled like any other *To improve* highlight, so the filter counts can be higher.

### 13.11 Speaking practice mock with a recorded examiner (Diagnostic Bible section 10.12) — v1.16.0
- **Low-distraction recording canvas** (section 6.5): one centred card at most 640 px wide on the light canvas, no navigation chrome, no animation except a pulsing recording dot that stops under reduced motion.
- **Labels on every screen:** three pills reading "Speaking practice mock", "Recorded examiner" and "Not an official IELTS test", then the current part ("Introduction", "Part 1", "Part 2", "Part 3", "End").
- **One action per screen,** in this order: Before you start (time, quiet place, headphones, each question plays once) → the exact recording wording with "I agree, continue" → the voice-improvement question only where the school has recorded parents' agreement, with "Yes" and "No" as two equal buttons → loading the examiner's voice → sound check → room check → microphone check (record, hear yourself back) → the test → saving → Done.
- **Big targets:** main buttons are at least 56 px high and 18 px text, full width on phones. Body text on these screens is 18–20 px.
- **Recording state in text, not colour alone:** a red dot plus the word "Recording", and the time left in large tabular digits. "I've finished" stays disabled for the first 3 seconds to prevent an accidental tap. In Part 1 "Hear the question again (once)" sits beside it; using it pauses the recording and the timer while the question plays.
- **Part 2:** the cue card has a blue border and stays visible while the student prepares (one-minute timer from the server clock) and, shortened to the topic, while they speak (up to 2:00, stops by itself). A notes box is labelled "Notes (not saved)".
- **Questions are heard, not shown,** in Parts 1 and 3. The examiner's words never appear on screen apart from the cue card.
- **Connection problems** show "Waiting for connection…" with "Your answers are safe", never an error that suggests work was lost. A quiet line under the card counts answers still being saved. Leaving the page during the test asks for confirmation; the screen is kept awake where the browser allows.
- **No praise, scores or bands** anywhere in the mock or on its Done screen ("Your teacher will check them and share feedback with you"). The Journey shows a card only while a mock is ready or in progress.
- **Last screen (1.27.1).** "Done · Your answers are saved" appears only when the server confirms. Otherwise: "One more step", "We have your answers, but the last step has not finished yet. Press Try again.", a quiet line that the teacher can finish it, and one "Try again" button. In the review, the answer list also shows "Part 2 preparation: 1:35 (set time 1:00)" for teachers and "No recording for this part." for a part with no surviving audio (Diagnostic Bible 2.8.3 section 10.12).
- **Teacher panel (1.17.0).** In the Speaking studio, under the selected student, a "Speaking practice mock" card with the pill "Practice mock · Recorded examiner · Not an official IELTS test", one sentence on what it is, and one primary "Assign to [name]" button, disabled with a reason while that student has the mock open. Rows show the true state in words: Assigned · not started (Cancel), Started by the student, Finished · still saving (Retry saving), Ready for your review (Review →), Feedback shared, Cancelled, plus the count of interrupted or lost answers. The mock choice defaults to "Automatic · one they have not had" (1.17.1); specific mocks stay listed. When the teacher has found more than one student, a secondary "Give everyone listed a mock (N)" button mixes the mocks across them, and one plain message says how many were assigned and how many were skipped because a mock is open or every mock is done.
- **Review (1.17.0).** The sitting line reads "Practice mock · Recorded examiner · unsupervised". Under the original recordings, "Questions and answers" lists each part's answers with the question text and a 44 px "▶ 0:32" button that plays from that answer, marks interrupted answers in words and names questions with no surviving audio. The student result's hero reads "Speaking practice mock · Recorded examiner · teacher-checked", "Teacher Speaking band · practice mock", and adds a "Recorded examiner · unsupervised practice" chip; the student's answer list shows times only, never the question text.
- **Owner studio (1.17.0), /ielts/speaking-mock-studio.** Packages with their approval and publication state, then each script version. A version shows "Still needing a voice: N lines · C characters" and says nothing is generated until the owner agrees. Each line shows its number, kind, part, answer time and exact text; "Approve" stays disabled until the owner has opened the audio player for that exact file, and "Reject" needs a short note. "Use this version for students" is available only when every line is approved and the package is approved. Package approval needs six named checks and a note; publication needs a note.

### 13.12 Teacher IELTS map and Speaking desk — v1.18.0 (one bar everywhere: v1.20.0)

Owner request (2026-11-22): teacher pages "are in several areas and not clearly following a unified pattern"; make the IELTS map easy to see.

- **One tab bar.** Today · Reviews · Students · Speaking, then (programme managers) Assign · Batches · Lessons · Exams, then Team. Phones show Today, Reviews, Students and Speaking, and the rest under More. Every teacher destination is reachable from this bar; nothing teacher-facing lives only in a folded box.
- **IELTS map on Today.** After "Needs you now", one card lists every area once, grouped by the teacher's job: Check work, Give work, Teach, Know your students, Run tests, Set up. Each entry has an icon, a name, one plain line and a count where one is known. It replaces the separate shortcut tiles and "More tools". Areas a teacher may not use are not shown.
- **Speaking desk (Speaking tab).** Practice mocks first: one button gives a new mock to everyone without one open (the server's mix rule, Diagnostic Bible 10.12), filter chips with counts (To review, Doing it now, Not started, No mock, Reviewed), and one row per student with the true state and one action (Review, Open, or Give a mock). Finished mocks waiting for the teacher sort first. Then the face-to-face interviews card. Mock rows never show a band; they are practice.
- **Assign (1.19.0).** The former Practice tab is **Assign** ("Assign work"). It opens with **Give new work**: four choices side by side — a whole class, a course batch, one student (targeted), a Speaking practice mock — each opening its existing governed flow. Everything already given follows below, and the Practice Desk keeps its own Practice history / Assign targeted practice / School assignments controls (section 12.2). The separate "Create an assignment" scope screen is retired; its links open Assign.
- **Reviews include Speaking practice mocks (1.19.0).** A finished, unreviewed mock appears in Reviews and in Today's "Needs you now" as "Speaking practice mock · mock X", for every teacher allowed to review that student, and counts toward "To review".
- **Acceptance.** Rendered at 375, 768 and 1440 px with no overflow, readable chips and 40 px or larger controls; DOM tests cover the tab list, the map groups for managers and non-managers, desk ordering and the give action.
- **The same bar everywhere (1.20.0).** Teacher pages outside the workspace — a Speaking session or mock review, the interviews page, the Writing screener review desk and essays, the full review list and a practice review — show the same header ("← IELTS teaching") and the same tab bar, with the matching tab marked (Reviews for reviews and sessions, Speaking for interviews). Every tab returns to that place in the workspace. People without IELTS programme access (students opening their own feedback) see no teacher bar. The bar shows at once from what the workspace last knew (school, management rights, review count) and is then checked against programme access.
- **School administration uses the same bar (1.20.0).** The administrator-only IELTS menu above the workspace is retired. School administrators see the programme workspace with its one bar plus a **School** tab (Results · Student journeys · IELTS settings, as one row of choices). Every former address still works and opens its place in the bar: Programme Home → Today, Exams → Exams (the guarded school exam workspace and its monitor), Assignment Overview → Assign (School assignments), Reviews → Reviews (a review, or the full review list, opens under the bar with Reviews marked), Results / Student Progress / Settings → School. On phones and tablets the IELTS bar stays at the top inside the portal so it never covers the portal's own phone bar.

### 13.13 Class report — v1.21.0

- **Where.** Students tab → **Class report** (programme lead and school administrators), and on Today's map under "Know your students". The address keeps `report=1`, so Back and reload work; any tab closes it.
- **Choose who.** All students, one class, or one course batch, from one list.
- **Two views.** *Whole class*: one row per student (name, class, done out of given, late count) and one column per piece of work, newest first; each cell is a marks result ("4 / 6"), a teacher Speaking band ("Band 6.5"), "To review", "Overdue", "Started", "Not started", or a quiet dot when that work was not given. The name column and headings stay in view while scrolling. *Each student*: a card per student listing every piece of work with skill, given and due dates, status, done date and result; one student or everyone. Clicking a name in the grid opens that student.
- **Summary first.** Four figures: pieces of work given, done (% and count), overdue, waiting for your review.
- **Take it away.** "Download for Excel" saves one row per student per piece of work (UTF-8, opens correctly in Excel).
- **Smart printing (1.22.0).** Printing any IELTS report follows Brains Heist smart printing, the same planner as classroom booklets and certificates (`src/lib/paperScan/printBooklets.ts`). "Print or save as PDF" opens a *Smart printing* panel: what to print (the whole class, a report for each student, or the one student on screen), **Keep each student's pages together** (on by default), **Print sides** (double-sided by default) and **Pages per side** (1, 2 or 4), with the exact sheet count before anything opens. The print preview builds fixed A4 pages (whole class landscape, split into pages of 11 students × 7 pieces of work; student reports portrait, continuing on further pages when long), adds blank spacer pages so each student starts on a fresh sheet, shows "N physical sheets · N content pages · N added blank pages", and gives the printer reminder with the exact dialog settings (sides, pages per side, A4, orientation, actual size, headers and footers off, background graphics on, copies 1, all pages). Every page carries the school logo before the school name (the school document rule: the school's logo, else its initials; the Brains Heist logo only when there is no school), "Teacher copy · Confidential", a Brains Heist document ID, page numbers and the assessment note. The printed document is recorded in the school document register. The app page itself is never printed.
- **Mark book (1.24.0).** When the report carries mark book data, the whole-class grid starts with grouped columns before the work columns: *Course* (units done / total), one group per mock (form · Paper · date, or form · Computer) headed "indicative, not official" with Listening, Reading, Writing and Speaking beneath, and *Real IELTS (latest)* with the four skills and Overall when any result is recorded. The heading uses two rows; the name column and both heading rows stay in view while scrolling, and the grid scrolls inside its own box on a phone. Mock cells show "29 / 40" with the range beneath ("6.0–7.0"), a Writing/Speaking range with "indicative range", "practice · no range" for a repeat, "Not sat", "Started", "To review" or "—" (not part of the computer mock); the hover text gives the full wording. Teacher-reviewed Writing that was not assigned appears as a work column but is not counted as work given. Each student card adds a mock and real IELTS table and the course count. "Download mark book for Excel" saves one row per student with every column; "Download for Excel" adds mock, course and real IELTS rows. Printing adds the same columns (pages of 7 columns) and puts the mock table on each student's first page, taking rows from that page.
- **Honest wording.** Diagnostic Bible 15.1: marks are not bands, Speaking bands are the teacher's, practice is practice, nothing is an official IELTS result; the note is on screen, in print and in the file.
- **Acceptance.** Rendered at 375 and 1440 px with no page overflow (the grid scrolls inside its own box); DOM tests cover opening, cells, summary, scope choices, each-student view, the smart printing panel and preview, and the download; unit tests cover the print plan (blank backs, single-sided, separation off, pages per side, long lists, landscape split, escaping).

### 13.14 Students find their Speaking practice mock with their other work — v1.23.0

- A Speaking practice mock a teacher gave is work like any other, so the student sees it where they look for work, not only on Journey:
  - **Home:** a not-started mock is in **New for you** and counts as new work; a started one is in **Pick up where you left off**. Home never says "All caught up" while a mock is waiting.
  - **Assignments and Targeted (1.23.1):** one "Speaking practice mock" group at the top, **folded closed by default**, counting what is still to do ("1 to do", or "N finished" when none is open); inside, open mocks first, then finished ones.
  - **Journey (1.30.0):** the mock is in the “All your work” list; the separate card is shown only to learners without a school.
- The card uses the student work card: chip New / In progress / Finished / Checked, kicker "Speaking · practice mock", the mock's title, "About 15 minutes · recorded examiner · not an official IELTS test", and one action: **Start the mock →** or **Continue the mock →**.
- If the mock check fails, Home and Assignments still show all other work.
- **All groups folded (1.23.2).** On Assignments and Targeted every group (Speaking practice mock, To do, Feedback ready, Waiting for your teacher, Finished, Closed) starts folded closed with its count in the heading, so the student sees the whole page at a glance. A set opened from Home ("?assignment=") opens the group that holds it. Home is unchanged.

- **Learners without a school (1.29.0).** Home shows one card above the course card while the learner has a mock: state, title, the same detail line and one action. Once finished it reads "Brains Heist will listen to it and share feedback." and once checked "Your feedback is ready." No mock, no card. The mock's own screens say "Brains Heist", never "your teacher", for these learners.

### 13.15 Mock Writing on screen: rewrite or first sitting (Diagnostic Bible section 12B) — v1.25.0

Every rule below applies to both kinds unless it names one. A first sitting reads **"Mock Test 1 · Writing"** everywhere the student or teacher sees it and never says "rewrite" or "practice"; its scripts are titled "(computer)".

- **Mock list and course card.** The card reads the form's title ("Mock Test 1 · Writing rewrite"), "About 60 min · Writing (2 tasks) · practice (no band range)" and a checklist without the headphones line. The course card says "Both Writing tasks on screen, 60 minutes". After the one attempt, the row shows "practice" and "Writing waiting for your teacher" or "Writing checked · read your feedback"; no start button.
- **Intro.** The usual quiet exam intro plus a note in the existing note style: for a rewrite "Writing rewrite · practice." with one sentence that the teacher checks both tasks like other writing and that a rewrite has no band range; for a first sitting one sentence that the teacher checks both tasks and that the Writing indicative band range appears when both are checked. Every computer Writing intro says that pasting is off and there is no spelling check, and every computer mock intro says that work is saved and that the teacher can see when the student left the page.
- **Writing screen.** Unchanged layout. A blocked paste or drop shows "Pasting is turned off in the test. Please type your answer." under the box for four seconds (status text, not an alert). A Task 1 figure has a "Bigger picture" / "Smaller picture" toggle (44 px, `aria-pressed`) that lifts the 520 px height cap.
- **Task 1 figure.** Drawn for phones first: stages two per row in a numbered snake with arrows, 18 px labels at a 560 px canvas (about 11 px at 343 px wide), Evidence Blue strokes, the branch as a dashed muted arrow with an italic label, the figure title and the "fictional" note inside the picture, and full alt text. The SVG is the source; the exam page shows its 2× PNG so fonts render the same on every device.
- **Result.** "Your Writing", then one Writing card: words per task; for a rewrite "Writing rewrite · practice: no band range"; for a first sitting the section 13.1 indicative block ("M1 Writing · Task 1 + Task 2 × 2") once both tasks are finalized, and until then "Your Writing band range appears when your teacher has checked both tasks"; then one row per task with "Waiting for your teacher", or "Teacher Writing band · Task N: 6.0", "Checked by your teacher, date · Not an official IELTS result" and a "Read feedback →" button that opens the usual Writing feedback page. "Your answers" shows both essays without section tabs.
- **Teacher review.** The usual Writing review, titled "Mock Test 1 · Task N (computer rewrite)", with one note line above the task: the form, "timed on screen · practice (no band range)" for a rewrite or "first sitting: counts toward the Writing indicative range · the AI check is for you only" for a first sitting, how the section ended and after how many minutes, how often the student left the page or switched windows, and blocked pastes. Plain facts in text, no warning colour.
- **Class report.** First sittings form their own group ("Mock Test 1 · Writing · Computer") whose Writing cell shows the range with "indicative range", as for any mock. Rewrites are their own computer mock group ("Mock Test 1 · Writing rewrite · Computer") next to the paper group; Listening, Reading and Speaking show "—"; Writing shows "To review" until both scripts are finalized, then "Rated" with "practice · no range" and the hover note "rewrite after feedback: practice, no indicative range". Each script is also its own reviewed-Writing work column.
- **Acceptance.** DOM tests cover the list, intro, paste blocking and event recording, the figure toggle and the result; the figure was checked at 343 px. Rendered checks at 375, 768 and 1440 px on real devices remain to be recorded before wider use.

### 13.16 Current level report for administration (Diagnostic Bible section 9.4A) — v1.26.0

- **Entry.** One quiet button in the class report header, "Level report for administration". It opens in place of the class report with "← Back to the class report".
- **One card per student.** Name and class, the overall on the right, then four skill boxes (two per row at phone width). Each box is a 44 px select from "Not set" and 1.0 to 9.0 in half bands, with the evidence for that skill in muted text under it, or "No result yet · your judgement".
- **Saved or not is never colour alone.** A saved band has a solid green border and the words "Your saved band"; a starting value or an edit has a dashed amber border and "Average of N results · not saved", "From 1 result · not saved" or "Changed · not saved". A result that cannot be averaged (for example "Below 5.0") is named in amber text under the evidence.
- **Actions.** "Save (n changed)" and a main "Save and print" / "Print or save as PDF". Printing saves first; only saved bands print.
- **Print.** Brains Heist smart printing: fixed A4 portrait pages, the school's logo and name on every page, summary tiles and the distribution of overall bands on page 1, then the table; a band from the teacher's judgement alone carries an asterisk; a student with nothing saved reads "Not yet estimated"; the footer on every page starts "Not an official IELTS result." and names the teacher and date; signature lines on the last page.
- **Words.** Always "Teacher's expected band". Never "band score", "predicted score" or "result" without that label.

### 13.17 Course progress and student progress (Diagnostic Bible section 15.1A) — v1.27.0

- **Where.** Students tab → **Course progress** (programme lead and school administrators), beside Class report, and on Today's map under "Know your students". The address keeps `report=progress`, and an opened student adds `progressStudent`, so Back and reload work; any tab closes it.
- **Class view.** A group picker (all students, a course batch, a class). Four summary tiles: main path average units, students who finished a unit in the last 7 days, students with no new unit for 10+ days (amber text, never red), and the open computer mock done / not started / started. Then one row per student: the name (a button that opens the student), one square per main-path unit and per vocabulary unit (filled = done, outlined = started, grey = not started; the hover text names the unit and date; the row carries an accessible summary), unit tasks done with the newest result or "N waiting for your review", the last unit date with "No new unit for N days" when it applies, and the mock state as a chip. The table scrolls inside its own box on a phone. A legend explains the squares.
- **Student view.** "← Course progress", the name, class, start date, units and last unit; a "Last 4 weeks / Since the start" toggle. A facts line (units finished, course tasks done, teacher-confirmed bands) with chips for work waiting for review and no new unit. Four skill cards: the number of results, "First X · latest Y" (or "One result" / "No results yet"), one dot per result on a small chart (repeats hollow and dashed, each dot titled with date, task and result), the list of results and what they are (marks, or bands the teacher confirmed). Under the cards: "Each dot is one piece of work…" (Diagnostic Bible 15.1A). Then Mock tests (the mark book cells) and Course units, newest first, with each task's result. **1.27.2:** finished computer mock sections appear in the Listening and Reading cards as "27/40 (mock)"; two tasks of one paper sitting share a column on the chart and read "Band 4.0 and Band 4.5 (one sitting)"; the facts line says "N course tasks done (N in a unit not opened yet)" where that applies, and the marks chip reads "N Listening and Reading marks".
- **Words.** Never "improving", "up", "down", "progressing", "declining" or "stalled". Marks read "4/6"; bands read "Band 5.5".
- **Not yet.** No printing or download in this view; the class report keeps those.
- **Acceptance.** DOM tests cover opening from Students, the squares and their summary, task, quiet, mock and summary text, the student page, repeats, the absence of improvement words, the mock table, the units list, the range toggle and Back. Rendered checks at 375, 768 and 1440 px remain to be recorded.

### 13.18 One next step on Home and Journey; all work on Journey (Diagnostic Bible section 15B.1) — v1.28.0

- **Home.** Under the greeting, one card: "Your next step · …", the title of that piece of work, one line of detail and one action. It is chosen from the student's real work in this order: a started Speaking practice mock, a started task or assignment (soonest due first), teacher feedback not opened yet, new work (soonest due date first, then the mock, an assignment, a targeted task), a starting check the student can open alone, the next unlocked course unit, then "Your teacher is checking N pieces of work" or "You are up to date". When other work is also waiting it adds "Then N more things below". It shows no card while work is loading or when the targeted read failed.
- **Course card.** The "Your route to IELTS" card sits under the next step and reuses the same course read. It is left out when the course is itself the next step.
- **Journey.** "Your next step" names the same piece of work as Home when the student has started work, unopened feedback or new work. A starting check that is open or timed out still comes first. Learners without a school (1.30.0) see the course as the next step on both pages; their optional checks stay below it.
- **All your work.** Under Journey's next step: one row per kind of work the student has (Course, Assignments from your teacher, Targeted tasks, Tasks waiting for your starting checks, Speaking practice mock, and from 1.28.1 Mock tests: open to start, started, finished), each with counts by true state and one action to its tab. A kind the student does not have is not listed. Sent work reads "sent, waiting for your teacher", never done or complete. No marks, bands or judgments appear in this list.
- **Unchanged.** Groups on Assignments and Targeted stay folded closed (13.14, 1.23.2). The rest of Home and Journey is unchanged.
- **Words.** Never band, score, level, improving or ready in the next step or the list.
- **Acceptance.** `tests/ieltsNextStep.test.mjs` covers the order, routes and wording; `tests/ieltsStudentNavigationDom.test.mjs` covers the card on Home, the single course read and the Journey list. Rendered checks so far: sample data at 390 and 1280 px. Checks with a real student account at 375, 768 and 1440 px remain to be recorded.

### 13.19 Tasks Brains Heist chose (Diagnostic Bible section 15H) — v1.28.2

- **Student.** A targeted task chosen by the platform uses the ordinary work card (on Home since 1.41.0: a short row reading "Chosen for you", and, when it is the next step, the folded **Why this task** note in the next-step card; record 14.59). Its kicker reads "Reading · chosen for you" (the skill, then "chosen for you") in place of "guided practice" or "targeted", and its folded note is titled **Why this task** in place of "Teacher's note". The note is the plain reason from the server, for example "Chosen from your Reading starting check: match headings to paragraphs." Nothing else on the card changes, and it sits in the same groups as other targeted work.
- **Fresh check (1.28.3).** A check the platform gives after practice reads "Reading · fresh check" and its note, still titled **Why this task**, reads for example "A fresh check after your Reading practice: locate specific detail."
- **Words.** Never weak, weakness, failing, behind, level, band, a percentage, a taxonomy code or a policy name.
- **Inside the task.** A chosen task has no single source page, so "View the source evidence" and "Why was this set for me? See the evidence" are not shown; the reason is shown instead. A link to a page that does not exist is never drawn.
- **Empty Targeted tab.** "Short tasks appear here when your results show a skill to practise." Teachers are not named as a source: they no longer assign targeted tasks.
- **Teacher, no assigning.** The teacher targeted page is the review list only: no task picker, student picker or assign button. The batch page has no "Targeted practice" tab; its weekly view says "Brains Heist gives each student a targeted task for this skill from their own results" where it used to offer a targeted task or a fresh check, and still offers course and practice-bank material.
- **Teacher.** In the targeted practice list the task carries "Chosen by Brains Heist · <skill focus>" and, until the student starts it, a **Remove** action that asks for confirmation and says the skill focus will not be chosen again for 30 days.
- **Acceptance.** `tests/ieltsStudentNavigationDom.test.mjs` covers the student card and the order of requests. Rendered checks at 375, 768 and 1440 px and the teacher list remain to be recorded with the pilot account.

## 14. Native app motivation layer — v1.4.0

This section applies **only inside the installed iPhone and Android apps** (`isNativeApp()`). The website keeps sections 12.4 and 13.6 unchanged. Where this section allows more than 12.4 or 13.6, it overrides them for the app only.

### 14.1 Allowed surfaces
The 3D Blaze, lighting, sound and haptics may appear on: the course map (`/ielts/course`), the IELTS home, course unit pages, vocabulary steps, the streak bar and streak sheet, the habit and unit-complete celebrations, league, growth and journey screens, and the Android home-screen widget. Continuous animation (Blaze idling, flickering, embers) is allowed on these surfaces.

### 14.1a Website: animated Blaze only
On the website, the animated 3D Blaze (14.2) may appear on the same 14.1 surfaces, and only there. It is silent (no sound, no vibration, no motion-permission prompt) and adds no other effect from this layer; 12.4 and 13.6 still govern everything else on the website. He is drawn after the page and only while Blaze is visible; the still Blaze shows until the 3D one is ready. Since 14.73 there is no model file to download, and the short effects that belong to his moves (14.2) show on the website too, thinned out on Light. "Auto" keeps him still on low-end devices (browser reports ≤2 GB memory, or, when memory is unknown, ≤2 CPU cores, because browsers report cores unreliably); reduce motion and Effects Off keep him still everywhere; the Effects control (14.5) is shown with Blaze on the website too, without the sounds switch. 14.3 applies unchanged.

### 14.2 Interaction
In the app, the live Blaze is the 3D Blaze character built in code (`src/components/ielts/blazeModel.js`) from the outline of the owner's Blaze artwork: a smooth body with the glow in the face, a painted face that blinks, and hand-timed moves (idle, greet, jump with a spin, cheer, dance, clap, laugh, a sigh, and a sad droop). Each move has wind-up, overshoot, squash and a held beat, and is answered by short effects (dust, a ring of light, sparks, speed lines, a fire trail in a spin, smoke when he is cold); never four-point sparkle stars. There is no model file to download. He greets once when he appears, idles, cheers in celebrations and droops when weak. Blaze reacts to taps (a short move such as jump, cheer, wave or clap with flare, sound and vibration; the sad droop and a yawn when weak) and to tilting the phone. It grows with the streak: spark (0 days), flame (1+), bigger blaze (7+), blue fire (30+), crowned legend (100+). In the evening (from 18:00) when a streak exists and today is not done, Blaze is visibly weak and flickering. A local evening reminder (about 19:00, never at night) may say so.

### 14.3 Quiet surfaces — never
No motivation animation, sound or haptic from this layer during IELTS screeners, diagnostics, mocks, Exam Mode, timed tests, practice tasks, recordings, results or reviews (anything under `/ielts/` other than the 14.1 list, plus `/exam`). Assessment screens keep section 6.5.

### 14.4 Celebrations
Up to about 4 seconds, tap-dismissable, never block input, saving or the next step, and never delay feedback (12.4 still applies to application state).

### 14.5 Student control and accessibility
An "Effects: Full / Light / Off" setting is always available with Blaze. Sounds have their own on/off switch and use the phone's media audio (on iPhone the silent switch also mutes them). The phone's Reduce Motion setting turns the layer off and shows the still Blaze. Phones with ≤4 CPU cores or ≤3 GB memory default to Light (30 fps, fewer embers, no lighting effects). The 2D SVG Blaze remains the fallback when WebGL is unavailable.

### 14.5a Shared sound set
The app uses one recorded sound set for Brains Heist and IELTS (public/sounds/mascot, about 190 KB): answer chime and gentle "boop", unit/lesson complete, streak whoosh and milestone roar, a sleepy yawn when Blaze is tapped before today's practice, an icy shimmer once when a streak freeze was used, cat greeting and tap sounds, and a battle win. Each is 0.8–3 s, quieter than the device's normal media level, and follows 14.5 (Sounds switch, Effects Off, Reduce Motion) and 14.3 (never on quiet surfaces). The IELTS website stays silent.

### 14.6 Honest meaning
Blaze's size, colour and crown show only the practice streak. They never imply an IELTS level, band, readiness or progress beyond the streak; section 2's "no misleading gamification" still applies.

### 14.38 Revision record — 1.27.0 (2026-12-05)

Owner request and preview approval (2026-12-05): course progress and each student's results over time for teachers. New section 13.17 (Diagnostic Bible 2.8.2 section 15.1A). The preview's "Up / Flat" and "Improving in…" wording was replaced by facts (first and latest result) because Diagnostic Bible section 8A.5 forbids improvement claims from higher totals.

### 14.39 Revision record — 1.27.1 (2026-12-10)

Owner request after a worst-behaviour test of the Speaking practice mock (2026-12-10). Section 13.11: an honest last screen with "Try again", and two plain facts in the teacher's answer list (real preparation time, a part with no recording). No new component, colour or layout. Rendered checks at 375, 768 and 1440 px remain to be recorded.

### 14.40 Revision record — 1.27.2 (2026-12-10)

Owner question about one student's progress page (2026-12-09), findings confirmed the same day. Section 13.17 student view: mock sections join the Listening and Reading cards, one paper sitting is one column, and the two counters are reworded (Diagnostic Bible 2.8.4 section 15.1A). No new component, colour or layout. Rendered checks at 375, 768 and 1440 px remain to be recorded.

### 14.74 Revision record — 1.43.1 (2027-01-02)

Stage 4: the Brains Heist IELTS app updates itself. Owner's request: the same live updates the Paper app has, before the first store release, so that IELTS changes reach learners without a Google review each time.

- **What a learner sees.** On opening the app, when newer code exists: the light IELTS canvas with "Updating Brains Heist IELTS…", a progress line and "A few seconds. Your progress is safe.", then the app restarts. When a change needs a new store version: "Please update Brains Heist IELTS" with Later and Update on Google Play, at most once a day. Both follow the learner's page language and direction.
- **Never in the middle of work.** The check runs only when the app opens, and not at all on a test, mock or task page; that update waits for the next launch.
- **Where to read the version.** The Account page ends with "App updated: <date>".
- **The app holds only IELTS now.** The IELTS build drops the game, the school workspace, Paper and the demo pages before bundling: 50.5 MB of bundled code became 7.4 MB, and each update is about 3 MB. The website and the other two apps are built exactly as before (the Paper app's bundle is the same size as on main).
- **Checked.** The trimmed app build in a browser made to behave as the Android app, at 390 px: cold starts for every kind of account and for old addresses; Home and Course, Journey, Assignments, Targeted, Prime, exam room, mock test, starting checks, practice, feedback, interview and old pages, each once, all clean, and no file asked for that the app does not ship. The two update screens in English, Russian and Arabic. The publishing script dry-run for both apps. The website and the Paper build compared with main.
- **Not tested:** an update on a real phone (needs the owner's phone and the `ielts-live-test` channel); the speaking recorder screens on the trimmed build (not re-run).

### 14.73 Revision record — 1.43.0 (2027-01-02)

A new 3D Blaze. The owner judged the old one "a very cheap looking 3D": it was a machine-made model with a lumpy surface and its lighting painted into the skin, and that cannot be polished. Blaze is now built in code from the outline of the owner's original artwork (`design/blaze/blaze-source.png`), and moves the way the owner asked: fast, exact and "crazy" like Duolingo's character, with effects that deepen each beat. The owner approved the look, the moves and the effects from stills and films on 2 January 2027.

- **Look.** A smooth flame body (one tall tongue and two small ones at the shoulders), cream glow in the face turning orange towards the edges and tips, a soft shine, painted eyes, blush and mouth that stay sharp at any size, mitten hands with three fingers, short legs. Blue fire from a 30-day streak, as before. He blinks.
- **Moves.** Poses with exact timings instead of motion capture: wind-up, a snap past the pose and a settle, squash on landing and stretch on take-off, and the top of the flame trailing behind fast moves. Greet, jump (with a full spin), cheer, dance (side-steps, a double spin, a wink), clap (his hands really meet), laugh, and a sigh when he is tired or cold. A tap cycles jump, cheer, greet, dance, clap and laugh.
- **Effects, on the beat.** Dust and a ring of light on take-off and landing, speed lines under a leap, a fire trail while he spins, ember fountains and a burst on the cheer, sparks at each clap, short strokes beside a waving hand and a laughing head, thin smoke when he is cold, a beat of white heat and a held instant on the biggest impact, and a small camera punch. No four-point sparkle stars.
- **Room to move.** In the streak sheet and the celebrations he is drawn on a canvas 1.9 times his box, centred on it, so a leap and its sparks spill out around him instead of being cut at the edge; the extra area never takes a tap. In the small Home tile he stays inside the tile, fills it at every streak level and is drawn at the screen's full sharpness.
- **Settings and rules unchanged.** Effects Off and reduce-motion keep the still Blaze; Light draws him at the lower frame rate with the effects thinned out; quiet surfaces (14.3) are untouched. The website stays silent. In the app the landing and each clap give a short vibration; no new sounds were added.
- **Weight.** Nothing is downloaded for him any more (the 1.4 MB model file is no longer requested and no longer ships in the IELTS app; it stays on the website for pages already open).
- **Checked** on the dev site at 390 px, as the app and as the website: the Home tile done, not done and blue; the streak sheet tapped through his moves in the same three states; Effects Off, Light and Full; reduce motion. No page errors.
- **Not tested:** real phones (frame rate on a low-end phone is unknown), the two celebration screens (same component, not opened here), and the still 2D Blaze, which is unchanged and now looks different from the 3D one.

### 14.72 Revision record — 1.42.11 (2027-01-02)

Stage 4, first step: the Brains Heist IELTS Android app exists as a build (`com.brainsheist.ielts`, launcher name "BH IELTS", owner-confirmed store name "Brains Heist IELTS"). It is the same code as the website, built with `VITE_APP_FLAVOR=ielts`. Nothing changes on the website or in the other two apps.

- **What the app is.** IELTS and nothing else: it opens on the IELTS home (signed out: the warm-up at `/ielts/start`), and an address outside IELTS is never drawn. Section 14 (native app motivation layer) applies in it unchanged.
- **No way out, and no circle.** The "Brains Heist" back button of school learners is not shown. Anything that still leads out (a school admin being sent to the school workspace, an old link) ends at `/ielts/website`: one quiet page, in the learner's language, that says this part is on brainsheist.com, with Back to IELTS, Open brainsheist.com and Sign out. It never redirects. A teacher's IELTS workspace stays inside `/ielts` and works; its back link leads to the same page.
- **What ships in it.** The app code, the IELTS lesson and mock-test files, Blaze and his sounds, and four static pages: about 52 MB instead of the main app's 181 MB. No game art folders, school question banks, other courses or marketing pages.
- **Icon.** A close-up of Blaze from the owner's original artwork, on the IELTS blue with a warm glow (owner's choice, 2 January 2027; a render of the 3D model was rejected as rough). No wording in the icon.
- **Permissions.** Microphone (Speaking), notifications (streak reminder), billing (Prime). No camera.
- **Checked in a browser made to behave as the Android app, on the app's own files, at 390 px:** cold starts as an independent learner, a school learner, a teacher, a school admin, signed out, from an old school link and from a finished sign-in; the ways out tapped as a teacher and as an admin; the new page in English, Russian and Arabic. Learner screens on the app build: Home and Course (41 states, English and Arabic), Journey (16, Russian), Assignments (19, Arabic), Targeted (27), exam room (44), mock test (42), Prime, starting checks (52, Arabic), practice (20), feedback (10), interview (12, Russian), old pages (14, Arabic). All clean, and no file was asked for that the app does not ship.
- **Not tested, and cannot be from here:** the app on a real phone (install, microphone, reminders, widget, back button, Google sign-in return); a Google Play purchase. Whether the Android project compiles is checked by the test-build action.
- **Still to do before the store:** the Supabase redirect address `brainsheistielts://**` (Google sign-in); the Play Console app, the `ielts_prime` subscription and the billing function's package name (Prime in the app); store listing, screenshots and data-safety form; a test with real students.

### 14.71 Revision record — 1.42.10 (2026-12-31)

Stage 3, moving between IELTS pages. Measured on the built site: every move between two learner pages (Home, Course, Assignments, Targeted, Journey, Account) showed the start-up screen ("Blaze is getting ready…"), then the dark full-screen loader for about 300 ms, and on some pages a white card ("Checking programme access…", "Opening the authorised workspace…"). The pages now replace each other directly, in about 60 to 90 ms.

- **Page code arrives ahead.** Once a learner is inside IELTS, the code of the eleven main pages and of the school route is fetched in idle time, one file at a time. A page whose code is already there is drawn at once, without a loading step. Not on a data-saving or 2G connection. Other IELTS pages (tasks, tests, results) load as before, on demand.
- **Waiting looks like IELTS.** When a page's code does have to be waited for, the learner sees the light IELTS canvas (`.ielts-page-wait`) and, only after a third of a second, a thin line at the top. The dark game loader no longer appears on learner pages. The same canvas replaces the two white cards on IELTS.
- **Answers already known are not asked for on a blank screen.** Three checks ran again on every page, each behind its own waiting screen: is someone signed in, may this account use the programme, is this account a school admin. Each still runs on every page, but the page starts from the last answer and the check runs behind it.
- **What is remembered, and its limits.** Signed in or not (kept true to every sign-in event); "allowed into this programme" (applies to the Cambridge and Writing programme guards too); "this is a learner, not a school admin". A lock or an admin answer from the new check replaces the page at once. An admin is never remembered: an admin always waits for the check. Signing out or signing in as someone else forgets everything. A check that fails behind an open page leaves that page alone; the first check of a visit still shows its error. The server decides what data anyone receives, as before; this changes only what is drawn while the question is being answered again.
- **Checked on the built site:** moves between the six pages, before and after; signed out at a protected page (the sign-in page, never the course); a school that takes IELTS away while the tab is open (the next guarded page shows for about 60 ms, then the lock; a reload shows only the lock); an account that becomes a school admin while the tab is open (redirected within 0.2 s; after a reload never sees a learner page); a check that fails behind an open page. Eleven school and sign-in visits compared with the old build, all the same. Screen checks at 390 and 1366 px in English, Russian and Arabic: Home and Course (41 states), Journey (16), Assignments (19), Targeted (27); once each: exam room (44), mock test (42), language switch (11), starting checks (52). All clean. One Russian Targeted run stopped waiting for a page while a second check was running on the same machine by mistake; alone it passed twice.
- **Known and unchanged:** two guarded pages opened one after the other share one programme check (it does not repeat until a page outside the group is opened); this was so before. A short fade for arriving content was tried and removed: the light theme switches all animation off, so it would never have been seen.
- **Not tested:** real phones and real accounts.

### 14.70 Revision record — 1.42.9 (2026-12-31)

Stage 3, a lighter first visit. Measured on the built site, an IELTS learner opening a Reading task downloaded about 6.8 MB before the page was usable; the same visit is now about 0.6 MB. Nothing a learner sees has changed.

- **The loading picture.** The logo on every loading screen was a 5.2 MB file (`/BRAINS.svg`, six large pictures wrapped in one vector file). Every loader in the site now uses `/BRAINS-loader.webp`: the same picture at 640 px, 69 kB. This helps every visitor, not only IELTS.
- **The game sounds.** Thirteen sound files (about 880 kB) were downloaded while the first page loaded, for every visitor, including IELTS learners, who never hear them. They are now fetched after the first tap outside IELTS, or the first time a sound is asked for; background music only when it is switched on; none at all when sounds are switched off.
- **The game and school shell.** It was part of the first script every visitor downloaded. It is now its own file. Outside IELTS its download starts at once, alongside the first script, so school users wait no longer than before; an IELTS learner does not download it. The first script fell from 1,579 kB to 703 kB (434 kB to 208 kB as sent).
- **Checked:** what each of four IELTS visits and two school visits downloads, before and after; sixteen visits compared between the old and the new build (signed out at the front door, at /login and at IELTS; a student, a teacher, a school admin and an account still in set-up at the front door; a student in IELTS, at an old address and at an unknown address; the dashboard behind the introduction), each showing the same page and the same words.
- **Left for later:** the first style sheet (650 kB, 105 kB as sent) and the animation library inside the sign-in screen (230 kB) are still downloaded by everyone; the three languages of IELTS wording travel together (218 kB); the teacher portal still fetches its own sounds at once.

### 14.69 Revision record — 1.42.8 (2026-12-31)

Languages, step 5: the language choice is open to every learner (`IELTS_LANGUAGE_CHOICE_OPEN = true`). The owner decided this on 31 December 2026, after the last learner page was translated (14.68).

- **What a learner sees:** a "Language" card on the Account page with English, Русский and العربية. The choice is the same one the main app uses, so it is remembered on the device and applies to both.
- **What does not change:** test questions, texts, recordings, the learner's own words and the teacher's words stay English; teachers' and the owner's pages stay English.
- **Known and accepted when it was opened:** nobody who reads Russian has read the Russian wording; the landing and sign-in pages have no Arabic, so Arabic appears only after signing in and choosing it.
- **To close it again:** set the switch back to `false`. Learners who already chose a language keep it; only the card disappears.
- **Checked before it was opened:** the Account page with the card in each language at 390 px and 1366 px, and choosing each language from each other one.

### 14.68 Revision record — 1.42.7 (2026-12-31)

Languages, step 4i: the full mock test (`/ielts/mocks/:id`). The screens before each section and the result follow the page language (English, Russian, Arabic). The test screen stays English, by the same rule as the exam room (14.67).

- **Translated:** loading, could not open, the instructions before Listening, Reading and Writing (with the sound check), the notes for a practice attempt, a Writing rewrite and a first Writing sitting, and the whole result: raw scores, indicative band range, Writing waiting, checked by the teacher or marked by the team, the answer review and its messages.
- **Stays English, marked as English:** the test title, skill names, "Task 1" and "Task 2", criteria, every question, passage and prompt, the learner's answers and essays, the marker's comment, and the whole test screen (timer, saving status, part bar, question numbers, Finish button).
- **Inside the test, in the page language:** the notice when the recording stops or must be continued, "Offline: answers kept on this device", the notice when a paste is refused, and the question before a section is handed in.
- **Errors.** A message the service knows is shown in the page language; anything else from the server becomes "Something went wrong. Check your connection and try again." A section that fails to start keeps its instructions on screen with the reason above the Start button, where it used to replace the page.
- **Three faults fixed on the way.** "Play sound" in the sound check could stay switched off: the recording was made after the first paint and nothing redrew the screen. On a phone, the Finish button, the text-size buttons, the arrows and the question numbers were smaller than a finger (now 44 px). On the marking desk, with Arabic chosen, the page word layer changed words inside the learner's essay; the essays and prompts there are now marked as English.
- **Checked before approval was asked:** 42 states (5 opening and error states, 8 instruction screens, 16 test-screen states including a recording that fails, review time, low time, a failed save, a refused paste, the three hand-in questions, moving to the next section and a hand-in that fails, 13 result states) in three languages at 390 px and 1366 px, with no findings, and the marking desk with Arabic chosen. On a computer the question numbers stay 30 px wide, as in the real computer test.
- **This replaces one line of 14.60,** which left the whole mock test, its instructions and its result in English. Only the test screen stays English now.
- **The last three learner pages, in the same change.**
  - *The old Listening practice test* (`/ielts/trial-test`, opened from a school's Extra Practice list). Its start and result screens are rebuilt with the current cards and follow the page language; its test screen stays English. The old start screen promised "real IELTS listening audio" and a list of Prime benefits nobody had checked; both are gone. The result keeps one plain link, "See Prime plans", for a learner without Prime.
  - *The Extra Practice guard*: its three short messages follow the page language.
  - *The old practice packs* (`/ielts/session/:id`). The table behind them no longer exists, so an old link can only fail. It now shows "This practice pack is no longer available" with a way to the course. The pack screens behind it cannot be reached and are left as they were.
- **A fault in the app's own query helper, found on that old address and fixed** (`src/lib/simple-react-query.tsx`, used by nine IELTS pages: the four practice players, the two result pages, the review queue, the teacher's review page and the old packs). A page whose first request failed asked again on every redraw, without end: about 2,800 requests in eight seconds on the teacher-checked result page. The helper now asks once for each key, gives a failure two quiet second chances (after 1.5 and 4 seconds), then stops and leaves the error on screen until the page asks again. A page that loads asks once where it asked up to three times.
- **Checked for these:** 14 more states (the guard's four, the practice test's start, three test screens and three results, the old address loading and failing) in three languages at both widths, with no findings; the four practice players, the saved result pages (19 and 52 states re-run) and their request counts before and after the helper change; a new test file for the helper, which today's helper cannot finish. Not opened in a browser: the review queue and the teacher's review page, which sit behind the school portal.
- **Nothing learner-facing is left untranslated.** The language choice stays closed until the owner opens it.

### 14.67 Revision record — 1.42.6 (2026-12-30)

Languages, step 4h: the exam room (`/ielts/exam/:id`), where learners take the starting checks and teacher-run exams. Everything around the test follows the page language (English, Russian, Arabic). The test itself stays English.

- **The door.** Every screen before the test opens and after it closes is one card, `IeltsExamDoor`, with one action: opening, could not open, opens in (a countdown) or opens on (a date in words when it is a day or more away), cancelled, paused, closed, not on your list, not open right now, not found, not ready yet, cannot open (with the server's reason code small and in English), ready to start, continue where you stopped, open again, answers are in. The old cards said "Resume token required", "Attempt voided" and showed the server's raw error text; a refused learner could read "You are allowed to start this IELTS exam".
- **Before you begin.** The start card lists only rules this page really applies: leaving the page, copying and pasting are recorded with the attempt; the recording pauses when the learner leaves, the timer does not; every passage must be opened before submitting; the minimum word count; answers save by themselves. It shows the number of questions (or "One essay"), and the time remaining when the learner returns to a started test.
- **After submitting.** A short Reading or Listening check now shows the same result body as the saved-result page (`IeltsScreenerEvidence`), not a second, older panel.
- **The test screen stays English**, marked as English and left to right, like the real test: header, timer, section buttons, saving status, instructions, passages, questions, the recording notes and the submit bar.
- **Three kinds of message follow the page language even inside the test**, because they are about the learner's device and work, not about the test: connection and saving trouble, trouble with the recording, and the question before submitting with unanswered questions (buttons "Keep answering" and "Submit incomplete work").
- **Two faults fixed on the way.** Submit was switched off while a save was running. Leaving the last answer starts a save, so a tap on Submit within a few seconds of answering was lost; the button now stays on, and submitting sends every answer itself. The header went on saying "Exam is live" after an exam had closed or an attempt was locked; it now says "Answers locked".
- **Layout.** The 72 px kept at the top of the exam room for the floating language button is removed: that button is not shown on IELTS pages.
- **Checked before approval was asked:** 44 states (12 door states, 6 after submitting, 8 start and reopen states, 18 test-screen states including offline, a failed save, a failed recording, a failed submit, the last minutes, a pause, a close, a lock, a cancellation and a removal in the middle of a test) in three languages at 390 px and 1366 px, with no findings.
- **Not translated yet:** the full mock test (`/ielts/mocks/:id`), the old Prime Listening trial test inside the school's Extra Practice list, and the old guided practice pack (`/ielts/session/:id`), which no page links to. The language choice stays closed.

### 14.66 Revision record — 1.42.5 (2026-12-30)

Languages, step 4g: the learner's view of the Speaking interview page follows the page language (English, Russian, Arabic). The teacher's studio on the same address (choosing a student, recording, the three review steps, bands, sharing) is untouched and stays English, left to right.

- **Translated for a learner:** the page header, the starting screen with its three-part overview, the screen shown while the teacher records, the saved interview while it waits for review, the result (Speaking band, band for each part, band for each criterion), the recordings list, the answer map of a practice mock, the teacher-feedback headings and every message.
- **Stays English, marked as English:** part names, criterion names and codes, the topic card, the interview questions, transcripts and their notes, the learner's name and everything the teacher wrote. The floating audio player is marked as English as a whole.
- **Wording for a learner:** the header says "Speaking interview" where the teacher sees "Speaking studio"; the recordings heading says "Listen to your recordings"; the practice-mock note says "you took this practice mock alone" where it used to speak about "the student". The star before teacher headings is removed. The footer no longer says "development snapshot" to a learner.
- **A fault fixed on the way:** in the result chips, "Checked by" and the teacher's name ran together without a space.
- **Checked before approval was asked:** 12 states (the starting screen, the same before the questions are approved, Speaking not available, the page failing; a result with every band and with every section open, a result with part bands only, waiting for review with an interruption and a repeat, the screen during recording with the topic card, a practice mock still open, a checked practice mock with its answer map, an interview failing to open) in three languages at 390 px and 1366 px, with no findings; a teacher with Arabic chosen sees the studio in English.
- **Not translated yet:** the exam room. The language choice stays closed.

### 14.65 Revision record — 1.42.4 (2026-12-30)

Languages, step 4f: the Speaking practice mock follows the page language (English, Russian, Arabic). No layout was redesigned and nothing about how the mock runs was changed.

- **Translated:** the list of mocks, "Before you start", the headings and buttons around the recording agreement, the sound, room and microphone checks, and the test screens (listening, preparing, recording, waiting for connection, saving, done, the last step not finished) with every message.
- **Stays English, marked as English:** the examiner's recorded voice, the cue card, the part name, the mock title, the sentence to say in the microphone check, and the two agreement texts about the recording and the voice. Those two texts come from the server with a version number and are recorded with the learner's answer, so they are not reworded here; translating them is a separate decision.
- **Arabic:** the clock keeps its digits left to right and sits on the reading side; arrows that mean "go" are mirrored.
- **Stays English by decision:** the monthly report view, which is a document shared from the teacher's desk.
- **Checked before approval was asked:** 16 states (the list with each status, no mocks, before you start, the recording agreement, the extra question, sound check, room check before and after listening, microphone check passed, preparing with the cue card, listening, answering a question, the long turn, done, saving, failing to open) in three languages at 390 px and 1366 px, with no findings. The microphone and the examiner's audio were stood in for by generated sound; a real microphone was not used.
- **Not translated yet:** the Speaking interview page and the exam room. The language choice stays closed.

### 14.64 Revision record — 1.42.3 (2026-12-30)

Languages, step 4e: Targeted follows the page language (English, Russian, Arabic) for a learner. The teacher's view of the same task (answer key, source evidence, the feedback form) is untouched and stays English, left to right.

- **The list.** Groups, status chips, task kind, due dates by whole calendar days in the page language (the same rule as Home), actions, the locked-tasks card and the empty state. Task titles, material codes, the "Variant of" label and the reason on a card stay English and are marked as English.
- **A task, step by step.** Step names, step count, titles, the plan list, buttons, hints, the check screen and every saving message. The goal, instructions, reason, lesson, passage, questions, options, answers and explanations stay English, marked as English; on an Arabic page English paragraphs align to the left.
- **The result.** Score, the three encouragement lines (their emoji removed), "Correct" / "Review this answer", accepted answers and the fold-outs. Teacher feedback: the six criterion names and four section names are translated, the teacher's words are not.
- **The practice recorder.** The recorder on a Speaking task follows the page language, including every microphone and interruption message. The same recorder on the teacher-led interview page stays English.
- **Two faults fixed on the way.** On a Speaking task the "Check microphone" button was dark blue text on a blue button and could not be read; it is now an outlined button. Explanations under "Why" keep their small label and show the text as plain lines.
- **Checked before approval was asked:** 27 states (the list folded and open, no tasks, locked tasks, the list failing; a Reading task at start, lesson, passage, question, a picked answer with both fold-outs open, and the check screen; a Listening task at start, listen and question; a task chosen by Brains Heist; a Writing task at task, response and check; a Speaking task before recording, with a saved interrupted clip, and at check; results for Reading, Listening, with teacher feedback, a perfect score with feedback; a closed task; a task failing to load) in three languages at 390 px and 1366 px, with no findings; a teacher with Arabic chosen sees the task in English.
- **Not translated yet:** the Speaking interview page, the Speaking practice mock, the monthly report view and the exam room. The language choice stays closed.

### 14.63 Revision record — 1.42.2 (2026-12-30)

Languages, step 4d: Assignments and the teacher-checked result page follow the page language (English, Russian, Arabic). No layout was redesigned.

- **Assignments.** Header, groups, set status, due date in the page language, counts as "label: number", task status, every action and every message. The set title, the teacher's description, task titles and material codes stay English and are marked as English. A set that is open shows the teacher's description in full; it is shortened to two lines only while the set is folded.
- **Teacher-checked result (Writing and Speaking).** Band labels, chips, section titles and the four feedback headings are translated; criterion names and their short codes, the essay, the transcript, quotes, corrections, notes and everything the teacher wrote stay English and are marked as English. The page frame is full width on phones. A result that fails to open says so in the page language instead of showing a server message. The fine print about AI highlights is shown once, not twice.
- **Transcript and essay highlight panels.** Their labels follow the page language for a learner and stay English for a teacher (the panel is told its audience). Inside the practice feedback card the panels were wrapped as English as a whole; that wrapper is removed so the labels follow the language and only the material is marked as English.
- **Work cards.** A label ending in an arrow gets a drawn arrow that is mirrored on an Arabic page. A teacher's note inside a card is marked as English.
- **Speaking practice mock group** on Assignments: translated.
- **Checked before approval was asked:** 19 states (Assignments folded, every group open, a set with all four skills in mixed states, a closed set, a new set, an empty set, a finished set, the mock group, a set opened from Home, details failing to load, no sets, the list failing to load; results for Writing with highlights and an open note, Writing without AI feedback, Speaking with transcript and a pronunciation word, Speaking without, a review still in progress, a result failing to load) in three languages at 390 px and 1366 px, with no findings; the practice feedback card was swept again in Russian and Arabic.
- **Not translated yet:** Targeted, the Speaking interview page, the Speaking practice mock, the monthly report view and the exam room. The language choice stays closed.

### 14.62 Revision record — 1.42.1 (2026-12-30)

Languages, step 4c: the pages around the starting checks follow the page language (English, Russian, Arabic). Wording about evidence, bands and repeats is unchanged in English and carried over sentence by sentence; "screener" stays the English word.

- **Start page of a check** (Reading, Listening, Writing; every status: ready, in progress, done, time ended, scheduled, paused, not available, failed to load). The page background is the light IELTS canvas instead of a dark frame, and "Return to IELTS home" is a quiet outlined button so the page has one main action.
- **Saved check result.** A learner reads it in the page language; a teacher, school admin or the owner always reads it in English. The page waits until it knows who is looking before it shows text. The sentences the server sends (next step, cautions) are translated from a fixed list.
- **Essay feedback page (learner's view).** Header, status, starting band card, criteria labels, the rewrite panel. The teacher's comments, the criteria names, quotes from the essay, the task and the essay stay English and are marked as English. The star before teacher notes is removed. The teacher's review desk on the same address is untouched and stays English; the learner's view switches the word-by-word page layer off for itself. An essay that fails to open shows a neutral header, because the page cannot know yet whose view it is.
- **Practice result (Reading and Listening marks).** Rebuilt in the layout of the saved check result. The tile "Answered / Total", which always repeated the total, is gone; the page shows correct answers and the number to look at again. The percentage is a whole number.
- **Guest start page.** Arabic added beside Russian and English. Arabic shows only where it was chosen (the landing choice or the app language), never from the browser language alone, because the landing page and sign-in are not in Arabic yet. Inside the English lesson the labels "Example" and "Tips" stay English on an Arabic page.
- **Stays English by rule:** the growth report (owner only) and every staff view.
- **Checked before approval was asked:** 52 states (24 start-page states, 6 saved results including no answers with conditions to review, unknown coverage, missing and failed, 7 essay-feedback states including waiting, no essay, a repeat with a saved rewrite, failed and not found, 5 practice results, 10 guest states from the first question to "save your progress" including a wrong answer and a lesson that fails to load) in three languages at 390 px and 1366 px, with no findings; a teacher with Arabic chosen sees the saved result in English, left to right.
- **Not translated yet:** the Speaking interview page, Assignments, Targeted, review results, the Speaking practice mock, the monthly report view and the exam room. The language choice stays closed.

### 14.61 Revision record — 1.42.0 (2026-12-30)

Languages, step 4b: Journey follows the page language (English, Russian, Arabic), and its layout is brought in line with the Home approved in 14.58 and 14.59 (owner: "Go ahead accurately and creatively", 2026-12-30). What Journey says about evidence, bands and repeats (Diagnostic Bible) is unchanged; the governed words "screener", "Screener result saved" and "This screener covers one Task 2 essay." are kept in English and carried into both translations sentence by sentence.

- **Header.** The dark hero that repeated the page title is replaced by a light card: the sentence about the starting point, then one line with the count of checks done, a bar per check and the count of teacher reviews shared. The learner's name is no longer put in front of the sentence.
- **Next step.** The same card as Home: blue outline, one title, one sentence, one full-width button. The step itself is still chosen by the rule in Diagnostic Bible 15B.1; each step now carries its sentence as a catalogue key, so Journey, Home and Assignments cannot drift apart in wording.
- **All your work.** One card of rows. The whole row opens the work; on phones the row shows a chevron and the action name is kept for screen readers, on wide screens the action name is shown next to the chevron. Counts read as "label: number" ("Not started: 2").
- **Folding sections** (teacher feedback, learning trail, the band explanation): one header line with the count on the far side and a drawn chevron; the eyebrow shows only when the section is open. The star mark before the teacher's name is removed.
- **Learning trail.** Each record is one row that opens it, with the same chevron rule as "All your work".
- **Starting checks.** Card notes are no longer cut after two lines: a sentence about the learner's record is never shortened with an ellipsis.
- **Target score.** For self-paced Prime learners the small typed-number dialog is replaced by the sheet already used for the test plan: nine score buttons from 5.0 to 9.0, Save, Close. A score cannot be typed wrongly, so the validation messages are gone; a failed save says "Could not save. Please try again."
- **What stays English:** skill names, the teacher's name and every word the teacher wrote (comments, next practice step, observations, conditions note, learning plan, report), task and mock titles, and the monthly report view. They are marked as English and read left to right; on an Arabic page English headings align to the right edge and English paragraphs to the left.
- **Arabic.** Counts written as "4 / 4" are held left to right. The dates of reports follow the page language.
- **Checked before approval was asked:** 16 states (school learner: every check done with reviews, the same with every section open, the learning plan open, nothing done, nothing done with no plan, a mix of in progress / time ended / no answers saved, waiting for review with paused and scheduled checks, the page failing to load, the starting-point summary failing; self-paced: no check, one check, all checks; Prime: all checks, the target sheet, the target sheet with a score picked) in English, Russian and Arabic at 390 px and 1366 px: no sideways scroll, nothing off-screen, no target under 40 px, no cut text, direction and language attributes right, nothing left in English but what is listed above.
- **Not translated yet:** the start page for guests, the pages of the starting checks and their results, the growth page, Assignments, Targeted, review results, the Speaking practice mock, the monthly report view and the exam room. The language choice stays closed.

### 14.60 Revision record — 1.41.1 (2026-12-30)

Languages, step 4a: four more learner pages follow the page language (English, Russian, Arabic). No layout was redesigned.

- **Pages:** the course unit (lesson cards, practice list, the cleared screen, the locked screen, the Prime offer after the free unit), the vocabulary step (before and after marking), the weekly league (with last week's result) and the list of mock tests.
- **What stays English:** everything that is course or test material, marked as English: lesson text, examples, tips, task and step titles, instructions, passages, questions, options, accepted answers and explanations. Skill names stay English. The mock test itself (the timed screens and its result) is not translated: it copies the computer-delivered test, which is in English.
- **Small changes made on the way:** the league shows places 1 to 3 as numbers, not medal emoji; arrows that mean "go" are mirrored in Arabic; the back links under a unit are 44 px targets; "stop" and "route" wording on the unit page now says "unit" and "course", matching the Course page since 1.40.0; service error text is replaced by a translated sentence.
- **Checked before approval was asked:** 20 states of the four pages (each kind of lesson card, practice, cleared, cleared free with the Prime offer, locked by order, locked by plan, a vocabulary lesson in progress and cleared, a step before answering, with an answer picked and after marking, the league board, last week's result and the not-yet-joined league, a full and an empty mock list) in three languages at 390 px and 1366 px, with the automatic screen checks of 14.58. The check now ignores items inside a strip that is meant to scroll sideways (the league ladder).
- **Not translated yet:** Journey, the start page for guests, the starting checks and their results, the growth page, Assignments, Targeted, review results, the Speaking practice mock and the exam room. The language choice stays closed.

### 14.59 Revision record — 1.41.0 (2026-12-30)

The school learner's Home, rebuilt and translated to match the Home approved in 14.58 (owner: "Go ahead", 2026-12-30). The way the next step is chosen (Diagnostic Bible 15B.1) is unchanged.

- **Order.** The same streak card as the other Home (Blaze, greeting, the streak, what today still needs, today's XP and the week; it opens the streak sheet; the owner asked for the full card in place of a one-line row, 2026-12-30), then one next-step card, then up to three short lists (Feedback to read, Pick up where you left off, New from your teacher), then the note about tasks that wait for the starting checks, the starting checks, the learner's own course, the test date if set, and the count of work the teacher is checking.
- **The next-step card** names the step in words after "Your next step", shows a due chip when the work has a date (red when it is late), and has one button. The step shown in the card is not repeated in the lists; "More below: N" says how much else there is. When the step is a targeted task, its reason stays under "Why this task" (a task Brains Heist chose, or a fresh check) or "Teacher's note".
- **Lists are rows, not cards.** Each row is one tap: a skill mark, the title, and one line with the kind of work and the due date. The three counters (New, Feedback, In progress), the summary sentence, the date line, the large course card and the separate "All caught up" block are gone: the next-step card says "You are up to date" or "Work your teacher is checking: N" itself.
- **Due dates count whole calendar days** on the learner's device: work due yesterday evening reads "Was due" this morning, not "Due today".
- **Language.** The page follows the page language (English, Russian, Arabic). Task, assignment and unit titles and the reason for a task are material or a teacher's words and stay English, marked as English. Other student pages that show the next step (Journey, Assignments) are not translated yet and keep the English step.
- **Checked before approval was asked:** eleven states (the pilot account's own data; many pieces of work with dates, one late; a brand-new learner; tasks waiting for the checks; course as the next step; everything done; only work being checked; only feedback; a new assignment; a Speaking practice mock; the work list failing to load), plus the streak sheet and the plan sheet, in English, Russian and Arabic at 390 px and 1366 px, with the same automatic screen checks as 14.58.
- **Not checked:** a real phone and a real school account; Russian and Arabic wording has been read by nobody but the author.

### 14.58 Revision record — 1.40.0 (2026-12-30)

Stage 3 start: Home and Course rebuilt and translated together. The owner saw five phone screens on a design canvas and approved the Home direction and, for Course, the route list ("Ok as recommended C", 2026-12-30).

- **Home for learners without a school IELTS teacher is one page for free, Prime and ended plans.** In order: the streak card (Blaze, the streak, what today still needs, the week), a mock test or Speaking practice mock that is already started or newly given (Diagnostic Bible 15B.1: continue your work), one "next step" card with one button (the current course unit; the way to Prime when the next unit is locked; the course when all units are done), three doors (results and feedback, starting checks, mock test), the test date, skill practice for Prime learners, and one IELTS Prime row. The course map is no longer repeated on Home. The four older Home layouts for these learners (before the first check, after it, Prime, ended plan) are retired; the school learner's Home is unchanged in this version and is next.
- **Course is a route list (amends 13.6).** A short header (title, streak chip, progress bar with "Units done: N of M", the test date, the two paths), then four chapters that fold. The chapter holding the current unit opens by itself with that unit unfolded: its steps as chips and one button. Any unit can be unfolded in place; a locked unit says what opens it. The winding map, the hero that repeated the course title, the unit sheet and the "You are here" badge that covered the "Free" chip are gone. The page is about two screens instead of five.
- **The streak** is a chip in the Course header and a card on Home; both open the same sheet. A streak of nought reads "No streak yet". The week strip shows short weekday names in the page language.
- **No emoji** on Home, Course, the streak sheet's week strip, the test-date strip, the league card and the mock card: icons are drawn. Arrows that mean "go" are mirrored in Arabic.
- **Language.** Home, Course, the streak sheet, the celebration, the test plan sheet, the seat request, the league card, the mock card and the Speaking practice mock card follow the page language (English, Russian, Arabic). Unit and task titles, lesson subtitles and skill names are course material and stay English, marked as English and right-aligned on Arabic pages. Badge names and details, chapter names, daily goals and XP rules arrive in English and are translated from the catalogue. Counts are written as "label: number".
- **Checked before approval was asked:** 27 states of Home and Course (new learner, free, at the Prime wall, Prime at unit 1, Prime mid-course, all done, test in the past; vocabulary path; a locked unit of each kind; folded and unfolded chapters; the streak sheet with and without a streak; the plan sheet; the first-visit welcome; the celebration) in English, Russian and Arabic at 390 px and 1366 px: no sideways scroll, nothing off-screen, no cut text, no overlap, no touch target under 40 px, right direction, nothing left untranslated.
- **Not checked:** a real phone, real accounts and real course data; Russian and Arabic wording has been read by nobody but the author.

### 14.57 Revision record — 1.39.1 (2026-12-30)

A fault reported by the owner with two phone screenshots (05:48 and 05:49 Asia/Bishkek), with Arabic chosen: on the English Home and Assignments pages the tab marker sat on the wrong tab (Journey while on Home), the "Brains Heist" arrow pointed right, and the date was written in Arabic.

- **Cause.** The Arabic layout rules of 1.37.0 to 1.39.0 were written as `[dir="rtl"] …`. The app's outer layer is `dir="rtl"` whenever Arabic is chosen, also around IELTS pages that are still English, so those rules mirrored parts of English pages. The checks of 1.37.0 looked at the page direction and for Arabic words, not at the picture.
- **Fix.** Every such rule is tied to a translated page (`[data-ielts-language="ar"] …`); a test refuses `[dir="rtl"]` in IELTS style files. Dates written with the shared date helper are English on IELTS learner pages; translated pages format their own dates.
- **New check, from now on:** untranslated learner pages are compared pixel by pixel between English, Arabic and Russian. Home, Assignments, Targeted, Course, a unit, Mocks, Journey and League were identical in all three after the fix.

### 14.56 Revision record — 1.39.0 (2026-12-30)

Stage 2, the feedback card, under the owner's approval of the order ("امشي بالمقترح", 2026-12-30): the feedback card first, then Home and Course rebuilt and translated together, then the remaining learner pages, and only then the language choice opens.

- **The learner's feedback card follows the page language** (English, Russian, Arabic): its title and labels, the working and "get feedback" states, the estimated band, the criterion estimates, the small print and the messages of the feedback service. The governed labels are translated under Diagnostic Bible 2.11.1.
- **The feedback itself stays English and reads left to right**: comments, quotes from the learner's work, actions, the next step, the transcript, the essay with highlights and corrections, and the names of the IELTS criteria.
- **The teacher's card stays English** on every page.
- **No emoji** on the card: the microphone, pen and compass are drawn icons.
- **Checked** in three languages at 390 and 1366 px for Writing and Speaking: no feedback yet, feedback that could not be prepared, feedback ready for a self-paced learner, ready and waiting for the teacher, and ready and checked by the teacher.
- **Not tested**: feedback on a real essay or recording; a real phone.

### 14.55 Revision record — 1.38.0 (2026-12-30)

Interface languages, step 2 of 3, under the owner's go-ahead ("اوك", 2026-12-30) and the rules of 1.37.0.

- **Translated in this step**: Reading (task and result), Listening (task and result), Writing (task and the page after hand-in), Speaking (task and the page after hand-in), their loading, "not available" and Prime-only screens, the skills summary of a set and the school-assignment status block.
- **Test material stays English and reads left to right inside an Arabic page** (`ENGLISH_CONTENT`): the passage, questions, answer options, typed answers, cue card, task prompts and scope lines, charts, sample answers, the learner's own essay, skill names and tips. "True · False · Not given" and "You should say:" are the words of the test and stay English.
- **Counts need no plural forms.** Sentences with a number are written as a label and a number ("Верно: 3. Нужно разобрать: 3.", "أخطاؤك: 3"), so they are right for every number in Russian and Arabic. In English "You have 2 unanswered question(s)." became "Unanswered questions: 2."
- **Clocks, scores and word counts keep Western digits and left-to-right order** in every language.
- **The feedback card stays English in this step**, marked as English content: the feedback is about the learner's English, and the card is rebuilt and translated as the next stage 2 item.
- `IeltsLocaleContext` is the light module components read the language from; pages are wrapped with `withIeltsLocale` from `IeltsLocale`.
- The language choice stays closed (1.37.0) until Home and Course are translated (step 3).
- **Checked** in English, Russian and Arabic, at 390 and 1366 px, on every task learners can reach: 11 Reading, 6 Listening, 11 Writing (through hand-in), 13 Speaking (with a test microphone through recording and hand-in), with automatic checks for sideways scroll, cut text, small targets, page direction and any sentence left in English outside test material.
- **Not tested**: a real phone, real audio, a real microphone; the wording has not been read by a second person.

### 14.54 Revision record — 1.37.0 (2026-12-30)

Stage 2, interface languages, step 1 of 3, under the owner's instructions ("Russian / English switch", then "Can we add Arabic too?" and "Go ahead and be very careful", 2026-12-30).

- **Three interface languages: English, Russian, Arabic.** IELTS pages are translated sentence by sentence from one catalogue (`src/i18n/ielts/messages.ts`), keyed by the English sentence, which is also the fallback. A page is translated only when it is wrapped in `withIeltsLocale`; it then carries `lang` and `dir` itself. Arabic pages run right to left.
- **Test material is never translated**: passages, questions, prompts, audio, and feedback on the learner's English stay in English.
- **No word-by-word translation on learner pages.** Before this, a learner who had chosen Russian or Arabic in the main app saw IELTS pages with single words swapped inside English sentences, laid out right to left in Arabic, with no way to switch back inside IELTS. Every learner route under `/ielts` is now marked English, left to right, and closed to the general page layer; only a translated page changes that. Staff routes (programme, admin, reviews, exam management, marking, studios) keep the school portal's translation.
- **Translated in this step**: the student shell, Account, the page shown after deleting an account, the effects setting, and Prime in all its states.
- **Values inside Arabic text stay in one piece.** Prices, numbers, e-mail addresses and names are wrapped in direction isolates, so "$34.50" is not shown as "34.50$" and "IELTS Prime · 3 months" is not split. Dates and numbers use Western digits in every language.
- **One price everywhere: US dollars, by card (owner decision, 2026-12-30: "cancel treating Kyrgyzstan separately; everything in dollars").** Payment by local transfer (MBank, O!Dengi, Elsom) is removed from the Prime page; it had been shown to every learner in every country and had never been used. The landing page shows the same dollar prices in Russian and English, with no som prices, no transfer wording and no struck-through price. The reminder e-mails quote $14.50 a month and card payment only. The owner's transfer tools and the database tables stay in place, unused.
- **The language choice is closed** (`IELTS_LANGUAGE_CHOICE_OPEN = false`) until the practice pages (step 2) and Home and Course (step 3) are translated. Until then translated pages follow the language already chosen in the main app, and the owner can open the choice on one device with `/ielts/account?languages=1`.
- **After deleting an account** the learner now lands on `/ielts/account/deleted`, a page that needs no sign-in. Before, deleting signed the learner out and the sign-in screen replaced the confirmation before it could be read.
- **Checked** in English, Russian and Arabic, at 390 and 1366 px: 13 Prime states and 11 Account states each, with automatic checks for sideways scroll, cut text, small targets, the page direction, and any sentence left in English on a translated page. Other learner pages (Home, Course, a unit, Reading, Listening, Writing, Speaking, Mocks) were opened with Arabic chosen: English, left to right, no Arabic words.
- **Not tested**: a real phone; Arabic and Russian wording has not been read by a second person.

### 14.53 Revision record — 1.36.0 (2026-12-29)

Stage 2, the Prime page, under the owner's go-ahead ("Go ahead", 2026-12-29), the owner's earlier decisions (plain prices, no discount; exact unlock list) and the every-case rule of 1.34.1.

- **The Prime page is rebuilt in the student shell** (`IeltsPrime.tsx`, `ielts-prime.css`, prefix `ipr-`; the local-transfer block uses `ipl-`). No inline styles and no emoji remain on the page or in the local-transfer block. Payment logic (card checkout, Google Play, restore, local transfer, the iPhone rule) is unchanged.
- **One choice, one button.** The three plans are one radio group; the 3-month plan is chosen at the start (or the plan in the link). One button carries the action and the price of the chosen plan ("Pay by card · $34.50"). On a phone it stays at the bottom of the screen; while the local-transfer form is open it returns to the page, so it never covers the form.
- **Plain prices.** Each plan shows what is charged and how often. Plans longer than a month also show the same price as one month's worth ($34.50 over 3 months is $11.50 a month; $99.50 over 12 is $8.29), which is arithmetic, not a discount. Google Play prices come from the store and show no per-month figure.
- **The pass.** What Prime opens is one dark card with a gold edge, with the exact four items of 1.31.0 and nothing more.
- **Honest states.** The page waits for the account before showing prices. A learner with a school seat is told the school gives full access and there is nothing to pay (before, they were told their checkout was successful). After a payment the page says it is activating and checks by itself; once active it says what is open, with the way to manage or cancel. The line under the button says what is charged, how often, and how to cancel.
- **Checked in every state** at 390 and 1366 px: signed out; free; free without local transfer; transfer form open; transfer being checked; transfer not found; yearly chosen; card checkout failing; payment received; Prime by card; Prime without a subscription record; school seat; Android app free and Prime; iPhone app free and Prime.
- The local-transfer example name is now "Имя и фамилия".
- **Not tested**: a real card payment, a real Google Play purchase, a real phone.

### 14.52 Revision record — 1.35.0 (2026-12-29)

Stage 2, fourth page, under the owner's go-ahead ("Ok", 2026-12-29) and the every-task rule of 1.34.1.

- **Speaking practice is rebuilt in the Reading look** (`IeltsSpeakingTask`, `ielts-speaking.css`). No inline styles and no emoji remain on the page.
- **Cue card and dock.** The task is a paper card that scrolls: the prompt, "You should say", then the questions (for Part 2 only after the long turn, as before). One navy dock at the bottom carries the whole recording: a gold microphone button; the preparation countdown; the live recording (the dock turns dark red, with a blinking dot, a large timer, a line with a marker at the minimum, and Stop); then listen back, Re-record and Submit.
- **No one-tap loss.** Re-record needs a second tap within four seconds.
- **The microphone.** A refused or missing microphone shows a message in the dock with how to allow it, in place of a browser alert that froze the page. A second tap on Start while the permission question is open does nothing.
- **One length rule for every task (owner instruction, 2026-12-29: "evaluate what's best for the app and the students and make it generalized for all tasks").** `speakingPracticeLimits(part)` is the only source, for reviewed and unreviewed tasks alike:

  | Part | At least | Stops at | Why |
  |---|---|---|---|
  | 1 | 1:00 | 3:00 | A main question and follow-ups, 2 or 3 sentences each |
  | 2 | 1:00 | 2:00 | The long turn: IELTS asks for one to two minutes and stops the candidate at two |
  | 3 | 2:00 | 5:00 | A discussion with longer answers to several questions |

  Before this, four reviewed tasks accepted a one-second recording (too short for the feedback service, which needs 15 seconds, so the learner handed in and got nothing back), Part 2 demanded 2:00 (the exam's maximum, so a good 1:30 answer could not be handed in), and every task recorded for up to 10:00. The hand-in button names the task's real minimum (it always said 2:00) and says "to hand in" outside assignments.
- **The limit really stops the recording.** The stop at the limit was called from an older render in which the page did not yet know it was recording, so nothing happened: the clock froze at the limit while the microphone kept recording. The stop now asks the recorder itself. The preparation countdown and the recording clock no longer start or stop anything from inside a state update, so the recording starts exactly once when preparation ends (in development it started twice and the clock ran at double speed).
- **After hand-in**: the shared tick header with one next step, teacher feedback notice, the practice feedback card, and the recording's length.
- **Unchanged**: how recording, preparation, upload, assignment completion and feedback work.
- **Class names.** The new pages' classes no longer share any name with older style files: result `rdr-`, Writing `wrp-`, Speaking `spk-` (they were `rr-`, `wr-`, `sp-`, which the teacher review result, the Writing review and the Speaking pilot already used, so each could restyle the other inside one visit). `tests/ieltsPracticeClassNames.test.mjs` keeps it so.
- **Acceptance.** `tests/ieltsSpeakingRedesignDom.test.mjs`. All 13 reachable Speaking tasks opened at 390 and 1366 px with a test microphone: start, preparation (one full 60-second countdown to automatic recording), record, stop, listen back, the two-tap Re-record, one hand-in, and a refused microphone. All Reading (11), Listening (6) and Writing (11) tasks re-run after the rename. Not checked: a real microphone on a phone, and feedback on a real recording.

### 14.51 Revision record — 1.34.1 (2026-12-29)

Owner instruction (2026-12-29): do not leave variants unchecked. Every Reading set, Listening set and Writing task a learner can reach (11, 6 and 11) was opened on the new pages at 390 and 1366 px, each question answered and each result opened, with an automatic check of every screen for sideways scrolling, off-screen parts, cut text and small touch targets. Three small corrections came out of it:

- The Reading sheet handle is 44 px tall (was 34).
- A long Writing task fades out at the bottom of its card, so it visibly continues, and the card may take half the screen.
- The proof finder reads explanations that quote two places joined by "..." and uses the first part it finds.

**Rule from now on:** a rebuilt page is checked against every reachable task of its skill, at both widths, before it is offered for approval.

### 14.50 Revision record — 1.34.0 (2026-12-29)

Stage 2, third page, under the owner's go-ahead ("OK go ahead", 2026-12-29).

- **Writing practice is rebuilt in the Reading look** (`IeltsWritingTask`, `IeltsWritingDone`, `ielts-writing.css`). No inline styles and no emoji remain on the page.
- **The task folds; the page is the paper.** On a phone the task sits in a blue card that folds to one line so the essay has the screen; it stays in the page for the exam guard. "Before you write" holds the four tips. From 900 px the task and the paper sit side by side and nothing folds.
- **Words, time and hand-in stay in view.** The top bar shows the time spent. The bottom bar shows the word count against the task minimum with a line that turns from orange to green when the minimum is reached, and the Hand in button. Under 50 words the button is off and says why.
- **No one-tap delete.** "Clear" is replaced by "Start again", which needs a second tap within four seconds.
- **After hand-in**: a navy header with a tick, what happened, and one gold next step; then teacher feedback (when it exists), the practice feedback card, the word and time figures, the learner's own response (folded) and the sample answer.
- **Task 1 figures.** A drawn chart (with its table of exact values) sits in the task card, which is taller when there is a figure and says "Show the chart" when folded. Older prompts that carry their table and bars as typed characters keep fixed-width type and scroll sideways, so the columns stay aligned.
- **Every Task 1 is Task 1.** "Task 1 Academic" and "Task 1 General" were shown as Task 2 with a 250-word minimum; they now show Task 1, 150 words (or the reviewed task's own minimum), "report" or "letter", and tips that fit a letter.
- **Unchanged**: the exam guard, the 50-word floor, the assignment completion rules, when feedback starts, and every governed sentence.
- **Acceptance.** `tests/ieltsWritingRedesignDom.test.mjs`. Rendered checks: sample data at 390 and 1366 px. Not yet checked with a phone keyboard open.

### 14.49 Revision record — 1.33.0 (2026-12-29)

Stage 2, second page, under the owner's approval of 1.32.0's look ("ok", 2026-12-29).

- **Listening practice is rebuilt in the Reading look** (`IeltsListeningTask`, `ielts-listening.css`, on top of `ielts-reading.css`). No inline styles and no emoji remain on the page.
- **The player is pinned.** A navy bar under the top bar holds one round gold button, the time, a progress line and the status line. Its words, and whether the button can be pressed, still come only from the single-play rules (`listeningPlayerPresentation`): heard once, no seeking, resume only after an interruption. Before play the button pulses gently; while playing it shows four moving bars; at the end a tick.
- **Questions scroll under it** as cards with a numbered badge that turns blue once answered. The top bar shows the count of answers; sections are pills.
- **Hand in stays at the bottom** and says how many are answered. Blanks are named before hand-in for every learner. Loading shows the page's shape.
- **Result** is the Reading result without a passage: score ring, one next step, each mistake with the right answer and the explanation when there is one. "Show me why" appears only when there is something to show.
- **Acceptance.** `tests/ieltsListeningRedesignDom.test.mjs`. Rendered checks: sample data at 390 and 1366 px. Not yet checked with real audio on a phone.

### 14.48 Revision record — 1.32.0 (2026-12-29)

Owner approval (2026-12-29) of three design directions for Reading on a phone ("all are necessary"): evidence hunt, question lens, result that teaches. Stage 2, first page.

- **Reading practice is rebuilt in one shared look** (`IeltsReadingTask`, `IeltsReadingResult`, `ielts-reading.css`): warm paper ground, navy ink, serif passage, the product's sans for everything else. No inline styles and no emoji remain on the page.
- **The passage stays; the question rides on a sheet.** On a phone the question, its answers and the Back / Next buttons sit on a sheet at the bottom. A handle folds it to one line so the whole passage can be read, and it opens again on the next question. From 900 px the passage and the question sit side by side and nothing folds.
- **Prove it.** Every sentence of the passage can be tapped (or chosen with Enter or Space) to mark it as the proof for the current question; it turns highlighter yellow. Marking is optional, never blocks Next or Hand in, is kept on the page only, and is never sent or scored.
- **Progress** is a row of segments, one per question: blue when answered, orange and taller for the current one; each is a button to that question. An "Aa" button cycles three passage text sizes and remembers the choice on the device.
- **Hand in.** Blanks are named before hand-in for every learner, with "There is no penalty for a guess in IELTS" for unassigned practice. While answers are marked the button shows a moving band and "Marking your answers…". Loading shows the page's own shape in grey, not a logo.
- **Result.** A navy header holds a gold ring with the raw score, a one-line headline ("4 right. 2 to look at."), the governed line that it is not a readiness band, and one gold button to the next step. Below: a strip of green and orange segments, then one card per mistake with the learner's answer, the right answer, the proving sentence from the passage in highlighter yellow, whether the learner had marked that sentence, and where it is. The first mistake is open; the others open with "Show me why". Right answers are folded. Assigned work still shows no answers here. The canned "Personalized Improvement Plan" and the three notices are removed.
- **Proof sentences are found, not authored.** They are matched from the explanation the database returns after hand-in. Where an explanation quotes nothing from the passage (Not Given, main-idea questions), no sentence is claimed.
- **Motion** is limited to what the learner touches (option, proof highlight, segment, sheet, ring) and is off under "reduce motion".
- **Acceptance.** `tests/ieltsReadingRedesignDom.test.mjs`, `tests/ieltsReadingEvidence.test.ts`. Rendered checks: sample data at 390 and 1366 px.

### 14.47 Revision record — 1.31.0 (2026-12-29)

Owner approval (2026-12-29) after the full product review (stage 1: trust and basics).

- **Account page (`/ielts/account`).** Reached from a person button in the top bar of every tabbed student page. It shows the plan (school, Prime with its renewal date and a manage link, or Free with one button to the Prime plans), the Effects and sound control, help by email, Sign out, and Delete my account. Deleting asks the learner to type DELETE. A school account and a running subscription are refused with a plain reason; an account that cannot be removed at once becomes a recorded request and the learner is told "within 7 days".
- **Unfinished answers are kept.** Reading, Listening and Writing practice save the learner's answers on the device as they work and give them back after a refresh, with one green line saying so. The saved copy is removed on hand-in, on sign-out and after seven days. Exam mode and the starting checks keep their own server-side saving.
- **Prime page.** No crossed-out prices and no "launch discount". Buttons say "Pay by card" (web) or "Subscribe with Google Play" (Android app); the word Paddle is not shown to learners. "What you get with Prime" lists exactly: all 20 units, all 6 vocabulary lessons, instant feedback on Writing and Speaking, a full mock test. After payment the two buttons go to the course and to the Account page.
- **Result page (Reading, Listening).** When the task belongs to a unit or an assignment, the first thing under the title is one button back to it. The task name is readable grey, not pale. The Prime advert states only what Prime gives; "unlimited" is never used.
- **One front door.** A signed-out visitor who opens `/ielts` with no query is sent to `/ielts-prep` (in the app: `/ielts/start`).
- **Learners without a school** who open a practice page directly are pointed to their course map, never told their school disabled it.
- **Acceptance.** `tests/ieltsStageOneDom.test.mjs`, `tests/ieltsDraft.test.mjs` and `tests/ieltsDeleteAccountDatabase.test.mjs`.

### 14.46 Revision record — 1.30.0 (2026-12-29)

Owner approval (2026-12-29) after a click-through as a student.

- **Home** never says “all caught up” while its next step asks the student to start a check or a course unit. “Explore other practice tools” appears only when the school has extra practice switched on.
- **Journey.** “Teacher feedback” is folded with a count once there is feedback, and opens when the next step points to it.
- **Assignments.** A task title keeps at least 14rem or takes its own line; it is never squeezed beside its button.
- **Targeted.** The page lead reads “Short tasks chosen from your own results.” Inside a task Brains Heist chose, the reason is titled “Why this task”.
- **Writing check feedback.** A student sees “Your essay and feedback” and goes back to My journey. The teacher bar, “All essays” and the review desk wording are for reviewers only.
- **Mock tests.** When the open section's time has ended the course card says “Your mock test time is over” and leads to the mock list, whose button reads “Hand in what you saved”, with one line saying only saved answers count.
- **Starting checks.** A check with blanks reads “Some questions unanswered” (Diagnostic Bible 2.11.0).
- **Speaking mock.** “← IELTS home” on every screen before the sound and microphone checks; never during the test.

### 14.45 Revision record — 1.29.0 (2026-12-21)

Owner request (2026-12-21): an outside learner could not find the Speaking mock. Section 13.14 adds the Home card for learners without a school and the wording they see (Diagnostic Bible 2.10.0 section 10.12).

### 14.44 Revision record — 1.28.3 (2026-12-16)

Automatic fresh checks (Diagnostic Bible 2.9.2 section 15H rule 9): one line in section 13.19 for how a fresh check is labelled. Presentation only.

### 14.43 Revision record — 1.28.2 (2026-12-16)

Owner decision (2026-12-15 and 2026-12-16): targeted practice is also chosen automatically (Diagnostic Bible 2.9.0 section 15H). New section 13.19 for how a chosen task is labelled for students and teachers. The rules themselves are in the Diagnostic Bible; this section adds presentation only.

### 14.42 Revision record — 1.28.1 (2026-12-15)

Owner report (2026-12-15) of wrong buttons. A Reading, Listening, Writing or Speaking practice task opened from a teacher's assignment said "Back to Home" and left the assignment; it now says "Back to assignment" and returns to that assignment, opened (course units and Home are unchanged). Section 13.18: computer mock tests join "All your work" as counts only. No assessment, scoring, access or evidence change.

### 14.41 Revision record — 1.28.0 (2026-12-15)

Owner report (2026-12-15): users find IELTS navigation unclear ("unclear what to do next") and the Journey "not accurate or clear" with missing results. Owner approval of the preview the same day. New section 13.18: one next step on Home, the same step on Journey, and an "All your work" list on Journey. It presents work the student already has under Diagnostic Bible 2.8.4 section 15B.1; it assigns nothing, scores nothing and changes no access, assessment or evidence rule. The owner's 2026-11-23 instruction to keep Assignments and Targeted groups folded closed stands.

### 14.37 Revision record — 1.26.1 (2026-11-30)

Owner request (2026-11-30): band boxes start from the average of the student's results per skill (Diagnostic Bible 2.8.1 section 9.4A). Section 13.16 wording for an unsaved starting value now says how many results were averaged.

### 14.36 Revision record — 1.26.0 (2026-11-29)

Owner decision (2026-11-29): a current level report for the school's administration with the teacher's exact expected bands. New section 13.16 (Diagnostic Bible 2.8.0 section 9.4A).

### 14.35 Revision record — 1.25.0 (2026-11-27)

Owner request (2026-11-27): Mock Test 1 Writing rewrite on computer for the two IELTS batches. New section 13.15 (Diagnostic Bible 2.7.5 section 12B).

### 14.34 Revision record — 1.24.0 (2026-11-27)

Owner request (2026-11-27): the class report becomes the per-batch mark book. Section 13.13 gains the grouped course, mock and real IELTS columns, the student card mock table, the one-row-per-student Excel download and the printed equivalents (Diagnostic Bible 2.7.4 section 15.1).

### 14.33 Revision record — 1.23.2 (2026-11-23)

Owner check (2026-11-23, screenshots): the To do and Feedback ready groups were still open. Every group on Assignments and Targeted now starts folded closed; a set opened from Home opens its own group.

### 14.32 Revision record — 1.23.1 (2026-11-23)

Owner instruction (2026-11-23): "keep them in Assignments and Targeted tabs collapsed closed by default." The Speaking practice mock group is on both tabs, folded closed, with its count in the heading. Home is unchanged.

### 14.31 Revision record — 1.23.0 (2026-11-23)

Owner report (2026-11-23): Jess gave Gulzada a Speaking practice mock and Gulzada could not find it. The mock card was only on Journey, below the starting step; Home said "All caught up". Section 13.14: the mock now shows on Home and Assignments with the student's other work. No assessment, access or assignment rule changes.

### 14.30 Revision record — 1.22.1 (2026-11-23)

Owner check (2026-11-23): "doesn't it show the School logo before the school name?" Printed IELTS reports now show the school's logo before the school name, by the same rule as Brains Heist school documents (logo, else initials). Print waits for the logo to load, for at most 2.5 seconds.

### 14.29 Revision record — 1.22.0 (2026-11-23)

Owner instruction (2026-11-23): "printing any report should follow the smart printing settings we use in Brains Heist." The class report now prints through Brains Heist smart printing (section 13.13): the shared booklet planner, keep-together, print sides, pages per side, exact sheet counts, blank spacers and the printer reminder, with fixed A4 pages and the school document register. This is the rule for every IELTS report that prints from now on.

### 14.28 Revision record — 1.21.0 (2026-11-23)

Adds section 13.13, the teacher class report (owner request 2026-11-23): whole-class grid and each-student lists of the IELTS work given, with states and governed results, print/PDF and Excel download.

### 14.27 Revision record — 1.20.0 (2026-11-22)

Step 3 of the owner-approved teacher IELTS map: the same tab bar on every teacher page (Speaking sessions and interviews, Writing screener reviews, the review list and practice reviews), and in school administration instead of a second IELTS menu, with a School tab for results, student journeys and settings. Former school-admin IELTS addresses map onto the bar. Assessment, access, review and exam-guard rules are unchanged.

### 14.26 Revision record — 1.19.0 (2026-11-22)

Step 2 of the owner-approved teacher IELTS map: the Practice tab becomes Assign with "Give new work" (four ways to give work); the "Create an assignment" scope screen is retired; finished Speaking practice mocks join Reviews and "Needs you now". Assessment, access and review rules are unchanged.

### 14.25 Revision record — 1.18.0 (2026-11-22)

Owner request (2026-11-22, "Go and stay creative and smart"): one IELTS map for teachers. Adds section 13.12 (tab bar with Speaking, the IELTS map on Today, the Speaking desk) and updates sections 4, 6.1 and 12.2 to the real tab set. Removes the 1.17.2 Speaking button from the independent IELTS home: teachers land in the programme workspace, so it never reached them. Assessment, access and evidence rules are unchanged.

### 14.24 Revision record — 1.17.2 (2026-11-22)

Owner report: a teacher could not find the Speaking page. IELTS home's School tools now show "🎙️ Speaking: interviews and practice mocks →" (to `/ielts/speaking-pilot`) to the same teachers who see the Review Queue. No other change.

### 14.23 Revision record — 1.17.1 (2026-11-22)

Owner request (2026-11-22): more mocks so students do not all answer the same questions, with an automatic mix. The Speaking practice mock teacher panel (section 13.11) gains the "Automatic" default and the "Give everyone listed a mock" button. Diagnostic Bible 2.7.1 section 10.12. No other screen changes.

### 14.22 Revision record — 1.17.0 (2026-11-21)

Teacher, review and owner screens for the Speaking practice mock (section 13.11, Diagnostic Bible 2.7.0 section 10.12). Owner instruction: show the exact lines and their number before any paid generation, and approve audio per line. The only existing-screen changes are the sitting label, one panel in the Speaking studio, one answer list in the review, and practice-mock labels on the student result.

### 14.21 Revision record — 1.16.0 (2026-11-21)

Owner request (2026-11-21): a Speaking mock students take alone with a recorded examiner, "very simple and easy" for young students with weak English, with one clear action per screen, big buttons, a microphone check, visible timers and a clear recording state. New section 13.11. Diagnostic Bible 2.7.0 section 10.12. No existing screen changes, apart from one card added to the student Journey.

### 14.20 Revision record — 1.15.0 (2026-11-21)

Owner request: every Writing screener shows a starting point to the teacher and the student, and the essay check marks every mistake. Section 13.10 adds the starting band card for teacher and student. Diagnostic Bible 2.6.0 sections 10.9 and 10.11.

### 14.19 Revision record — 1.14.0 (2026-11-18)

The owner approved word-by-word highlighting during playback and "play from here", with no extra cost for new interviews and one extra transcription per older recording only when a teacher asks. Section 13.9 adds the presentation rules. Diagnostic Bible 2.5.1 is unchanged: the transcript still carries no score, timed words are not shown or assessed, and access follows the transcript.

### 14.18 Revision record — 1.13.0 (2026-11-18)

Owner request after reviewing the interview screen: keep the recording controls in reach while scrolling, and stop asking the teacher to replace the "not assessed" Pronunciation note when the listening pass already heard specific words. Section 13.9 adds the floating player and the listening-based Pronunciation draft. Diagnostic Bible 2.5.1 is unchanged: pronunciation still comes only from audio, the placeholder still cannot be shared, and the teacher confirms everything. Word-by-word highlighting during playback and "play from here" need word timings that are not stored yet and are not part of this version.

### 14.17 Revision record — 1.12.0 (2026-11-14)

After the owner reviewed what Aitegin and Dair saw: result-first student page, full names, phone layout, overall-band check, no shared placeholders, no stale AI drafts.

### 14.16 Revision record — 1.11.0 (2026-11-14)

Teacher-only Speaking AI band estimates in step 3 (Diagnostic Bible 2.5.0 section 10.10).

### 14.15 Revision record — 1.10.0 (2026-11-14)
**Authority.** Owner request on 2026-11-14 for Writing review with the Speaking-style colour highlights, an estimated band the teacher confirms, and feedback students find genuinely useful. Diagnostic Bible 2.4.0 section 10.9 defines what these mean.

**Change.** Added 13.10; 13.3 cross-reference.

### 14.14 Revision record — 1.9.0 (2026-11-14)

Guided one-screen interview review and the Teacher Speaking band hero (Diagnostic Bible 2.3.0 section 10.8), after the owner found the separate share-then-grade step confusing.

### 14.13 Revision record — 1.8.1 (2026-11-14)
**Change.** 13.9: interview dialogue layout with grey teacher lines, legacy-feedback note and upgrade button, honest wording when pronunciation was not checked.

### 14.12 Revision record — 1.8.0 (2026-11-13)
**Authority.** Owner request on 2026-11-13 for colour-highlighted Speaking transcripts, pronunciation transcription with a play button, Part bands, and a premium student result with a collapsible transcript. Diagnostic Bible 2.2.0 section 10.7 defines what these mean.

**Change.** Added 13.9 (criterion colours with text tags, highlight notes, pronunciation word cards, collapsible student transcript, Speaking result hero).

### 14.11 Revision record — 1.7.1 (2026-11-07)
**Change.** 14.1a low-end rule for the website now uses reported memory first (cores only when memory is unknown); the owner's 16 GB laptop reporting 2 cores was wrongly kept still. Diagnostic Bible unaffected.

### 14.10 Revision record — 1.7.0 (2026-11-07)
**Authority.** Owner decision on 2026-11-07 to show the full animated Blaze on the website, after the download, battery and calm-website trade-offs were explained. Diagnostic Bible 2.1.0 unchanged; no scoring or assessment impact.

**Change.** Added 14.1a (website animated Blaze, silent, same surfaces, still on low-end devices). The IELTS website remains silent (14.5a); quiet surfaces (14.3) are unchanged.

### 14.9 Revision record — 1.6.0 (2026-11-07)
**Authority.** Owner instruction on 2026-11-07 to use the owner's Blaze artwork as the animated 3D Blaze in the app. Diagnostic Bible 2.1.0 unchanged; no scoring or assessment impact.

**Change.** 14.2 now names the animated character and its moves. Surfaces (14.1), quiet surfaces (14.3), celebration limits (14.4), controls and fallbacks (14.5) and growth meaning (14.6) are unchanged; streak tiers still show through size, glow, embers and crown.

### 14.8 Revision record — 1.5.0 (2026-11-06)
**Authority.** Owner instruction on 2026-11-06 to use the shared Brains Heist sound set in Brains Heist and IELTS. Diagnostic Bible 2.1.0 unchanged; no scoring or assessment impact.

**Change.** Added 14.5a. No other section changed.

### 14.7 Revision record — 1.4.0 (2026-11-05)
**Authority.** Owner approval on 2026-11-05 of the native app motivation layer (3D Blaze with tap and tilt, growth tiers, evening weakness and reminder, home-screen widget, unit-complete celebration, app-wide haptics), after the conflict with 12.4 and 13.6 was raised. Diagnostic Bible 2.1.0 unchanged.

**Change.** New section 14. Sections 1–13 are unchanged for the website.

### 13.7 Revision record — 1.3.0 (2026-11-01)
**Authority.** Owner instruction on 2026-11-01 (self-paced learners have no teacher; premium course presentation) and Diagnostic Bible 2.1.0.

**Change.** Section 13.3 adds the label for learners without a school; new section 13.6 covers the course map, lesson cards, celebration motion and estimate range bars.

### 13.8 Revision record — 1.2.0 (2026-10-19)
**Authority.** Owner instruction on 2026-10-19 aligning the Bibles with best practice for results, and Diagnostic Bible 2.0.0.

**Change.** New presentation contracts for:
- indicative ranges;
- provisional learning states;
- AI feedback labels;
- the weekly batch view;
- problem reporting;
- mock capture.

Sections 1–12 are unchanged, and the release evidence in sections 7A and 10 applies to all new screens.
