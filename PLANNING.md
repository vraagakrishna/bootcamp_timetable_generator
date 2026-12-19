# Bootcamp Timetable Generator: Technical Implementation Plan

## 1. Purpose of this document

This document turns the product requirements in `README.md` into an implementation plan. It selects a technical approach, describes the browser data model and scheduling engine, defines the user journeys, and lays out manual verification and GitHub Pages deployment.

This is a planning document only. It does not contain application or deployment code.

## 2. Important requirement clarification: choosing a planning period

The application must not assume that the user is planning the current calendar month.

The user will explicitly select a planning month from a month picker. The picker must allow any supported past or future month so that the user can:

- plan future timetables in advance;
- recreate and test previous months;
- compare a generated historical timetable with one that was prepared manually; and
- reopen, amend, regenerate, or view an existing plan.

If the selected month belongs to a configured grouped period, such as December 2026 and January 2027, the application will resolve it to the single grouped planning period and clearly display the complete date range. Only one plan, lesson allocation, and budget will exist for that grouped period.

All date calculations must use the selected planning period, not the current date. The current date may be used only for display conveniences such as initially suggesting the current month and recording audit timestamps.

This requirement is also specified in the Month row of section 4.1 in `README.md`.

## 3. Delivery constraints and guiding decisions

### 3.1 Hosting interpretation

GitHub Actions is the build and deployment mechanism; GitHub Pages is the static website host. A workflow will build the application and publish the generated static artifact to GitHub Pages.

### 3.2 Selected technology

| Area                 | Decision                                                        | Reason                                                                                                                                                                                                             |
| -------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Language             | TypeScript                                                      | Strong typing is valuable for a rule-heavy data model and date/scheduling logic.                                                                                                                                   |
| UI                   | React                                                           | Well-supported component model for forms, calendars, editable tables, and multi-step workflows.                                                                                                                    |
| Build tool           | Vite                                                            | Small static build, fast development, straightforward GitHub Pages deployment.                                                                                                                                     |
| Routing              | React Router with a GitHub Pages-compatible strategy            | Supports direct navigation between master data, plans, and reports without requiring a server. Hash routing is the simplest reliable choice; history routing is acceptable only if a Pages fallback is configured. |
| State                | A lightweight central store with explicit actions and selectors | Keeps persistence and domain state independent from React components. Zustand is a suitable default; React Context plus reducers is also sufficient if dependencies are to be minimized.                           |
| Persistent data      | Browser `localStorage`, behind a repository/storage interface   | Meets the offline, no-backend requirement and leaves room to replace storage later.                                                                                                                                |
| Dates                | `date-fns` with ISO date strings                                | Avoids mutable date handling and timezone ambiguity while keeping bundle size modest.                                                                                                                              |
| Forms and validation | React Hook Form plus Zod                                        | Shared runtime validation for forms, imports, migrations, and domain boundaries.                                                                                                                                   |
| Calendar             | A purpose-built month grid using semantic HTML and CSS          | The required calendar is constrained enough to avoid a large scheduling calendar dependency.                                                                                                                       |
| Scheduling           | A deterministic, pure TypeScript constraint solver              | Runs entirely in the browser, can be verified independently from the UI, and can explain why no valid timetable exists.                                                                                            |
| Styling              | Tailwind CSS                                                    | Provides a consistent responsive utility system for forms, tables, calendars, statuses, and accessible interaction states without maintaining a large custom stylesheet.                                           |

The first version should be a responsive desktop-first web application. Mobile should support viewing and small edits, but complex timetable construction will target laptop/desktop widths.

### 3.3 Browser support

Support the latest two stable versions of Chrome, Edge, Firefox, and Safari. The application should function without a network connection after its static assets have loaded, although full Progressive Web App installation is not required for the first release.

### 3.4 Optional Umami Cloud analytics

Analytics are opt-in and must remain disabled unless the deployment explicitly enables them. The implementation uses Umami Cloud for privacy-focused visitor and campaign analytics; it does not send timetable, master-data, instructor, or local-storage contents to Umami.

The application reads these build-time variables:

- `VITE_ENABLE_ANALYTICS`: set to `true` to load the Umami tracker; any other value disables it.
- `VITE_UMAMI_WEBSITE_ID`: the unique Umami website ID for Bootcamp Timetable Generator.

The tracker is added only by this application's build, so other applications hosted under `vraagakrishna.github.io` are not included unless they independently use the same Umami website ID. The website ID, rather than the shared GitHub Pages hostname, identifies this application in Umami.

For GitHub Pages deployment, configure both values as repository Actions variables under **Settings → Secrets and variables → Actions → Variables**. The deployment workflow passes them to the Vite build. The website ID is not a secret. If analytics are not configured, the default build contains no active tracker. To disable analytics, set `VITE_ENABLE_ANALYTICS` to `false` and redeploy.

The tracking integration is limited to `src/analytics.ts`, its initialization in `src/main.tsx`, and the build environment mapping in `.github/workflows/deploy-pages.yml`. Basic page views and SPA navigation are tracked automatically; custom events are optional and require deliberate future changes.

Verification after deployment:

1. Open the deployed Bootcamp Timetable Generator once.
2. Select the Bootcamp Timetable Generator website in Umami Cloud and confirm the visit appears.
3. In browser developer tools, confirm the tracker request contains the configured website ID.
4. Open the LinkedIn campaign URL below and verify that the visit is attributed to the LinkedIn campaign.

Use this URL in the LinkedIn post:

```text
https://vraagakrishna.github.io/bootcamp_timetable_generator/?utm_source=linkedin&utm_medium=social&utm_campaign=bootcamp_timetable
```

Analytics can be removed by deleting the Umami website, removing the repository variables, and redeploying with analytics disabled. The application code must then also remove the tracker integration if analytics will no longer be supported.

## 4. Scope boundaries

### 4.1 In scope

- Master-data management described in the README.
- Arbitrary past and future planning-period selection.
- Grouped-month support.
- Draft, generated, and published monthly plans.
- Holiday and availability flagging with manual resolution.
- Automatic timetable generation and useful failure explanations.
- Calendar, cost, workload, warning, and change-history views.
- Data persistence in the current browser profile.
- Valid-JSON download/upload for master data only.
- GitHub Actions deployment to GitHub Pages.

### 4.2 Out of scope for the first version

- A server, shared database, login, or multi-user editing.
- Synchronization between browsers or devices.
- Fine-grained authorization.
- Email, chat, or calendar integrations.
- Automatic fetching of public holidays from an external service.
- Real-time collaboration.
- Meeting links and instructor workload limits, as already excluded by the README.
- Separate cross-period instructor or group reports and JSON exports. The per-month instructor and group calendars are sufficient filtered views.

These boundaries must be visible to users: browser-local data is not a shared company database.

## 5. High-level architecture

The application will use four layers:

1. **Presentation layer:** pages, forms, calendars, tables, modals, and accessible feedback.
2. **Application layer:** use cases such as create plan, resolve flag, generate timetable, publish, replace instructor, and import/export master data.
3. **Domain layer:** entities, selected-period calculations, validation rules, session derivation, constraint solving, costing, and explanations. This layer must not depend on React or browser APIs.
4. **Infrastructure layer:** `localStorage`, schema migrations, clock abstraction, master-data file import/export, and optional browser worker integration.

The dependency direction will point inward: UI calls application services, which use domain logic and repository interfaces. Browser persistence must not be called directly from components.

### 5.1 Suggested source boundaries

When implementation starts, organize by domain capability rather than by generic file type:

- application shell and routing;
- master data;
- planning periods and monthly plans;
- calendar and holiday resolution;
- timetable generation;
- publishing and changes;
- reports;
- persistence, migrations, and master-data JSON download/upload;
- shared domain primitives and UI controls.

## 6. Domain and persistence model

All records will have stable string IDs, a schema version where appropriate, and ISO-8601 timestamps for creation and modification. Calendar-only dates will be stored as `YYYY-MM-DD`, and calendar months as `YYYY-MM`. They must not be serialized as JavaScript `Date` objects.

### 6.1 Persisted JSON documents

Do not persist one root application document. Store data as separate valid-JSON documents:

- **Master data:** local-storage key `master_data`, downloaded as `master_data.json`. It contains `schemaVersion`, main topics, subtopics, instructors and availability, groups, holidays, month-grouping rules, system settings, and master-data metadata.
- **Ordinary planning period:** local-storage key `timetable_YYYY-MM`.
- **Grouped planning period:** one local-storage key for the complete grouped period, using its canonical key; for example `timetable_2026-12_2027-01`.

Each timetable document contains the planning-period identity, monthly plan inputs, flag resolutions, generated revisions/sessions, warnings, status, cost summaries, and every audit entry belonging to that timetable. Audit records must never be stored only in a separate global key.

A normalized structure keyed by ID is preferred inside `master_data`. Timetables hold referenced master-data IDs plus deliberate snapshots where historical accuracy requires them.

### 6.2 Main topic

- ID.
- Name and normalized display name.
- Ordered list of subtopic IDs, or a reverse relationship from subtopics.

Validation: a topic cannot be created without at least one subtopic, and names must be non-empty. Before insertion, normalize the proposed name by trimming surrounding whitespace and applying case-insensitive comparison, then reject it if a main topic with that name already exists.

### 6.3 Subtopic

- ID.
- Parent main-topic ID.
- Name and normalized display name.

The presentation label is derived as `Main Topic: Sub Topic`; it is not independently stored.

Before insertion, trim and compare the proposed name case-insensitively against the other Sub Topics under the same Main Topic and reject duplicates there. Different Main Topics may contain the same Sub Topic name because selections and timetable displays use `Main Topic: Sub Topic`.

### 6.4 Instructor

- ID and name.
- Required start month stored as `YYYY-MM`; no teaching or help assignment may occur before it.
- Role flags for teaching and help sessions.
- Teaching and help-session rates as integer cents, never floating-point currency.
- Set of teachable subtopic IDs.
- Recurring unavailable weekdays.
- Specific unavailable date ranges.

Role-dependent fields must be rejected or cleared consistently when a role is removed. Before insertion, trim and compare the proposed instructor name case-insensitively and reject it if an instructor with that name already exists.

### 6.5 Group

- ID and displayed group number/label.
- Start month and year, captured with one month-picker control and stored as `YYYY-MM`.
- Preferred teaching weekdays.

Groups are not automatically removed and there is no maximum programme month. Programme-month calculation is derived for the selected period using month-grouping rules.

There is no archiving feature. Deletion is permanent and must be blocked while a master record is referenced by another master record or an active timetable plan, unless the user first removes those references. Topic and Sub Topic references found only in generated revision history do not block deletion.

### 6.6 Holiday

- ID and unique name.
- Inclusive start and end dates.
- Required category such as public holiday, festive break, or custom; all categories use identical scheduling behavior.
- Optional annual recurrence. A fixed recurring holiday stores its month/day range once and applies it to every calendar year. Movable recurring holidays may instead store an offset from Easter Sunday; ordinary holidays remain limited to their stored dates.
- Optional year/source metadata to make annual maintenance easier.

Common fixed-date South African public holidays are supplied as editable recurring seed data. Variable-date and one-off holidays are supplied as dated entries for 2026. Users maintain variable-date, observed, election and festive-break entries for other years; loading a newer application version must not overwrite user edits.

Before insertion, trim and compare the proposed holiday name case-insensitively and reject it if a holiday with that name already exists. Reject any holiday without a category.

### 6.7 Month-grouping rule

- ID and display name.
- Ordered month definitions that form one programme/planning period.
- Recurring month sequence; a grouping applies every year.

The default December/January rule must resolve December of one year and January of the next year into one stable planning-period key. Overlapping rules are invalid.

Grouping rules recur every year. December/January crosses the year boundary automatically.

### 6.8 System settings

- Required session start and end times, with the end later than the start, displayed in the Africa/Johannesburg (UTC+02:00) timezone.
- Weekend timetables enabled/disabled, defaulting to disabled. When disabled, timetable-related weekday choices and date inputs exclude Saturday and Sunday; holiday dates remain unrestricted because a holiday may validly fall on a weekend.
- Show instructor pay in generated timetables, defaulting to disabled. Disabling this is display-only: instructor rates and the maximum budget still participate in generation, while the generated timetable header and instructor summaries omit all pay amounts.
- Minimum and maximum main topics per plan.
- Required help instructors by weekday.
- Change tracking enabled/disabled.
- Currency code, defaulting to ZAR.
- Optional display preferences that do not alter domain rules.

### 6.9 Planning period

A planning period is a derived value with:

- stable key, for example `2026-11` or a canonical grouped key such as `2026-12_2027-01`;
- inclusive start and end dates;
- ordered member months;
- label for display;
- matching month-grouping rule ID, if any.

Every query and generation operation receives this value explicitly. No domain function may silently read the current month.

### 6.10 Monthly plan

- ID and planning-period key.
- Lifecycle state: draft, generated, or published.
- Group-plan records.
- Budget in integer cents.
- Holiday/availability resolutions.
- Current generated revision ID.
- Created and updated timestamps.

Only one primary plan exists for a planning-period key. Generation revisions provide iteration history within that plan; plans are not copied between periods.

### 6.11 Group-plan record

- ID.
- One or more group IDs represented as merged chips.
- Recurring teaching weekdays for this period.
- Zero or more individual teaching dates inside this period.
- Selected main-topic IDs.
- Ordered lesson-plan parts.
- Derived programme month for each included group.

Merged groups represented by one chip record share one session and one cost.

### 6.12 Lesson-plan part

- ID and sequence/order.
- Main-topic ID and subtopic ID.
- Number of lessons.
- Optional preferred/assigned instructor ID.

The total lessons across parts must equal the number of resolved teaching dates. A subtopic must belong to one of the selected main topics.

### 6.13 Flag resolution

- Stable source occurrence ID.
- Original session type and date.
- Cause, such as holiday or derived help session on a holiday.
- Decision: unresolved, moved, or skipped.
- Replacement date when moved.

Replacement dates must be inside the selected planning period and must be validated again for holidays, duplicate sessions, Friday teaching restrictions, and derived help-session effects.

### 6.14 Generated timetable revision

- ID, revision number, generation timestamp, and solver version.
- Generated teaching and help sessions.
- Total cost and per-instructor session counts.
- Fairness-eligible instructor IDs.

Keeping generated revisions makes regeneration auditable and preserves their stored session details. Group names remain live master-data labels and therefore reflect deliberate group renames.

The Planning page must also provide a confirmed **Clear Timetable** action for the active planning period. Clearing removes that period's complete stored timetable—including its budget, Group Plans, Holiday Flags, diagnostics, generated sessions, audits, and revision history—and replaces it with a new empty draft without affecting master data or any other planning period.

### 6.15 Session

Common fields:

- ID, date, start/end time, timezone, and type.
- Original occurrence/reference IDs for traceability.

Teaching-specific fields:

- group-plan ID and represented group IDs;
- main-topic and subtopic snapshots/IDs;
- assigned instructor ID and rate snapshot;
- optional one-session replacement details.

Help-specific fields:

- IDs of every group attending the shared help session;
- IDs of all assigned help instructors and their rate snapshots;
- sources that caused the help occurrence, while still representing one shared session per date.

### 6.16 Change history

- ID, plan/revision/session reference, timestamp, actor label, action, and before/after summary.

Because there is no login, `who` cannot be authenticated. The app may ask for a local display name, but it must label this as an informational audit name rather than verified identity.

When tracking is off, do not retain historical before/after records before publication. Once a timetable is published, every subsequent change must create an immutable revision and audit event regardless of this setting. The setting controls draft and generated history only.

When tracking is on, all change-history records for a timetable are embedded in that timetable's browser-local document.

## 7. Local-storage strategy

### 7.1 Storage key and versioning

Use these exact domain-data keys:

- `master_data` for all master records and settings;
- `timetable_YYYY-MM` for an ordinary month; and
- `timetable_<canonical-period-key>` for a grouped period, for example `timetable_2026-12_2027-01`.

The value at every key must be a complete, independently parseable JSON document. A separate namespaced key may be used for non-domain UI preferences, but it must never contain master records, timetable data, or audits.

Every local-storage load and uploaded master-data file will:

1. parse the stored JSON safely;
2. validate its shape;
3. migrate older schema versions sequentially;
4. validate the migrated result; and
5. leave the original recoverable if migration fails.

Master-data schema v2 adds the required instructor start month. When loading a
schema v1 document, existing instructors receive `2000-01` so migration does
not unexpectedly remove them from historical timetables; the user can then
replace that compatibility value with each instructor’s actual start month.

Writes serialize the complete affected document directly to its local-storage key. A failed write must be reported to the user and must not be presented as saved.

### 7.2 Capacity and performance

The expected structured data is small enough for `localStorage`. When change tracking is disabled, regeneration replaces draft/generated revision history, limiting normal growth. Storage-capacity dashboards, manual revision pruning, and IndexedDB migration are not included.

### 7.3 Master-data JSON download

Download `master_data` as `master_data.json`. The file must contain one valid master-data document with its document type, schema version, export timestamp, and relevant data. Clearly label it as confidential because it contains instructor information and rates.

Timetable documents are browser-local only and have no JSON download action. Users can recreate the monthly planning inputs and generate a timetable again when needed.

### 7.4 Master-data JSON upload

- Provide an upload action only for `master_data.json`.
- Parse uploaded content without executing it, enforce a file-size limit, validate the document type and schema, and show a preview before writing local storage.
- A master-data upload replaces the complete `master_data` document only after explicit confirmation. It must enforce all required fields and uniqueness rules.
- Do not provide timetable JSON upload.

### 7.5 Cross-tab behavior

Synchronize `master_data` through a same-origin `BroadcastChannel`, with browser storage events as a fallback. Deduplicate the two signals, validate the received document, and apply a valid change from another tab immediately without reloading the page or replacing the current page's local form/timetable state. Show only a brief informational confirmation. This must allow users to add a missing holiday, instructor, group, topic, or setting in another tab and continue an unfinished timetable with the new master data available. Never replace unsaved timetable inputs with another tab's timetable document.

## 8. Planning-period and date calculations

Date handling is one of the highest-risk areas and must be centralized.

### 8.1 Period selection flow

1. User opens the planning dashboard.
2. Month picker defaults to the current month only as a convenience.
3. User selects any past or future month.
4. The period resolver checks configured groupings.
5. The UI displays the resolved period and whether a plan already exists.
6. User opens the existing plan or creates a new one.

For grouped periods, selecting either member month opens the same plan. The user must not be able to create separate December and January plans when they are configured as one period.

### 8.2 Programme-month calculation

Convert the group start month and selected planning period into an ordered sequence of programme periods, applying all effective month groupings. The group start month is programme Month 1, and ordinary months then advance by one with no maximum. A grouped period advances the whole-number count once, not once per member month. Display each grouped member with a positional suffix: the first member is `.1`, the second is `.2`, and so on. For example, a group starting in May 2026 has May as Month 1, June as Month 2, July as Month 3, and a December 2026/January 2027 combined period as Month 8.1 and Month 8.2.

The Group Plan selector must exclude groups whose start month is after the planning period's start month. Preferred-instructor selectors must apply the same rule to instructors. Generation must also reject stale or imported group references that precede the group's start month. Groups remain eligible beyond any particular programme-month number.

### 8.3 Timezone rules

Business dates are South African calendar dates. Use date-only values for scheduling and explicitly treat session times as Africa/Johannesburg local time for display/export. Avoid parsing `YYYY-MM-DD` through UTC conversions that can shift the visible day.

## 9. Timetable construction pipeline

Generation should be split into visible, repeatable stages rather than one opaque action.

### 9.1 Stage 1: validate master data and plan inputs

Check required topics, roles, rates, teachable subtopics, group relationships, recurring or individual teaching dates, main-topic limits, budget, and lesson-part totals. Keep the consolidated “Issues to Fix” summary, show every field-linked message directly beneath its relevant Planning control, expand a collapsed Group Plan when it contains an error, and scroll to and focus the first invalid control after a failed generation attempt.

### 9.2 Stage 2: derive candidate teaching occurrences

For each independent group-plan record:

- enumerate selected recurring teaching weekdays inside the resolved planning period;
- add individually selected teaching dates from that period;
- reject Fridays as teaching dates;
- deduplicate dates;
- apply merged-group behavior once;
- identify holidays and other hard conflicts; and
- create stable occurrence IDs.

### 9.3 Stage 3: derive shared help occurrences

For every group included in a Group Plan, use its master-data preferred teaching weekdays to derive its baseline Monday-to-Friday help dates across the complete planning period. A weekday that is not a preferred teaching weekday is a baseline help date, including dates at the start of the period whose preceding day falls outside the period. A teaching date selected in the Group Plan suppresses the baseline help requirement for that same group on that date without changing its master-data preferences.

Also create a help requirement one day after each resolved Group Plan teaching date unless the following date is another teaching date for that Group Plan. Add every Friday in the planning period. Collapse all group requirements on the same date into one shared help session. A teaching override for one group must not remove a help session still required by another group. Store the deduplicated group IDs on the shared occurrence and generated session so the same timetable can be filtered into a student-facing timetable for one group. Keep source references for explanation, but schedule and pay for only one help session on that date.

Dates outside the selected period are not accepted. When a teaching date at the end of the period would imply a help occurrence outside that period, omit the outside-period occurrence.

### 9.4 Stage 4: flag and resolve holidays

Compare teaching and help occurrences with inclusive holiday ranges. Generation remains blocked while any required resolution is unresolved.

When teaching is moved, recompute its help date, merge it with an existing help occurrence if necessary, and flag it again if it conflicts. When an occurrence is skipped, recalculate the available lesson count and require the lesson-plan allocation to match before generation.

The user should be able to see the cause-and-effect chain before accepting a move.

### 9.5 Stage 5: map teaching dates to lesson-plan parts

Sort resolved teaching dates within each group plan. Walk the ordered lesson parts and assign the specified number of consecutive dates to each part. The result preserves one instructor for a whole subtopic part unless a later one-session replacement is recorded.

### 9.6 Stage 6: build assignment candidates

For each lesson part, candidate instructors must:

- have the teaching role;
- list the required subtopic;
- satisfy any explicit instructor selection.

The selected instructor remains in charge of the whole lesson part. If they have not started, are unavailable, or have a simultaneous assignment on an individual session date, retain them as the primary instructor and create an unresolved replacement flag for only that session. Generation remains blocked until every such flag has a valid replacement instructor who has started, can teach the Sub Topic, is available, and is not double-booked on that date. Do not replace the primary instructor for the whole part merely because one or more sessions require replacements.

When no instructor's master-data capabilities include a lesson part's Sub Topic, show a separate timetable-only instructor selector. This is distinct from Preferred Instructor and stores the selection only in the planning period's lesson part. It must not update the instructor's master-data capabilities. The selected instructor may bypass the Sub Topic capability check for this timetable only, but must still have the Teaching role and rate, have started, be available for the assigned dates, avoid clashes, and remain within budget.

For each help date, candidates must:

- have started by the help-session date;
- have the help-session role;
- be available on that date; and
- not teach or help elsewhere at that time.

### 9.7 Stage 7: solve hard constraints and balance allocation

Use deterministic backtracking with constraint propagation and branch-and-bound:

- assign the most constrained lesson part/session first;
- eliminate candidates as clashes are introduced;
- calculate a lower-bound cost for remaining assignments;
- prune branches that cannot remain inside the budget;
- use stable ID/name ordering to make repeated runs reproducible; and
- balance each eligible instructor's total pay and session count after all hard constraints are satisfied.

Help sessions require combinations of two or three instructors depending on weekday settings. Generate valid combinations lazily and rotate them across available instructors. Compare projected total monthly workload first, including teaching sessions already assigned, then earnings and help-session counts before cost. This prevents an instructor with a heavy teaching load from also receiving an unnecessary share of help sessions. The budget remains a hard ceiling, and cost breaks ties only between equally fair allocations.

The expected first-release dataset is small, but run the solver in a Web Worker if benchmarks show noticeable UI blocking. Define a time/operation limit and return the best valid solution found only if optimality status is clearly reported. Preferably, for the initial target size, complete the search and return the best balanced valid timetable within budget.

### 9.8 Stage 8: explain success or failure

On success, return sessions, costs, instructor counts, warnings, and input snapshot metadata.

On failure, do not return a broken partial timetable as if it were valid. Produce actionable diagnostics such as:

- no eligible primary instructor can teach a Sub Topic;
- an individual session needs a replacement but no eligible replacement instructor is available;
- a help session has fewer available instructors than required;
- the lowest possible cost exceeds the budget by a calculated amount;
- a lesson split no longer matches the resolved date count; or
- unresolved holiday decisions remain.

Diagnostics should identify dates, groups, subtopics, and relevant instructors without exposing internal solver terminology.

For simultaneous-assignment failures, run a date-level instructor-capacity diagnostic across teaching and help-session slots. Store structured clash metadata containing the date and the affected Group Plan number plus `Main Topic: Sub Topic`, ordered from lowest to highest. Beside every affected instructor input, render a collapsed `Clash · N dates · View details` control; expanded details show each date and separate visual blocks for the two sides of the clash. Use the same structured blocks in the deduplicated Issues to Fix summary, expand all affected Group Plans, and focus the first affected selector. Include the Help Session as a side only when it conflicts with one teaching session.

For accurate budget-shortfall messages, calculate a relaxed minimum-cost estimate where possible. Label it as an estimate if other constraints prevent proving an exact shortfall.

## 10. Timetable lifecycle and edits

### 10.1 States

- **Draft:** inputs are editable; no current valid generated result is required.
- **Generated:** a valid revision exists for the exact current input snapshot.
- **Published:** designated as the operational timetable and available in final views.

Any change to generation-relevant inputs invalidates the current generated result and returns the plan to draft. Published revisions are not silently mutated. There is no separate approval state: the user is responsible for reviewing the generated timetable before selecting Publish.

Publishing stores the published state in the timetable's browser-local document. It also locks the budget, Group Plans, and Holiday Flags and removes the Clear Timetable, Save Draft, and Generate Timetable actions. Collapse/Expand actions remain available.

### 10.2 Regeneration

Regeneration creates a new immutable revision. The UI compares total cost and warnings with the prior revision. Old revisions may be retained according to the change-tracking setting and storage policy.

### 10.3 One-session substitutions

A published teaching session may receive a replacement instructor only if the replacement:

- can teach the subtopic;
- has the teaching role;
- is available and has no clash on that date.

The replacement's rate snapshot recalculates the session and monthly total. If the new total exceeds budget, the system must treat that as a hard rule and block or require a defined exception; the README currently does not define an override, so the first version should block it.

The original part owner remains unchanged for all other sessions.

A published Help Session may also replace one assigned help instructor at a time. The replacement must have the help role, must have started, must be available, and must not be assigned elsewhere on that date or already assigned to the same Help Session. The remaining help instructors are unchanged.

A substitution may be recorded for a past or future published session. Each substitution creates a new current revision and an audit event, even when Track timetable changes is off, while preserving the previously published revision. It never changes instructor master data.

The published timetable UI must show its publication and substitution audit events in a clearly labelled change-history panel, including the timestamp and concise change summary.

### 10.4 Master-data changes after publication

Generated sessions retain their stored topic, instructor, rate, time, and timezone values. Later master-data edits affect future generation. Group IDs are resolved against current master data for display, so renaming a group intentionally updates its name in existing timetable views without changing its sessions.

## 11. User experience and navigation

### 11.1 Primary navigation

- Overview.
- Planning.
- Master Data: Topics, Instructors, Groups, Holidays, Month Groupings, and System Settings.
- Data Files for `master_data.json` download/upload.

### 11.2 Dashboard

The Overview page summarizes the current master-data counts and setup readiness, links to each master-data page, links to Data Files, and provides an Open Planning action. Planning-period selection, status, and timetable review live on the Planning page. There is no recent-period list or copy-plan action.

### 11.3 Monthly planning workspace

Use a guided sequence with persistent status:

1. Select groups and establish merged chip records.
2. Confirm teaching days and inspect the calendar.
3. Resolve holiday flags.
4. Choose topics and allocate lesson parts.
5. Assign optional preferred instructors.
6. Enter budget and generate.
7. Review diagnostics, cost, and workload.
8. Review and publish. Review is the user's responsibility; publishing is the explicit confirmation that the timetable is ready for operational use.

After successful generation, collapse every Group Plan by default so its summary remains visible without pushing the generated result further down the page.

Users may move backward, but the application must clearly invalidate dependent steps when an earlier choice changes.

While allocating lesson parts, every Sub Topic selector must provide an inline **Add Sub Topic** action for its selected Main Topic. The new name is required and must be unique among the Sub Topics of that selected Main Topic using the same normalized comparison as the Topics master page. A successful addition writes the Sub Topic to `master_data`, immediately selects it in that lesson part, and marks the timetable draft as changed. An unfinished inline addition participates in the page's unsaved-change protection.

Do not repeat a Main Topic selector inside each ordered lesson part. Populate one Sub Topic selector from all Main Topics selected for the Group Plan, label every option as `Main Topic: Sub Topic`, and derive both stored IDs from the selected Sub Topic.

Within one Group Plan, a Sub Topic can be selected for only one ordered lesson part. Keep already-selected options visible but disabled in the other selectors, initialize new parts with a blank Sub Topic selector, prevent adding another part while a blank part exists or when no unused option remains, and validate persisted data so blanks or duplicates cannot reach generation.

Each lesson part must have a drag handle for reordering it before or after another part. Persist the resulting array order immediately because the generator allocates teaching dates in that order. Provide Move Up and Move Down buttons as an accessible keyboard alternative.

### 11.4 Calendar behavior

Show whole-period, per-group, and per-instructor views. For grouped periods, render member months side by side on wide screens and stacked on narrow screens.

Colors alone are insufficient. Every session card in the main, instructor, and group timetables must use the same Teaching Session or Help Session chip. The teaching/help legend must be accessible; do not add a generic Holiday key because every holiday date already displays its specific category. A day can contain both teaching and shared help sessions.

### 11.5 Group timetable summary

- Place group timetable summaries directly below the instructor timetable summaries in the generated result.
- Divide both instructor and group timetable summaries into the same numbered weekly blocks used by the main timetable.
- Provide a Collapse/Expand control on every instructor and Group summary in addition to each section's Collapse All/Expand All control.
- Start both summary sections collapsed after generation or publication. Expand All reveals every summary card while leaving each individual card collapsed; Collapse All hides the section again. This lets users scan all names and open only the instructor or Group they need.
- Sort groups by start month and then group number.
- Show each group's teaching and help session counts and its chronological session list.
- Teaching entries show the topic, subtopic, and instructor. Help entries show the assigned help instructors.
- Include only sessions whose stored group IDs contain that group, providing a student-facing view without creating duplicate session or cost records.
- Provide one Collapse All / Expand All control for the group summaries.

### 11.6 Validation and feedback

- Validate close to the field and summarize blockers at the step/page level.
- Distinguish hard-rule errors, unresolved flags, and informational warnings.
- Preserve entered data after validation failure.
- Confirm destructive actions such as deleting an unreferenced record, replacing all imported data, or discarding a draft.
- Do not offer archiving. Block deletion of referenced master records and explain which records or timetables must be changed first.
- Validate main-topic, subtopic, instructor, and holiday names for trimmed, case-insensitive uniqueness before insertion. Require every holiday category.

### 11.7 Accessibility

Meet WCAG 2.1 AA as a release target: keyboard-accessible workflows, visible focus, form labels, semantic tables, screen-reader announcements for generation progress/results, sufficient contrast, and non-color status indicators.

## 12. Display formatting and currency

Implement the README's topic capitalization as a pure display function and manually verify its exact behavior. Preserve already-uppercase first letters and identifiers such as SQL. Store the user's original text so formatting rules can evolve without data loss.

Store all money in integer cents and format with `Intl.NumberFormat` using ZAR. Never use binary floating-point values for cost arithmetic.

## 13. Security and privacy

There is no server, so there are no application credentials or API secrets in the frontend or GitHub Actions workflow.

Important limitations:

- `localStorage` is not encrypted and is readable by scripts running on the same origin.
- Anyone with access to the browser profile/device may see instructor details and pay rates.
- Downloaded `master_data.json` files contain confidential or personal data and must be handled accordingly.
- GitHub Pages assets and repository content are public if the repository/site is public; real business data must never be committed as fixtures.

Mitigations:

- Use invented sample data only in the repository and manual verification datasets.
- Avoid third-party analytics and unnecessary remote scripts.
- Apply a restrictive Content Security Policy where GitHub Pages delivery permits it, plus standard security headers that can be represented in HTML.
- Sanitize/escape all displayed user text through normal React rendering; do not render arbitrary HTML.
- Validate imported master-data files before use and cap their accepted size.
- Display privacy and data-download reminders in the application.

If authenticated, shared, or encrypted storage becomes a requirement, a static local-storage architecture will no longer be sufficient and a backend must be planned.

## 14. Error handling and recovery

- If `master_data` cannot be loaded, show the recovery screen, preserve the raw value for download, and accept a valid replacement `master_data.json`.
- If a saved timetable cannot be opened, show an error without silently replacing its local-storage value.
- Master-data forms save valid submitted changes immediately. Timetable planning inputs are persisted by Save Draft, generation, or publication.
- Report storage failures and do not claim a change is saved until serialization succeeds.
- Keep solver errors separate from application crashes.
- Log diagnostic details to the browser console only when they contain no confidential imported content; show user-safe messages in the UI.

## 15. Verification ownership

There will be no Playwright, unit, component, or other automated application testing in the first version. Automated pull-request validation, lint-check workflows, a documented manual acceptance checklist, and prescribed cross-browser execution are also out of scope. The developer making or pushing a change is responsible for deciding and performing the checks appropriate to that change. Runtime schema validation remains part of the application because it protects user data; the production build remains necessary to create the deployable website.

## 16. GitHub Actions and GitHub Pages delivery

### 16.1 Repository configuration

- Enable GitHub Pages with GitHub Actions as the source.
- Configure Vite's base path for the repository-name subpath, unless a custom domain is used.
- Keep the production build deterministic with a committed dependency lockfile.
- Grant the deployment workflow only the Pages and identity permissions it needs.
- Use GitHub's deployment environment for Pages and allow one active production deployment at a time.

### 16.2 Validation ownership

Automated pull-request validation, lint checks, and additional CI quality gates are out of scope. The person pushing the code is responsible for checking it before triggering the deployment pipeline.

### 16.3 Deployment workflow

On a push to the deployment branch or a manual workflow trigger:

1. Build with the production Pages base path.
2. Upload only the static build directory as the Pages artifact.
3. Deploy that artifact with the official GitHub Pages actions.
4. Report the deployment URL and environment status.

Pin actions to trusted major versions or commit SHAs according to the repository's maintenance policy. Keep build and deploy jobs separate so the deploy job receives the minimal permissions.

### 16.4 Post-deployment verification ownership

Post-deployment verification on GitHub Pages is outside the application implementation and release acceptance scope. The person who pushes the code and triggers the deployment pipeline is responsible for manually checking the deployed site, including its repository-subpath behavior.

## 17. Implementation phases

### Phase 0: establish the confirmed rules

- Use the confirmed product decisions in Section 19 as the implementation baseline.
- Use the documented 2026 holiday seed and user-maintained holidays for other years.
- Confirm grouped-month, skip, and audit semantics.
- Record architecture and domain decisions briefly so later changes are deliberate.

Exit criterion: the core schema and solver interpretation reflect the confirmed product decisions.

### Phase 1: foundation and persistence

- Scaffold TypeScript, React, Vite, and routing.
- Define domain types, runtime schemas, repository interfaces, migrations, and local storage.
- Implement `master_data` JSON download/upload, per-period browser storage, and invented seed data.
- Configure the GitHub Pages workflow and production base path.

Exit criterion: a static shell deploys, versioned sample data persists under the required keys, and the master-data download/upload round-trip works.

### Phase 2: master data

- Implement topics/subtopics, instructors, groups, holidays, month groupings, and settings.
- Add uniqueness/required-category validation, permanent-deletion safeguards, display formatting, and privacy guidance. Do not implement archiving.

Exit criterion: all generator prerequisites can be created and safely persisted through the UI.

### Phase 3: planning periods and monthly plan workflow

- Implement arbitrary month selection and grouped-period resolution.
- Implement programme-month calculation.
- Add group records, merge chips, teaching days, budgets, and lifecycle state.

Exit criterion: users can create, reopen, and edit past and future draft plans with correct period identities.

### Phase 4: calendar, lesson plan, and flag resolution

- Derive teaching/help dates.
- Render calendars.
- Detect holidays and support manual move/skip decisions.
- Implement ordered subtopic parts and lesson-count validation.

Exit criterion: every required date is resolved and lesson allocations exactly match before generation.

### Phase 5: constraint solver and diagnostics

- Implement candidate filtering, deterministic fair assignment, workload/pay balancing, budget constraints, and explanations.
- Benchmark the reference dataset and add a Web Worker if needed.

Exit criterion: the reference cases produce valid, deterministic, fairly distributed results within budget; invalid cases fail with actionable diagnostics.

### Phase 6: review, publish, reports, and changes

- Add generated revision review, publication, calendars, cost/workload reports, substitutions, and tracking behavior.
- Store generated session topic, instructor, rate, time, and timezone values. Resolve group names from current master data so renames remain visible.

Exit criterion: stored generated session details remain stable, group renames remain visible, and valid substitutions recalculate cost correctly.

### Phase 7: hardening and launch

- Add user-facing master-data download reminders and operating guidance.

Exit criterion: master-data JSON download/upload is demonstrated and the reference month is accepted by stakeholders. Code checks and verification of the deployed GitHub Pages site remain the deployment operator's responsibility.

## 18. Definition of done for the first release

The release is complete when:

- A user can select any configured past or future month and reliably reopen its plan.
- Selecting either month in a grouped period resolves to one plan and one budget.
- Master and monthly data survive reload under the required separate local-storage keys.
- `master_data.json` can be downloaded, validated, and uploaded.
- Timetables persist in their separate browser-local keys and can be generated again; no timetable JSON download or upload is provided.
- All README hard rules are enforced or a documented product decision explicitly revises them.
- A valid timetable is deterministic, within budget, and balances eligible instructors' workload and total pay as closely as practical.
- An invalid timetable is not published and has useful diagnostics.
- Calendars, cost, workload, warnings, and optional change history are available.
- Stored generated session details are protected from later master-data changes, while group renames intentionally update existing views.
- GitHub Actions is configured to build and deploy the static site to GitHub Pages. Pre-deployment code checks and checking the resulting deployment are external manual responsibilities.
- No real confidential data exists in source control, fixtures, artifacts, or the public site.

## 19. Confirmed product decisions

- Keep the lesson-part instructor as the primary instructor and create unresolved replacement flags only for individual sessions they cannot cover.
- Default Main Topic limits are a configurable minimum of 1 and maximum of 2.
- Use one budget for an entire grouped planning period.
- Calculate programme months from the Group Start Month and recurring month groupings; do not provide a manual override.
- When two Main Topics are selected, their Sub Topics share one ordered lesson sequence.
- Omit a derived help occurrence when its date falls outside the selected planning period.
- Skipping a holiday teaching occurrence reduces the available lesson count, so the ordered lesson allocation must be adjusted.
- Block a published-session instructor replacement when it would exceed the budget.
- When change tracking is disabled, regeneration removes prior draft/generated revisions and audit entries. Publication and every post-publication substitution are always retained and audited.
- Month-grouping rules recur every year; December/January automatically crosses the year boundary.
- Prefill common fixed-date South African public holidays as recurring entries. Users maintain variable-date, observed, election and festive-break holidays for each relevant year as editable master data.
- A Friday Help Session on a holiday requires a holiday decision even when it was created by the standard Friday rule rather than a teaching occurrence.
- Printable/PDF output and timetable JSON download/upload are not included.
- Renaming a group is allowed and existing timetable views display the current group name.

## 20. Principal risks and mitigations

| Risk                                        | Impact                                   | Mitigation                                                                                                                      |
| ------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Browser data is cleared or device is lost   | Loss of browser-local timetables         | Master-data download/upload, clear browser-local limitations, and the ability to recreate and regenerate timetables.            |
| Local-only data is mistaken for shared data | Conflicting schedules across staff       | Prominent single-browser warning and one designated operational browser/process until a backend exists.                         |
| Date/grouping edge cases                    | Wrong programme month or sessions        | Centralized date-only domain functions and developer-selected checks appropriate to each change.                                |
| Solver search becomes slow                  | Frozen or delayed UI                     | Constraint ordering, pruning, benchmarks, operation limits, and Web Worker isolation if needed.                                 |
| Failure messages are too generic            | Users cannot repair inputs               | Preserve causal metadata and build explicit diagnostic passes around the solver.                                                |
| Master edits change generated history       | Incorrect historical costs/timetables    | Store generated topic, instructor, rate, time, and timezone values; intentionally resolve group names from current master data. |
| GitHub Pages subpath/routing errors         | Site works locally but not in production | Configure the base path and compatible routing; the person triggering deployment manually checks the deployed site.             |
| Confidential data leaks into the repository | Privacy breach                           | Invented fixtures, review gates, no production exports in source control, and privacy guidance.                                 |
