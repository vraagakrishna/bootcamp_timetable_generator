# Bootcamp Timetable Generator

## 1. Purpose

A bootcamp runs groups (cohorts) from a recorded start month. The team builds the monthly teaching and help-session timetable by hand, which is slow and error-prone, because it must respect instructor availability, roles, topics and holidays.

This application captures master data (topics, instructors, groups, holidays, settings) and each month's details, then **generates the monthly timetable automatically** and flags anything that needs a human decision.

This document describes the problem and the solution only. It does not choose a programming language, framework or user interface. Those decisions come later.

---

## 2. Core Concepts

| Term                 | Meaning                                                                                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Instructor**       | A person who teaches, runs help sessions, or both.                                                                                                             |
| **Group**            | A cohort of students with a recorded start month. There is no hard limit on how many programme months it can be taught.                                        |
| **Merged groups**    | Two or more groups that attend the same teaching sessions together.                                                                                            |
| **Main Topic**       | The subject area, for example Development. A month has one or more main topics. A main topic is never taught on its own. It is always divided into sub topics. |
| **Sub Topic**        | A specific subject within a main topic, for example Python, Java or SQL. The lesson plan is built from sub topics.                                             |
| **Sub Topic part**   | The block of lessons in a month that covers one sub topic. One instructor is in charge of the whole part.                                                      |
| **Teaching session** | A class for a group on one of its teaching days. It has one instructor.                                                                                        |
| **Help session**     | A support session where students get help with errors and issues. Shared by all groups.                                                                        |
| **Holiday**          | A date or date range on which no sessions take place (public holidays and the festive break).                                                                  |

Every session, teaching or help, runs **18:00 to 20:00 (2 hours)** and is **paid per session**.

---

## 3. Master Data

Master data is captured once and changed only when something changes.

### 3.1 Main Topics

- A list of main topics (for example Development).
- The user can add a new main topic at any time.
- A main topic name must be unique. Before insertion, the system trims the name, compares it without regard to letter case and checks that no main topic with the same name already exists.
- **Every main topic must have at least one sub topic.** A main topic cannot be saved without one.

### 3.2 Sub Topics

- Each sub topic belongs to exactly one main topic (for example Python, Java and SQL under Development).
- A main topic can be split into **any number** of sub topics.
- A sub topic name must be unique within its Main Topic. Before insertion, the system trims the name, compares it without regard to letter case and checks that the same Main Topic does not already contain that name. Different Main Topics may use the same Sub Topic name because all cross-topic displays include `Main Topic: Sub Topic`.
- The user can add a new sub topic in the master list, **or while building a month's lesson plan** (see 4.2). A sub topic added in a lesson plan is **also added to the master list** under its main topic.
- Sub topics are shown as **"Main Topic: Sub Topic"** everywhere they appear outside the master list (instructors, lesson plans, timetable, calendars).

### 3.3 Instructors

| Field                     | Details                                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Name                      | Free text.                                                                                                                                    |
| Start month               | Required month and year. The instructor cannot be assigned to any teaching or help session before this month.                                 |
| Role                      | Checkboxes, any combination: **Teaching**, **Help session**. At least one must be ticked.                                                     |
| Pay per teaching session  | Input appears **only when Teaching is ticked**.                                                                                               |
| Pay per help session      | Input appears **only when Help session is ticked**.                                                                                           |
| Sub topics they can teach | Picked from the master sub topics (dropdown, with "add new"), displayed as "Main Topic: Sub Topic". Appears **only when Teaching is ticked**. |
| Days not available        | Recurring weekdays (for example "every Friday") and/or specific dates or date ranges.                                                         |

An instructor name must be unique. Before insertion, the system trims the name, compares it without regard to letter case and checks that no instructor with the same name already exists.

### 3.4 Groups (Data Set 1: group master data)

Information that does not change from month to month.

| Field                   | Details                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Group number            | Identifier for the group.                                                                                                                    |
| Start month             | The month and year the group started, selected with one month picker. **Can be in the past.**                                                |
| Preferred teaching days | A standard pattern (**Monday and Wednesday**, or **Tuesday and Thursday**), or individually chosen weekdays. Used as the default each month. |

Groups are **never removed automatically**, and no maximum programme month is enforced. The user can delete a group manually.

### 3.5 Holidays

- A master table of holidays. Each entry has a **unique name**, a required **category**, a **start date** and an **end date**. A single-day holiday has the same start and end date, and a range covers several days.
- Before insertion, the system trims the holiday name, compares it without regard to letter case and checks that no holiday with the same name already exists. Every holiday must have a category; it cannot be left empty.
- The table is **pre-filled** with the South African public holidays. The user can **add, edit or remove** entries, for example when a new or one-off holiday is declared.
- **Festive Holidays** is one of the entries. **The user chooses its date range** each year.
- If a holiday falls on a Sunday and the following Monday is also declared a holiday, that Monday is added as its own entry.
- **No sessions happen on a holiday.** All holidays, including the festive break, are handled by the same flagging logic (see section 7). There is no separate flow for December and January.

### 3.6 Month Groupings

- A configurable list of months that **count together as one month**.
- **December and January together count as one month** by default.
- This is configurable in master data, so the user can change it or add other groupings.
- A grouped period counts as **one programme month** for every group, is planned once (one set of monthly details, one lesson count, one budget), and shows all member months on the calendar. Its member months use positional labels: for example, if December 2026 and January 2027 are programme Month 8, they display as **Month 8.1** and **Month 8.2** respectively.

### 3.7 System Settings

| Setting                           | Details                                                                                                                                                                                         |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session time                      | Default 18:00 to 20:00 in the **Africa/Johannesburg (UTC+02:00)** timezone. Start and end are required, and the end must be later than the start.                                               |
| Weekend timetables                | Yes/no setting, defaulting to **No**. When off, Saturday and Sunday are excluded from timetable-related weekday choices and calendar inputs. Holidays may still fall on weekends.               |
| Show instructor pay               | Yes/no setting, defaulting to **No**. Rates and the maximum budget still constrain generation, but pay totals are hidden from the generated timetable header and instructor summaries when off. |
| Main topics per month             | Configurable minimum and maximum number of Main Topics a Group can have in one month. The confirmed defaults are minimum **1** and maximum **2**.                                               |
| Help session instructors required | Minimum **2** instructors per help session, and **3** on Fridays. Set per weekday so it can be changed.                                                                                         |
| Track timetable changes           | On/off switch (see section 9.3), defaulting to **Off**. When off, regenerating replaces previous revisions and removes the existing audit history.                                              |

### 3.8 Display Formatting

Topic names are shown consistently on every screen and in the final timetable:

- Each word that starts with a lowercase letter has its first letter changed to uppercase. For example, "web development" becomes "Web Development".
- A word that already starts with an uppercase letter is **left exactly as it is**. For example, "SQL" stays "SQL".

---

## 4. Monthly Data

### 4.1 Group Monthly Details (Data Set 2)

Captured for each month being planned (or grouped month, such as December and January). This is what the timetable is generated from.

| Field           | Details                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Month           | **Chosen by the user.** Any past or future month can be selected, allowing advance planning and back-testing of previous months. The timetable covers only the selected month. If it belongs to a configured month grouping, selecting any month in that grouping opens and plans the **whole grouped period once**.                                                                                                                                                  |
| Groups          | **Chip input** of group numbers picked from Data Set 1. Groups whose start month is after the planning period's start month are not shown and cannot be selected. Several groups in one record means they are **merged** and share the same data.                                                                                                                                                                                                                     |
| Programme month | Calculated automatically with no maximum. The group's start month is **Month 1**, and each ordinary month advances the number. Months in one combined period share the same number and add their position, such as December **Month 8.1** and January **Month 8.2**.                                                                                                                                                                                                  |
| Teaching days   | Defaults to the preferred weekdays from Data Set 1. For this planning period, the user can use recurring weekdays, add individual teaching dates, or combine both. This supports different teaching-day patterns in different weeks without changing Data Set 1. Group Plan changes never rewrite the group's preferred teaching days. Duplicate dates are counted once; Fridays remain reserved for help sessions and weekend dates follow the System Settings rule. |
| Main topic(s)   | One or more main topics for the month, within the limit in the system settings.                                                                                                                                                                                                                                                                                                                                                                                       |
| Lesson plan     | The month divided into sub topics, in teaching order (see 4.2).                                                                                                                                                                                                                                                                                                                                                                                                       |

**Merged groups.** Put several group numbers in one record as chips (for example Group 1 and Group 2). They attend one shared teaching session, scheduled once and paid once, with one instructor.

### 4.2 Lesson Plan (month divided into sub topics)

The month is **divided into sub topics**. The main topic is never taught as it is. The lesson plan is built from sub topics only.

The Ordered Lesson Plan does not repeat a separate Main Topic input. Its Sub Topic selector includes Sub Topics from every Main Topic selected for the month and displays each option as **"Main Topic: Sub Topic"**, which identifies the parent topic without duplicating the field.

Each Sub Topic may appear only once in a Group Plan's Ordered Lesson Plan. A Sub Topic selected in another lesson part remains visible but disabled. A new lesson part starts with a blank Sub Topic selector, and another part cannot be added until that blank selection is completed.

Lesson parts can be reordered after entry by dragging their handles up or down. Move Up and Move Down controls provide the same behavior without dragging. The displayed and stored order is the teaching order used during generation.

**Example.** In November 2026, Development is the main topic for Group 5. The lesson plan for Group 5 is made of Development sub topics, such as Python, Java and SQL, in the order they will be taught.

The order of the steps matters:

1. **Teaching days are populated first.** The month's calendar is built from the teaching days, and any days that fall in a holiday are flagged and resolved (see section 7).
2. The system counts the **number of lessons** available in the month (for example 10).
3. The user picks the **main topic(s)** for the month, within the limit in the system settings.
4. For each main topic, the user picks its **sub topics** from the master list. If a needed sub topic does not exist, the user **adds it here**, and it is **also saved to the master list** under that main topic.
5. The user **splits the lessons between the sub topics, in teaching order**. For example, 10 lessons might be split as Python 4, Java 3, SQL 3. Each sub topic part is one block of lessons.
6. For each part, the user can **optionally assign an instructor**. If left empty, the system suggests one from the instructors who can teach that sub topic.

Rules:

- The split must add up to the number of lessons in the month. The system shows how many lessons are still unassigned.
- The sub topics are in teaching order, chosen by the user. Month 2 is not forced to use the second topic captured.
- Different groups can be taught different sub topics under the same main topic in the same month.
- Only instructors with that sub topic on their list can be assigned to it.
- **One instructor is in charge of a whole sub topic part.** Dividing the month into sub topics is what lets the month be shared between several instructors.

### 4.3 Monthly Budget

| Field  | Details                                           |
| ------ | ------------------------------------------------- |
| Month  | The month being planned (or grouped month).       |
| Budget | The maximum total instructor cost for that month. |

---

## 5. Session Pattern

### 5.1 Teaching sessions

- Each group has a teaching session on each of its teaching days for that month.
- Each teaching session has **one instructor**: the instructor in charge of that sub topic part, unless a one-session replacement is recorded (see 9.2).
- If no master-data instructor can teach a lesson part, the user can select a separate **timetable-only instructor**. This assignment applies only to that timetable and does not add the sub topic to the instructor's master-data capabilities. The instructor must still have the Teaching role and rate, have started, be available, and pass clash and budget validation.

### 5.2 Help sessions

- A group's **preferred teaching days** define its normal weekly teaching/help pattern throughout the complete planning period. Every Monday-to-Friday date that is not one of that group's preferred teaching weekdays is a help day for that group.
- This preferred pattern applies from the first date of the planning period. For example, when a group prefers Monday and Wednesday classes and the period starts on Tuesday 1 December, 1 December is automatically a help day even though the preceding Monday is outside the period.
- A Group Plan teaching date overrides the help requirement for that same group on that date. For example, if Tuesday 1 December is explicitly selected as a teaching date, that group does not also create a help requirement on 1 December.
- A help session also takes place on **the day after each actual Group Plan teaching day**, unless that following date is another teaching date for the same Group Plan. For example, a class on Monday normally creates a help requirement on Tuesday.
- **Fridays have no teaching.** There is a help session every Friday for all groups.
- **Help sessions are shared by all groups.** If any group requires help on a date, one shared help session is created. A teaching override suppresses only that group's help requirement; another group can still cause the shared help session to remain. The generated session records and displays every group attending it, while the session is still scheduled once and paid once.
- Each help session needs the **minimum number of instructors** from the system settings (2, and 3 on Fridays).
- A Thursday class leads to a Friday help session, which is the same Friday session shared by all groups.
- On the same day, one group can have a teaching session while another group has a help session.

### 5.3 Example weekly patterns

| Group pattern        | Teaching | Help sessions |
| -------------------- | -------- | ------------- |
| Monday and Wednesday | Mon, Wed | Tue, Thu, Fri |
| Tuesday and Thursday | Tue, Thu | Mon, Wed, Fri |

---

## 6. Scheduling Rules

### 6.1 Hard rules (must never be broken)

1. No session on a holiday (a single day or any day inside a holiday range).
2. Nothing is scheduled outside the month being planned. Any date outside the month (or grouped month) is not accepted.
3. An instructor is never assigned on a day they are not available.
4. An instructor is never assigned to a teaching or help session before their configured start month.
5. All sessions run 18:00 to 20:00, so an instructor can do **only one session per day** (no clashes). The same instructor can still teach two different groups in the same month.
6. Only instructors with the Teaching role teach, and only instructors with the Help session role run help sessions.
7. An instructor only teaches sub topics on their list.
8. Every teaching session has exactly one instructor.
9. **One instructor is in charge of a whole sub topic part.** If that instructor cannot cover an individual session, keep them in charge of the part and flag only the affected session for a replacement. Do not switch the whole part to another instructor (see 9.2).
10. Every help session has at least the required number of instructors (2, and 3 on Fridays).
11. Every main topic used in a plan is taught through its sub topics. The lesson plan contains sub topics only.
12. The number of main topics in a month stays within the limit in the system settings.
13. The total cost for the month does not exceed the monthly budget.
14. Flagged days are resolved manually before a timetable is generated (see section 7).

### 6.2 Soft rules (balanced where possible)

1. Work and total session pay should be distributed as evenly as practical across eligible instructors.
2. Help-session allocation must consider each instructor's teaching workload first, so instructors who teach more receive fewer help sessions where possible.
3. Help sessions should rotate between the remaining available instructors instead of repeatedly selecting the cheapest people.
4. Avoid overworking one instructor when another eligible instructor can take the session.
5. The budget remains a hard limit. Lower cost is used only to choose between assignments with equally fair workload and pay distribution.

### 6.3 When no valid timetable exists

The application must not silently produce a broken timetable. It reports what prevented a solution, for example "No instructor can teach Development: SQL on Tuesday 12 May", "Friday help session has only 2 of 3 instructors available" or "Budget is R2,300 short", so the team can fix the inputs and try again.

Instructor-clash details must be structured rather than rendered as repeated sentences. Beside every affected instructor input, show a compact `Clash · N dates · View details` control. Its expanded content shows one date at a time, followed by separate blocks for each clashing `Group Plan number` and `Main Topic: Sub Topic`, ordered from the lowest Group Plan number to the highest. Use the same structured date and Group Plan blocks in the Issues to Fix summary. After failed generation, expand every affected Group Plan, scroll to the first clashing instructor input, and place focus there.

---

## 7. Holiday Flagging

One flagging logic covers every holiday, including public holidays and the festive break.

- When a group's monthly details are captured, the system checks both its **teaching days and its help session days** against the Holidays table, including date ranges.
- Only the part of a holiday that falls **inside the month being planned** is considered. A holiday range that runs into another month does not add dates to this timetable.
- If a teaching day falls on a holiday, the date is **flagged**.
- If a help session day falls on a holiday, it is **also flagged**. A holiday on a Friday flags that Friday's help session.
- For every flagged day, the user **manually chooses another day** inside the month (or decides to skip it). A replacement outside the month is not accepted. The system does not move sessions on its own.
- If a teaching day is moved, its help session follows (the day after the new teaching day), and that new day is checked again against the Holidays table.
- During the Festive Holidays range, every teaching and help day in the range is flagged, so the user chooses the days manually.

---

## 8. Calendar View

A small monthly calendar shows the plan clearly, with a **different colour for each**:

- **Holidays** (public holidays and the festive break)
- **Teaching sessions**
- **Help sessions**
- **Flagged days that need a decision**

A legend explains each colour. Calendars can be shown for the whole month (both months for a grouped month), per group, and per instructor.

---

## 9. Changes, Substitutions and Tracking

### 9.1 Instructor becomes unavailable

If an instructor in charge of a sub topic part is not available on a session day, that session is flagged and the timetable can be changed by assigning someone else for that session.

### 9.2 Replacing an instructor

- An instructor stays in charge of the **whole sub topic part**. They are only replaced when they have an issue.
- A replacement applies to **one session at a time**. The replacement instructor takes **only that session**. The original instructor stays in charge of all the other sessions in the part.
- This can happen for **any session**, including on the day itself.
- The timetable is **swapped** to show who actually delivers the session.
- The cost for that session is calculated at the **replacement's own rate**.

### 9.3 Changes after publishing

- A published timetable **can be changed**.
- Publishing automatically downloads the timetable JSON as a point-in-time evidence file.
- After publication, the budget, Group Plans, and Holiday Flags are read-only. The Clear Timetable, Save Draft, and Generate Timetable actions are no longer available.
- An instructor may be replaced for one published teaching or Help Session, whether that session is in the past or future. For a Help Session, choose which assigned instructor is being replaced. The replacement does not update instructor master data.
- Every post-publication change creates a new timetable revision and audit entry, even when "Track timetable changes" is off.
- The published timetable displays a visible change-history panel containing the publication and every instructor substitution with its timestamp and summary.
- "Track timetable changes" controls draft and generated history only; it stops applying as soon as the timetable is published.
- A timetable must keep its current generated result in the `revisions` collection because that is where generated sessions are stored. With tracking off, regeneration replaces that collection with only the new current result and clears the timetable's audit entries; older revisions are not retained.
- Historical generated revisions do not block deletion of a Main Topic or Sub Topic. Deletion is blocked only while the Topic or Sub Topic is referenced by a current Group Plan or another required master-data relationship.

---

## 10. Outputs

- The monthly timetable: each day shows the teaching sessions (group, "Main Topic: Sub Topic", instructor) and the shared help session (attending groups and instructors). Every session uses the same Teaching Session or Help Session chip; holiday categories shown on holiday dates replace a separate Holiday legend key.
- Instructor timetable summaries followed by group timetable summaries. Both sections are collapsed by default after generation and publication. Expand All reveals every instructor or Group card but leaves each card individually collapsed, allowing the user to expand only the record they need; Collapse All hides the section again. Both summary types divide their sessions into the same numbered weekly blocks as the main timetable and provide Collapse/Expand on every card. Each group summary shows only that group's teaching and help sessions as a student-facing view, without duplicating a shared help session or its cost in the generated data.
- A calendar per group and per instructor (see section 8). Help sessions carry group IDs so all views can filter sessions accurately.
- Total cost for the month against budget.
- The number of sessions per instructor for the month.
- A list of flagged days, warnings and rule violations.
- The change history while tracking is on, plus every change made after publication regardless of that setting.

### 10.1 Download, Upload and Browser Storage

- All master data can be downloaded as one valid JSON file. This includes groups, instructors, main topics, sub topics, holidays, month groupings and all other system settings.
- Master data is stored in the browser under the local storage key **`master_data`**. The downloaded file is named **`master_data.json`**.
- Master-data changes made in another tab are applied automatically without navigating away, refreshing the page, or discarding an unfinished timetable. This allows a missing holiday, instructor, group, topic, or setting to be added in another tab and become available immediately in Planning.
- Each planning period's timetable is stored separately. An ordinary month uses the local storage key **`timetable_YYYY-MM`** and downloads as **`timetable_YYYY-MM.json`**.
- A grouped planning period is still one timetable. Its key and file name include all member months using the canonical period convention, for example **`timetable_2026-12_2027-01`** and **`timetable_2026-12_2027-01.json`**.
- The timetable JSON contains the month's planning inputs, generated sessions, flags, warnings, publication state and all audit entries for that timetable.
- A timetable can be downloaded at any stage, including when it is still invalid or has unresolved flags. Its status and validation issues remain in the JSON.
- A downloaded master-data or timetable JSON file can be uploaded to populate its corresponding browser data. Every uploaded file is validated before it replaces the matching local data.
- A timetable depends on the referenced master data. Whenever a timetable is downloaded or uploaded, the application reminds the user to also download or upload **`master_data.json`** so the timetable can be restored and used correctly.
- Timetables are downloaded and reviewed only as complete planning-period documents. The existing per-month instructor and group calendars provide the filtered views; there is no separate instructor or group JSON download.

---

## 11. Typical Monthly Flow

1. Update master data if needed: main topics and sub topics, instructors (roles, pay, sub topics, availability), holidays (including the Festive Holidays range), month groupings, settings.
2. Add any new group to Data Set 1 (only if a group is starting).
3. Create the month's Data Set 2: pick groups with chips, check the programme month, and adjust teaching days if needed.
4. Resolve flagged days (teaching and help session days that fall on holidays), choosing replacement days inside the month.
5. Choose the main topic(s) and divide the month into sub topics in teaching order, adding new sub topics if needed, and optionally assign instructors.
6. Enter the month's budget.
7. Generate the timetable and review warnings.
8. Review the generated timetable, adjust and regenerate if needed, then publish it. The user is responsible for completing this review before selecting Publish.
9. During the month, record one-session replacements and other changes on the timetable.

---

## 12. Open Questions (to confirm with the team)

- For a grouped month such as December and January, is the budget one amount for the whole period? (Assumed yes.)
- Can the programme month shown for a group be overridden manually if it is wrong?
- When a month has two main topics, do they share the month's lessons (as sub topics in one teaching order)? (Assumed yes.)

---

## 13. Out of Scope for Now

- Choice of programming language, framework and database.
- User interface and visual design.
- User accounts, login and permissions.
- Workload limits for instructors.
- Meeting links for sessions. These will be added separately.

---

## 14. Data Privacy Note

Pay rates and instructor details are confidential. During early development, use **invented sample data** only, and do not store real pay figures anywhere the company does not control.

---

## 15. Next Steps

1. Agree the rules in section 6 and answer the open questions in section 12 with the team.
2. Design the data model (main topics, sub topics, instructors, groups, monthly details, lesson plans, sessions, holidays, month groupings, settings).
3. Build a small working version with sample data (about 10 instructors, 3 groups, 1 month).
4. Compare the generated timetable with a month the team has already built by hand.
5. Plan how it should be presented to users.

---

## 16. Current Implementation

The application is implemented as a static React, TypeScript, Vite and Tailwind CSS website. It currently includes:

- main topics and sub topics that are unique within each main topic;
- instructors, start months, roles, rates, teaching capabilities and availability;
- groups and preferred teaching days;
- categorized holidays, pre-filled with the official 2026 South African public holidays;
- configurable month groupings;
- system settings, including whether weekend timetables are allowed;
- automatic persistence under the local storage key `master_data`;
- validated `master_data.json` download and upload;
- past, current and future planning-period selection, including grouped periods;
- merged-group monthly plans, teaching days, topics and ordered lesson parts;
- manual move/skip resolution for teaching and help sessions on holidays;
- deterministic, fair instructor assignment that balances workload and pay within the configured budget;
- validation and actionable diagnostics for invalid plans, availability issues,
  insufficient help-session coverage and instructor clashes;
- generated teaching and shared help-session timetables with cost summaries;
- separate `timetable_YYYY-MM` or grouped-period local-storage documents with
  embedded audit history; and
- JSON download for generated, invalid and unresolved timetable documents.

### Run locally

```bash
npm install
npm run dev
```

Run the static production checks and build with:

```bash
npm run typecheck
npm run build
```

The GitHub Pages workflow is in `.github/workflows/deploy-pages.yml` and deploys pushes to `main` after a successful production build.
