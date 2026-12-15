# Timetable Generator Presentation Speech

## Slide 1 — The problem

“Every month, building a timetable starts with a manual scramble.

We need to identify which groups are active and which groups have classes during the month. Then we need to check instructor availability, teaching skills, teaching roles, and help-session responsibilities.

We also need to account for holidays, unavailable dates, clashes, budgets, and fair workload distribution.

This means repeatedly checking spreadsheets, calendars, messages, and notes. It is time-consuming, easy to get wrong, and difficult to explain when something changes.”

## Slide 2 — The solution

“This is the Timetable Generator.

It brings the rules, master data, planning process, validation, timetable generation, and publishing workflow into one system.

Instead of manually coordinating every detail, the user records the information once, resolves the exceptions, and generates a timetable that is valid, deterministic, fairly distributed, and within budget.”

## Slide 3 — The three doors

“The solution is organised into three parts.

The first door is System Settings. This defines the rules used by the timetable.

The second door is Master Data. This contains the reusable information about topics, instructors, groups, and holidays.

The third door is Timetable Generation. This is where a specific planning month is configured, validated, generated, reviewed, and published.”

Animation cue: Open each door as it is introduced.

## Slide 4 — Opening Door 2: Master Data

“Let’s open the Master Data door.

Topics define what is taught. A Main Topic contains one or more Sub Topics. For example, Selenium could contain Selenium IDE, Selenium Basics, and Selenium Framework.

Instructors define who can participate. Their roles, teaching skills, rates, start month, availability, and unavailable dates are recorded.

Groups define who is being taught. A group has a group number, a start month, and preferred teaching days.

Holidays define dates where sessions cannot take place. Holidays have categories, date ranges, and recurring rules where appropriate.

This information becomes the foundation for every planning period.”

Animation cue: Zoom into Topics, then return to the four areas. Repeat for Instructors, Groups, and Holidays.

## Slide 5 — Referring back to Door 1: System Settings

“Before generating a timetable, the system settings define the operating rules.

They control the session start and end time, whether weekend timetables are allowed, the minimum and maximum number of Main Topics per month, and the number of help instructors required on each weekday.

The system also has a setting called ‘Show instructor pay in generated timetables.’

That display option was purposefully skipped. Instructor rates can still be used internally for budget calculations, but pay details do not need to be shown in the timetable views.”

## Slide 6 — Opening Door 3: Timetable Generation

“Now we open the Timetable Generation door.

First, we select the planning month and enter the budget.

Next, we build the Group Plans. A Group Plan specifies which groups are being taught, which topics and Sub Topics they will cover, how many lessons are required, and optionally which instructor is preferred.

The system then checks the planned teaching and help-session dates against holidays.

If a class falls on a holiday, the user must decide whether to move the session or skip it. Generation only continues once all required flags have been resolved.

The goal is not simply to find the cheapest assignment. The result must be valid, deterministic, fairly distributed across instructors, and within budget.”

## Slide 7 — Three timetable views

“Once the timetable is generated, it can be viewed in three ways.

The Instructor timetable shows each instructor’s teaching and help sessions.

The Group timetable shows each group’s teaching sessions and shared help sessions from the student’s perspective.

The Overall timetable shows the complete schedule, including dates, groups, topics, instructors, teaching sessions, and help sessions.

The pay-display setting from System Settings determines whether instructor pay information is shown in these generated views.”

## Slide 8 — Publishing and post-publication changes

“After reviewing the generated timetable, the user can publish it.

Publishing locks the planning inputs and marks the timetable as the operational version.

However, real situations can still change. An instructor may become unavailable after publication.

The system allows a replacement instructor to be assigned for either a teaching session or a help session, provided the replacement is valid and available.

This does not change the instructor’s master-data record. Instead, it creates an audited change on the published timetable, so it remains visible that the assignment changed and why the published timetable is different.”

## Slide 9 — Demo

“In the demo, we will follow the complete workflow.

We will review the system settings, inspect the master data, choose a planning month, create Group Plans, resolve holiday flags, generate the timetable, and review the three timetable views.

Finally, we will publish the timetable and demonstrate how a post-publication instructor replacement is recorded in the audit history.”
