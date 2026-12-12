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
- reopen, copy, amend, regenerate, or view an existing plan.

If the selected month belongs to a configured grouped period, such as December 2026 and January 2027, the application will resolve it to the single grouped planning period and clearly display the complete date range. Only one plan, lesson allocation, and budget will exist for that grouped period.

All date calculations must use the selected planning period, not the current date. The current date may be used only for display conveniences such as initially suggesting the current month and recording audit timestamps.

This requirement is also specified in the Month row of section 4.1 in `README.md`.

## 3. Delivery constraints and guiding decisions

### 3.1 Hosting interpretation

GitHub Actions is the build and deployment mechanism; GitHub Pages is the static website host. A workflow will build the application and publish the generated static artifact to GitHub Pages.

### 3.2 Selected technology

| Area                 | Decision                                                        | Reason                                                                                                                                                                                                                                   |
| -------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language             | TypeScript                                                      | Strong typing is valuable for a rule-heavy data model and date/scheduling logic.                                                                                                                                                         |
| UI                   | React                                                           | Well-supported component model for forms, calendars, editable tables, and multi-step workflows.                                                                                                                                          |
| Build tool           | Vite                                                            | Small static build, fast development, straightforward GitHub Pages deployment.                                                                                                                                                           |
| Routing              | React Router with a GitHub Pages-compatible strategy            | Supports direct navigation between master data, plans, and reports without requiring a server. Hash routing is the simplest reliable choice; history routing is acceptable only if a Pages fallback is configured and manually verified. |
| State                | A lightweight central store with explicit actions and selectors | Keeps persistence and domain state independent from React components. Zustand is a suitable default; React Context plus reducers is also sufficient if dependencies are to be minimized.                                                 |
| Persistent data      | Browser `localStorage`, behind a repository/storage interface   | Meets the offline, no-backend requirement and leaves room to replace storage later.                                                                                                                                                      |
| Dates                | `date-fns` with ISO date strings                                | Avoids mutable date handling and timezone ambiguity while keeping bundle size modest.                                                                                                                                                    |
| Forms and validation | React Hook Form plus Zod                                        | Shared runtime validation for forms, imports, migrations, and domain boundaries.                                                                                                                                                         |
| Calendar             | A purpose-built month grid using semantic HTML and CSS          | The required calendar is constrained enough to avoid a large scheduling calendar dependency.                                                                                                                                             |
| Scheduling           | A deterministic, pure TypeScript constraint solver              | Runs entirely in the browser, can be verified independently from the UI, and can explain why no valid timetable exists.                                                                                                                  |
| Styling              | Tailwind CSS                                                    | Provides a consistent responsive utility system for forms, tables, calendars, statuses, and accessible interaction states without maintaining a large custom stylesheet.                                                                 |

The first version should be a responsive desktop-first web application. Mobile should support viewing and small edits, but complex timetable construction will target laptop/desktop widths.

### 3.3 Browser support

Support the latest two stable versions of Chrome, Edge, Firefox, and Safari. The application should function without a network connection after its static assets have loaded, although full Progressive Web App installation is not required for the first release.

## 4. Scope boundaries

### 4.1 In scope

- Master-data management described in the README.
- Arbitrary past and future planning-period selection.
- Grouped-month support.
- Draft, generated, approved, and published monthly plans.
- Holiday and availability flagging with manual resolution.
- Automatic timetable generation and useful failure explanations.
- Calendar, cost, workload, warning, and change-history views.
- Data persistence in the current browser profile.
- Separate valid-JSON download/upload for master data and each planning period's timetable.
- On-demand valid-JSON export of one instructor's sessions across all saved planning periods.
- GitHub Actions validation and deployment to GitHub Pages.

### 4.2 Out of scope for the first version

- A server, shared database, login, or multi-user editing.
- Synchronization between browsers or devices.
- Fine-grained authorization.
- Email, chat, or calendar integrations.
- Automatic fetching of public holidays from an external service.
- Real-time collaboration.
- Meeting links and instructor workload limits, as already excluded by the README.

These boundaries must be visible to users: browser-local data is not a shared company database.

## 5. High-level architecture

The application will use four layers:

1. **Presentation layer:** pages, forms, calendars, tables, modals, and accessible feedback.
2. **Application layer:** use cases such as create plan, resolve flag, generate timetable, publish, replace instructor, import, and export.
3. **Domain layer:** entities, selected-period calculations, validation rules, session derivation, constraint solving, costing, and explanations. This layer must not depend on React or browser APIs.
4. **Infrastructure layer:** `localStorage`, schema migrations, clock abstraction, file import/export, and optional browser worker integration.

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
- persistence, migrations, and JSON download/upload;
- shared domain primitives and UI controls.

## 6. Domain and persistence model

All records will have stable string IDs, a schema version where appropriate, and ISO-8601 timestamps for creation and modification. Calendar-only dates will be stored as `YYYY-MM-DD`, and calendar months as `YYYY-MM`. They must not be serialized as JavaScript `Date` objects.

### 6.1 Persisted JSON documents

Do not persist one root application document. Store data as separate valid-JSON documents:

- **Master data:** local-storage key `master_data`, downloaded as `master_data.json`. It contains `schemaVersion`, main topics, subtopics, instructors and availability, groups, holidays, month-grouping rules, system settings, and master-data metadata.
- **Ordinary planning period:** local-storage key `timetable_YYYY-MM`, downloaded as `timetable_YYYY-MM.json`.
- **Grouped planning period:** one key and file for the complete grouped period, using its canonical key; for example `timetable_2026-12_2027-01` and `timetable_2026-12_2027-01.json`.

Each timetable document contains the planning-period identity, monthly plan inputs, flag resolutions, generated revisions/sessions, warnings, status, cost summaries, and every audit entry belonging to that timetable. Audit records must never be stored only in a separate global key.

A normalized structure keyed by ID is preferred inside `master_data`. Timetables hold referenced master-data IDs plus deliberate snapshots where historical accuracy requires them.

An instructor timetable export is a derived report rather than another persisted document. It is assembled on demand by reading `master_data` and every `timetable_` key and must not create an additional local-storage key.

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

Before insertion, trim and compare the proposed name case-insensitively against all existing subtopics and reject duplicates. Subtopic names are globally unique, not merely unique inside one main topic.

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

Groups are not automatically removed after seven programme months. Programme-month calculation is derived for the selected period using month-grouping rules.

There is no archiving feature. Deletion is permanent and must be blocked while a master record is referenced by another master record or an active timetable plan, unless the user first removes those references. Topic and Sub Topic references found only in generated revision history do not block deletion.

### 6.6 Holiday

- ID and unique name.
- Inclusive start and end dates.
- Required category such as public holiday, festive break, or custom; all categories use identical scheduling behavior.
- Optional year/source metadata to make annual maintenance easier.

South African holidays will be supplied as explicit seed data for a documented range of years. They remain editable. The seed process must not overwrite user edits during upgrades.

Before insertion, trim and compare the proposed holiday name case-insensitively and reject it if a holiday with that name already exists. Reject any holiday without a category.

### 6.7 Month-grouping rule

- ID and display name.
- Ordered month definitions that form one programme/planning period.
- Effective range or year-specific occurrences where the grouping crosses a year boundary.

The default December/January rule must resolve December of one year and January of the next year into one stable planning-period key. Overlapping rules are invalid.

The implementation must define whether groupings are recurring every year or configured as dated occurrences. Recommended first-version interpretation: rules describe recurring month sequences, with December/January crossing the year boundary automatically. This is easier to administer and matches the default requirement.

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
- Lifecycle state: draft, generated, approved, or published.
- Group-plan records.
- Budget in integer cents.
- Holiday/availability resolutions.
- Current generated revision ID.
- Created and updated timestamps.

Only one primary plan should exist for a planning-period key in the first version. A user may copy it to another period, while generation revisions provide iteration history within the same plan.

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
- Actor label and timestamp when tracking is enabled.

Replacement dates must be inside the selected planning period and must be validated again for holidays, duplicate sessions, Friday teaching restrictions, and derived help-session effects.

### 6.14 Generated timetable revision

- ID, plan ID, revision number, generation timestamp, and solver version.
- Snapshot/hash of all inputs relevant to generation.
- Generated teaching and help sessions.
- Total cost and per-instructor summary.
- Warnings and diagnostics.
- Approval/publication status and timestamps.

Keeping immutable generated revisions makes regeneration auditable and prevents a change in master data from silently rewriting a published historical timetable.

The Planning page must also provide a confirmed **Clear Timetable** action for the active planning period. Clearing removes that period's complete stored timetable—including its budget, Group Plans, Holiday Flags, diagnostics, generated sessions, audits, and revision history—and replaces it with a new empty draft without affecting master data or any other planning period.

### 6.15 Session

Common fields:

- ID, date, start/end time, type, status, and revision ID.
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

When tracking is on, all change-history records for a timetable are embedded in that timetable's JSON document and therefore travel with its download/upload file.

## 7. Local-storage strategy

### 7.1 Storage key and versioning

Use these exact domain-data keys:

- `master_data` for all master records and settings;
- `timetable_YYYY-MM` for an ordinary month; and
- `timetable_<canonical-period-key>` for a grouped period, for example `timetable_2026-12_2027-01`.

The value at every key must be a complete, independently parseable JSON document. A separate namespaced key may be used for non-domain UI preferences, but it must never contain master records, timetable data, or audits.

Every local-storage load and uploaded file will:

1. parse the stored JSON safely;
2. validate its shape;
3. migrate older schema versions sequentially;
4. validate the migrated result; and
5. leave the original recoverable if migration fails.

Master-data schema v2 adds the required instructor start month. When loading a
schema v1 document, existing instructors receive `2000-01` so migration does
not unexpectedly remove them from historical timetables; the user can then
replace that compatibility value with each instructor’s actual start month.

Writes should serialize a complete validated snapshot of only the affected document. Use a temporary/previous snapshot key during writes so an interrupted or corrupt write can be recovered, then remove temporary recovery data after a confirmed successful write.

### 7.2 Capacity and performance

The expected structured data is small enough for `localStorage`, but generated revisions and audit events can grow. Track approximate serialized size across `master_data` and all `timetable_` keys, warn before browser limits are approached, and allow old draft revisions to be pruned without deleting the current published plan or its required audits.

If real usage approaches local-storage limits or synchronous writes affect responsiveness, the storage interface can move to IndexedDB without changing domain logic. This is a contingency, not a first-release requirement.

### 7.3 JSON download

Download is required because clearing site data, using another browser, or changing devices loses local storage.

- Download `master_data` as `master_data.json`.
- Download an ordinary period as `timetable_YYYY-MM.json`.
- Download a grouped period using all canonical member months, for example `timetable_2026-12_2027-01.json`.
- Each file must contain one valid JSON document with its document type, schema version, export timestamp, application version, and relevant data.
- A timetable file must include all its planning inputs, flags, warnings, revisions, sessions, state, summaries, and audits.
- Allow timetable download in every lifecycle and validation state. A draft, impossible, incomplete, or flagged timetable remains downloadable; its status and current validation diagnostics must be preserved rather than misrepresented as valid.
- A timetable download action must show a reminder that the timetable depends on master data and that the user should also download `master_data.json` to restore or use it elsewhere.
- Clearly label `master_data.json` as confidential because it contains instructor information and rates.

#### Instructor timetable download

- Let the user select one instructor and create a valid JSON report on demand from all saved `timetable_` documents.
- Include document type, schema/application version, export timestamp, instructor ID and name, and the matching sessions grouped by planning period in chronological order.
- Include teaching sessions, help sessions, and one-session replacements where the selected instructor is the person actually assigned. Each entry should include period status, date, time, session type, groups where applicable, topic/subtopic where applicable, and source timetable key.
- Use the current saved revision/state for each planning period and retain enough status information to distinguish published sessions from draft or generated data. Do not present unresolved flags as confirmed instructor sessions; include related warnings separately where they affect the instructor.
- Build the file name by trimming the instructor name, replacing each run of whitespace with `_`, replacing file-system-unsafe characters with `_`, and appending `_timetable.json`. For example, `Jane Doe` becomes `Jane_Doe_timetable.json`.
- The export covers all saved months, including member months represented by grouped planning periods. It is read-only and is not accepted by the master-data or timetable upload flows.
- Do not store the generated report in local storage after download.

### 7.4 JSON upload

- Provide separate upload actions for `master_data.json` and timetable JSON files.
- Parse uploaded content without executing it, enforce a file-size limit, validate document type and schema, and show a preview before writing local storage.
- A master-data upload replaces the complete `master_data` document only after explicit confirmation. It must enforce all required fields and uniqueness rules.
- A timetable upload writes to the key derived from the planning-period identity inside the file, not blindly from the uploaded file name.
- A timetable that is structurally valid JSON and matches the timetable schema may be uploaded even when it contains unresolved flags or is operationally invalid. Preserve its status and diagnostics.
- Validate timetable references against the currently loaded `master_data`. If master data is missing or required IDs cannot be resolved, preserve the uploaded timetable but mark it unavailable for generation/editing, list the missing dependencies, and prompt the user to upload the matching `master_data.json`.
- Whenever a timetable is uploaded, remind the user that its matching master-data file is also needed for the timetable to work.
- Replacing an existing document requires confirmation. Do not merge files in the first version.
- Before replacement, retain a recoverable copy of the affected current document where browser capacity permits.

### 7.5 Cross-tab behavior

Listen for browser storage events. If another tab changes the data, warn the user and offer to reload; do not silently overwrite newer state from a stale tab.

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

Convert the group start month and selected planning period into an ordered sequence of programme periods, applying all effective month groupings. The start period is programme Month 1. A grouped period advances the count once, not once per calendar month.

The Group Plan selector must exclude groups whose start month is after the planning period's start month. Preferred-instructor selectors must apply the same rule to instructors. Generation must also reject stale or imported group references that precede the group's start month. The UI should still display when a group is beyond Month 7 but must not delete it automatically; that separate case remains a validation warning until the product team confirms the rule.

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

Dates outside the selected period are not accepted. A teaching date at the period end that would imply help outside the period needs a defined policy. Recommended interpretation from the README: the outside-period help occurrence is omitted, because nothing may be scheduled outside the period; this should be confirmed as an open product question.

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
- **Approved:** the user has reviewed the generated revision.
- **Published:** designated as the operational timetable and available in final views.

Any change to generation-relevant inputs invalidates the current generated/approved result and returns the plan to draft. Published revisions are not silently mutated.

Publishing immediately downloads the timetable JSON as evidence of the published state. It also locks the budget, Group Plans, and Holiday Flags and removes the Clear Timetable, Save Draft, and Generate Timetable actions. Collapse/Expand and download actions remain available.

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

Published revisions display snapshotted names, rates, topics, settings, and times relevant to that timetable. Later master-data edits affect future generation, not historical output.

## 11. User experience and navigation

### 11.1 Primary navigation

- Dashboard / Planning periods.
- Master data: topics, instructors, groups, holidays, month groupings, settings.
- Reports / published timetables, including the all-month instructor timetable download.
- Master-data and timetable JSON download/upload.

### 11.2 Dashboard

- Prominent month picker allowing past and future dates.
- Resolved grouped-period label.
- Existing-plan status and last updated time.
- Create, open, copy, or view published actions.
- Recent periods and master-data download reminder/status.

### 11.3 Monthly planning workspace

Use a guided sequence with persistent status:

1. Select groups and establish merged chip records.
2. Confirm teaching days and inspect the calendar.
3. Resolve holiday flags.
4. Choose topics and allocate lesson parts.
5. Assign optional preferred instructors.
6. Enter budget and generate.
7. Review diagnostics, cost, and workload.
8. Approve and publish.

Users may move backward, but the application must clearly invalidate dependent steps when an earlier choice changes.

While allocating lesson parts, every Sub Topic selector must provide an inline **Add Sub Topic** action for its selected Main Topic. The new name is required and must be unique across all Sub Topics using the same normalized comparison as the Topics master page. A successful addition writes the Sub Topic to `master_data`, immediately selects it in that lesson part, and marks the timetable draft as changed. An unfinished inline addition participates in the page's unsaved-change protection.

Do not repeat a Main Topic selector inside each ordered lesson part. Populate one Sub Topic selector from all Main Topics selected for the Group Plan, label every option as `Main Topic: Sub Topic`, and derive both stored IDs from the selected Sub Topic.

Within one Group Plan, a Sub Topic can be selected for only one ordered lesson part. Keep already-selected options visible but disabled in the other selectors, initialize new parts with a blank Sub Topic selector, prevent adding another part while a blank part exists or when no unused option remains, and validate persisted data so blanks or duplicates cannot reach generation.

Each lesson part must have a drag handle for reordering it before or after another part. Persist the resulting array order immediately because the generator allocates teaching dates in that order. Provide Move Up and Move Down buttons as an accessible keyboard alternative.

### 11.4 Calendar behavior

Show whole-period, per-group, and per-instructor views. For grouped periods, render member months side by side on wide screens and stacked on narrow screens.

Colors alone are insufficient. Every session card in the main, instructor, and group timetables must use the same Teaching Session or Help Session chip. The teaching/help legend must be accessible; do not add a generic Holiday key because every holiday date already displays its specific category. A day can contain both teaching and shared help sessions.

### 11.5 Instructor timetable report

- Provide an instructor selector in Reports and a Download JSON action.
- Show a preview/count of the saved periods and sessions that will be included.
- Generate the report only when requested; do not cache it as application data.
- If the instructor has no assigned sessions, allow a valid export with an empty session list and clearly say that no sessions were found.
- Clearly distinguish confirmed published sessions from non-published saved sessions and warnings.

### 11.6 Group timetable summary

- Place group timetable summaries directly below the instructor timetable summaries in the generated result.
- Divide both instructor and group timetable summaries into the same numbered weekly blocks used by the main timetable.
- Provide a Collapse/Expand control on every instructor and Group summary in addition to each section's Collapse All/Expand All control.
- Sort groups by start month and then group number.
- Show each group's teaching and help session counts and its chronological session list.
- Teaching entries show the topic, subtopic, and instructor. Help entries show the assigned help instructors.
- Include only sessions whose stored group IDs contain that group, providing a student-facing view without creating duplicate session or cost records.
- Provide one Collapse All / Expand All control for the group summaries.

### 11.7 Validation and feedback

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
- Downloaded JSON files, especially `master_data.json` and instructor timetable reports, contain confidential or personal data and must be handled accordingly.
- GitHub Pages assets and repository content are public if the repository/site is public; real business data must never be committed as fixtures.

Mitigations:

- Use invented sample data only in the repository and manual verification datasets.
- Avoid third-party analytics and unnecessary remote scripts.
- Apply a restrictive Content Security Policy where GitHub Pages delivery permits it, plus standard security headers that can be represented in HTML.
- Sanitize/escape all displayed user text through normal React rendering; do not render arbitrary HTML.
- Validate imported files before use and cap their accepted size.
- Display privacy and data-download reminders in the application.

If authenticated, shared, or encrypted storage becomes a requirement, a static local-storage architecture will no longer be sufficient and a backend must be planned.

## 14. Error handling and recovery

- Provide a top-level error boundary with a recovery route that does not erase data.
- Treat corrupt storage as a recoverable state: preserve raw data, show the error, and offer export/reset options.
- Autosave validated draft changes with a visible saved/saving/error state.
- Do not claim a plan is saved until serialization succeeds.
- Keep solver errors separate from application crashes.
- Log diagnostic details to the browser console only when they contain no confidential imported content; show user-safe messages in the UI.

## 15. Manual verification strategy

There will be no Playwright, unit, component, or other automated application testing in the first version. Functional and acceptance testing will be performed manually. Formatting, linting, type checking, schema validation at runtime, and production build checks remain engineering safeguards, but they are not substitutes for manual acceptance testing.

Maintain a versioned manual verification checklist with expected results and record the browser, application version, date, tester, and pass/fail outcome for each release candidate.

### 15.1 Domain and scheduling checks

Manually verify:

- planning-period resolution for ordinary and grouped months;
- programme-month calculation across December/January and leap years;
- inclusive date ranges and holidays crossing period boundaries;
- recurring weekday availability and specific ranges;
- teaching and deduplicated shared-help occurrence derivation;
- Monday/Wednesday groups producing Tuesday/Thursday/Friday help sessions;
- Tuesday/Thursday groups producing Monday/Wednesday/Friday help sessions;
- first-day-of-period help derivation and same-day Group Plan teaching overrides;
- Friday behavior and end-of-period behavior;
- holiday move/skip cascades;
- lesson allocation ordering and totals;
- merged-group chip behavior;
- every hard constraint;
- deterministic fair-allocation selection by repeating the same inputs;
- budget calculations and integer currency;
- useful unsatisfiable diagnostics;
- one-session replacements; and
- display capitalization.

For every generated timetable, manually check the invariants that no session is outside the period or on a holiday, no instructor is double-booked, every help session has enough instructors, and total cost equals the sum of session-rate snapshots.

### 15.2 Master-data validation checks

- Reject a duplicate main-topic name after trimming and case-insensitive comparison.
- Reject a duplicate subtopic name globally after trimming and case-insensitive comparison.
- Reject a duplicate instructor name after trimming and case-insensitive comparison.
- Reject a duplicate holiday name after trimming and case-insensitive comparison.
- Reject a holiday without a category.
- Confirm referenced master records cannot be deleted and that no archive action exists.
- Confirm conditional instructor fields and topic/subtopic relationships behave correctly.
- Toggle weekend timetables off and confirm Saturday/Sunday disappear from instructor and group weekday choices, are disabled in timetable-related calendar inputs, and remain valid in holiday date inputs.
- Toggle weekend timetables on and confirm Saturday/Sunday become available for timetable-related choices and calendar inputs.

### 15.3 Persistence and JSON file checks

- Start with empty storage and create the expected defaults.
- Confirm all master data is valid JSON under exactly `master_data`.
- Confirm each ordinary timetable is valid JSON under exactly `timetable_YYYY-MM`.
- Confirm a grouped timetable uses one canonical key such as `timetable_2026-12_2027-01`.
- Reload and confirm saved data remains unchanged.
- Exercise sequential schema migrations and recovery from corrupt JSON.
- Download `master_data.json`, inspect its contents, replace local data by uploading it, and confirm equivalence.
- Download valid, invalid, and unresolved/flagged timetable files and confirm their complete state and audits are preserved.
- Confirm timetable download and upload both show the `master_data.json` reminder.
- Download one instructor's timetable and confirm it is valid JSON, includes that instructor's actual teaching/help/replacement sessions across all saved periods in chronological order, and does not include another instructor's sessions.
- Confirm whitespace in the instructor name becomes underscores in `<instructor_name>_timetable.json`, unsafe filename characters are normalized, and no new local-storage key is created.
- Confirm an instructor with no sessions receives a valid file with an empty session list.
- Upload a timetable without matching master data and confirm it is preserved but clearly blocked with missing dependencies.
- Confirm an uploaded file's internal period determines its local-storage key.
- Reject a malformed or wrong-document-type upload without altering existing data.
- Confirm cross-tab stale-state warnings.
- Confirm published snapshots remain stable after master-data edits.

### 15.4 Full user scenarios

At minimum:

1. Create master data, plan a future ordinary month, generate, approve, publish, download, and reload.
2. Select a past month, reproduce a historical plan, and compare outputs.
3. Select December or January and reach the same grouped plan and grouped JSON file.
4. Move a holiday teaching session and verify its help-session cascade.
5. Generate an impossible plan, receive an actionable explanation, and download the invalid timetable JSON.
6. Download `master_data.json` and timetable JSON separately, clear site data, upload both, and recover the same result and audits.
7. Record a valid one-session replacement and verify cost and audit behavior in the downloaded timetable.
8. Download one instructor's all-month timetable and verify teaching, help, and replacement assignments against the source monthly timetables.
9. Load the deployed application under the repository subpath and manually verify navigation and reload behavior.

### 15.5 Reference acceptance dataset

Build an invented reference dataset of approximately ten instructors, three groups, and one ordinary month plus a December/January case. Manually calculate expected dates, assignments, and cost. Keep this data free of real names and pay figures and use it for repeatable manual regression checks and product demonstrations.

## 16. GitHub Actions and GitHub Pages delivery

### 16.1 Repository configuration

- Enable GitHub Pages with GitHub Actions as the source.
- Configure Vite's base path for the repository-name subpath, unless a custom domain is used.
- Keep the production build deterministic with a committed dependency lockfile.
- Grant the deployment workflow only the Pages and identity permissions it needs.
- Use GitHub's deployment environment for Pages and allow one active production deployment at a time.

### 16.2 Pull-request/branch validation workflow

On pull requests and pushes to the main branch:

1. Check out the repository.
2. Set up the pinned Node.js long-term-support version with dependency caching.
3. Install dependencies using the lockfile's clean-install mode.
4. Run formatting verification, linting, type checking, and a production build.

No deployment should occur from an untrusted pull request.

### 16.3 Deployment workflow

After all main-branch checks pass:

1. Build with the production Pages base path.
2. Upload only the static build directory as the Pages artifact.
3. Deploy that artifact with the official GitHub Pages actions.
4. Report the deployment URL and environment status.

Pin actions to trusted major versions or commit SHAs according to the repository's maintenance policy. Keep build and deploy jobs separate so the deploy job receives the minimal permissions.

### 16.4 Manual deployment verification

After deployment, the release checklist must manually verify:

- the root page and asset URLs load from the repository subpath;
- client-side navigation works;
- a direct/reloaded route works under the chosen routing strategy;
- `master_data` and `timetable_<period>` local-storage documents persist after reload;
- the app can create and reopen a plan without any network API; and
- no real or sample-sensitive data is baked into the deployed bundle.

## 17. Implementation phases

### Phase 0: confirm rules and create decision records

- Resolve the product questions listed in Section 19.
- Agree the supported seed-holiday year range and maintenance process.
- Confirm grouped-month, skip, and audit semantics.
- Record architecture and domain decisions briefly so later changes are deliberate.

Exit criterion: no unresolved question changes the core schema or solver interpretation.

### Phase 1: foundation and persistence

- Scaffold TypeScript, React, Vite, routing, static checks, and CI.
- Define domain types, runtime schemas, repository interfaces, migrations, and local storage.
- Implement `master_data` and per-period timetable JSON download/upload foundations and invented seed data.
- Configure a minimal GitHub Pages preview/deployment early to expose subpath issues.

Exit criterion: a static shell deploys, versioned sample data persists under the required keys, and download/upload round-trips pass the manual checklist.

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

- Add generated revision review, approval, publication, calendars, cost/workload reports, on-demand all-month instructor JSON exports, substitutions, and tracking behavior.
- Snapshot historical display and rate data.

Exit criterion: a published plan stays historically stable and valid changes recalculate cost correctly.

### Phase 7: hardening and launch

- Complete the manual accessibility, browser, migration, corruption-recovery, storage-size, and full-scenario checklist.
- Add user-facing master-data download reminders and operating guidance.
- Validate GitHub Pages production behavior and create a release checklist.

Exit criterion: CI static checks are green, the production artifact passes manual deployment verification, JSON download/upload is demonstrated, and the reference month is accepted by stakeholders.

## 18. Definition of done for the first release

The release is complete when:

- A user can select any configured past or future month and reliably reopen its plan.
- Selecting either month in a grouped period resolves to one plan and one budget.
- Master and monthly data survive reload under the required separate local-storage keys.
- `master_data.json` and each timetable JSON can be downloaded, validated, and uploaded independently.
- Invalid or unresolved/flagged timetables can be downloaded without losing their status, diagnostics, or audits.
- One instructor's sessions across all saved periods can be generated on demand as `<instructor_name_with_underscores>_timetable.json` without creating another local-storage record.
- All README hard rules are enforced or a documented product decision explicitly revises them.
- A valid timetable is deterministic, within budget, and balances eligible instructors' workload and total pay as closely as practical.
- An invalid timetable is not published and has useful diagnostics.
- Calendars, cost, workload, warnings, and optional change history are available.
- Published history is protected from later master-data changes.
- The documented manual verification checklist covers critical domain boundaries and main user flows and is completed for the release.
- GitHub Actions validates changes and deploys a working static site to GitHub Pages.
- No real confidential data exists in source control, fixtures, artifacts, or the public site.

## 19. Product decisions required before or during implementation

The README already lists several open questions. The following consolidated decisions affect implementation:

Confirmed decisions:

- Keep the lesson-part instructor as the primary instructor and create unresolved replacement flags for only the individual sessions they cannot cover.
- Default Main Topic limits are a configurable minimum of 1 and maximum of 2.

Decisions still required:

1. Confirm one budget for an entire grouped period.
2. May programme month be manually overridden, and if so, should the override be stored per group and period with a warning/audit event?
3. Confirm that two main topics share one ordered sequence of lesson parts.
4. When a teaching date at the end of the selected period would produce a help date outside the period, confirm that the help occurrence is omitted rather than moved or flagged.
5. When a holiday occurrence is skipped, confirm that the number of lessons decreases and the lesson plan must be reallocated.
6. May groups after programme Month 7 be included deliberately, or must generation reject them?
7. If a one-session replacement pushes a published timetable over budget, confirm that the change is blocked rather than allowing an override.
8. Define which generated revisions and publication snapshots remain when change tracking is disabled.
9. Decide whether recurring December/January grouping rules are sufficient or whether groupings must be configured separately for specific years.
10. Define the initial and ongoing range of prefilled South African public holidays.
11. Decide whether skipped Friday help sessions must be individually resolved when the Friday is a holiday, even if no group teaching occurrence led to that Friday.
12. Confirm whether users need printable/PDF output in the first release; the current requirements specify website views but not a file format.

Until answered, the recommendations in this document are the implementation assumptions. Each assumption should be encoded in a short decision record and in the manual verification checklist, making it straightforward to revise safely.

## 20. Principal risks and mitigations

| Risk                                        | Impact                                   | Mitigation                                                                                                   |
| ------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Browser data is cleared or device is lost   | Loss of all operational data             | Required JSON downloads/uploads, master-data reminders, visible last-download status, and clear limitations. |
| Local-only data is mistaken for shared data | Conflicting schedules across staff       | Prominent single-browser warning and one designated operational browser/process until a backend exists.      |
| Date/grouping edge cases                    | Wrong programme month or sessions        | Centralized date-only domain functions plus repeatable manual boundary checks.                               |
| Solver search becomes slow                  | Frozen or delayed UI                     | Constraint ordering, pruning, benchmarks, operation limits, and Web Worker isolation if needed.              |
| Failure messages are too generic            | Users cannot repair inputs               | Preserve causal metadata and build explicit diagnostic passes around the solver.                             |
| Master edits rewrite history                | Incorrect historical costs/timetables    | Immutable generated revisions with relevant snapshots.                                                       |
| GitHub Pages subpath/routing errors         | Site works locally but not in production | Deploy early, configure base path, choose compatible routing, and manually verify the built artifact.        |
| Confidential data leaks into the repository | Privacy breach                           | Invented fixtures, review gates, no production exports in source control, and privacy guidance.              |
| Requirements remain ambiguous               | Rework in schema and scheduling          | Resolve Section 19 before solver completion and maintain decision records.                                   |
