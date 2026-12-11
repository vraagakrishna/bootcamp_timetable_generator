import {
  DEFAULT_SESSION_TIMEZONE,
  type HelpSession,
  type Instructor,
  type MasterData,
  type TeachingSession,
  type TimetableDiagnostic,
  type TimetableDocument,
  type TimetableFlag,
  type TimetableGroupPlan,
  type TimetableRevision,
  type Weekday,
} from "../types";
import {
  addDays,
  enumerateDates,
  holidayOnDate,
  weekdayForDate,
} from "./dates";
import { formatDateWithWeekday } from "../lib/utils";

interface TeachingOccurrence {
  id: string;
  originalDate: string;
  date: string;
  groupPlan: TimetableGroupPlan;
}

interface HelpOccurrence {
  id: string;
  originalDate: string;
  date: string;
  groupIds: string[];
  sourceOccurrenceIds: string[];
}

export interface TimetableAnalysis {
  flags: TimetableFlag[];
  diagnostics: TimetableDiagnostic[];
  teachingOccurrences: TeachingOccurrence[];
  helpOccurrences: HelpOccurrence[];
  lessonCounts: Record<string, number>;
}

function diagnostic(
  code: string,
  message: string,
  extra: Partial<TimetableDiagnostic> = {},
): TimetableDiagnostic {
  return {
    id: `${code}_${crypto.randomUUID()}`,
    severity: "error",
    code,
    message,
    ...extra,
  };
}

function isUnavailable(instructor: Instructor, date: string): boolean {
  if (date.slice(0, 7) < instructor.startMonth) return true;
  if (instructor.unavailableWeekdays.includes(weekdayForDate(date)))
    return true;
  return instructor.unavailableRanges.some(
    (range) => range.startDate <= date && range.endDate >= date,
  );
}

function existingFlag(
  document: TimetableDocument,
  occurrenceId: string,
): TimetableFlag | undefined {
  return document.flags.find((flag) => flag.occurrenceId === occurrenceId);
}

function buildFlag(
  document: TimetableDocument,
  occurrenceId: string,
  sessionType: TimetableFlag["sessionType"],
  originalDate: string,
  holidayId: string,
  cause: string,
): TimetableFlag {
  const previous = existingFlag(document, occurrenceId);
  return {
    occurrenceId,
    sessionType,
    originalDate,
    cause,
    holidayId,
    decision: previous?.decision ?? "unresolved",
    replacementDate: previous?.replacementDate ?? null,
  };
}

function validateReplacement(
  flag: TimetableFlag,
  document: TimetableDocument,
  masterData: MasterData,
  diagnostics: TimetableDiagnostic[],
): string | null {
  if (flag.decision === "skipped") return null;
  if (flag.decision === "unresolved") {
    const holidayCategory =
      masterData.holidays.find((holiday) => holiday.id === flag.holidayId)
        ?.category ?? "Holiday";
    const categoryLabel = holidayCategory.replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
    diagnostics.push(
      diagnostic(
        "unresolved_holiday",
        `Session on ${flag.originalDate} falls on ${categoryLabel}.`,
        { date: flag.originalDate },
      ),
    );
    return null;
  }
  const replacement = flag.replacementDate;
  if (!replacement) {
    diagnostics.push(
      diagnostic(
        "missing_replacement",
        `Choose a replacement date for the session on ${flag.originalDate}.`,
        { date: flag.originalDate },
      ),
    );
    return null;
  }
  if (
    replacement < document.period.startDate ||
    replacement > document.period.endDate
  ) {
    diagnostics.push(
      diagnostic(
        "replacement_outside_period",
        `Replacement date ${replacement} is outside ${document.period.label}.`,
        { date: replacement },
      ),
    );
    return null;
  }
  const weekday = weekdayForDate(replacement);
  if (flag.sessionType === "teaching" && weekday === "Friday") {
    diagnostics.push(
      diagnostic(
        "friday_teaching",
        `Teaching cannot be moved to Friday ${replacement}.`,
        { date: replacement },
      ),
    );
    return null;
  }
  if (
    !masterData.settings.weekendTimetablesEnabled &&
    (weekday === "Saturday" || weekday === "Sunday")
  ) {
    diagnostics.push(
      diagnostic(
        "weekend_disabled",
        `${replacement} cannot be used while weekend timetables are disabled.`,
        { date: replacement },
      ),
    );
    return null;
  }
  const holiday = holidayOnDate(replacement, masterData.holidays);
  if (holiday) {
    diagnostics.push(
      diagnostic(
        "replacement_on_holiday",
        `${replacement} is still unavailable because it falls on ${holiday.name}.`,
        { date: replacement },
      ),
    );
    return null;
  }
  return replacement;
}

function validateGroupPlan(
  plan: TimetableGroupPlan,
  document: TimetableDocument,
  masterData: MasterData,
  usedGroups: Set<string>,
  periodDates: Set<string>,
  diagnostics: TimetableDiagnostic[],
): void {
  if (plan.groupIds.length === 0) {
    diagnostics.push(
      diagnostic("missing_groups", "Select at least one group.", {
        groupPlanId: plan.id,
      }),
    );
  }
  plan.groupIds.forEach((groupId) => {
    const group = masterData.groups.find((item) => item.id === groupId);
    if (!group) {
      diagnostics.push(
        diagnostic("unknown_group", "A selected group no longer exists.", {
          groupPlanId: plan.id,
        }),
      );
    } else if (group.startMonth > document.period.startDate.slice(0, 7)) {
      diagnostics.push(
        diagnostic(
          "group_not_started",
          `${group.number} has not started in this planning period.`,
          { groupPlanId: plan.id },
        ),
      );
    }
    if (usedGroups.has(groupId)) {
      diagnostics.push(
        diagnostic(
          "duplicate_group",
          `${group?.number ?? "A group"} appears in more than one group plan.`,
          { groupPlanId: plan.id },
        ),
      );
    }
    usedGroups.add(groupId);
  });
  const teachingDates = plan.teachingDates ?? [];
  if (plan.teachingWeekdays.length === 0 && teachingDates.length === 0) {
    diagnostics.push(
      diagnostic(
        "missing_teaching_days",
        "Select at least one recurring weekday or individual teaching date.",
        {
          groupPlanId: plan.id,
        },
      ),
    );
  }
  if (plan.teachingWeekdays.includes("Friday")) {
    diagnostics.push(
      diagnostic("friday_teaching", "Friday is reserved for help sessions.", {
        groupPlanId: plan.id,
      }),
    );
  }
  if (
    !masterData.settings.weekendTimetablesEnabled &&
    plan.teachingWeekdays.some((day) => day === "Saturday" || day === "Sunday")
  ) {
    diagnostics.push(
      diagnostic(
        "weekend_disabled",
        "Saturday and Sunday cannot be teaching days while weekend timetables are disabled.",
        { groupPlanId: plan.id },
      ),
    );
  }
  teachingDates.forEach((date) => {
    if (!periodDates.has(date)) {
      diagnostics.push(
        diagnostic(
          "teaching_date_outside_period",
          `${date || "An individual teaching date"} is outside the selected planning period.`,
          { date, groupPlanId: plan.id },
        ),
      );
      return;
    }
    const weekday = weekdayForDate(date);
    if (weekday === "Friday") {
      diagnostics.push(
        diagnostic(
          "friday_teaching",
          `${date} cannot be a teaching date because Friday is reserved for help sessions.`,
          { date, groupPlanId: plan.id },
        ),
      );
    }
    if (
      !masterData.settings.weekendTimetablesEnabled &&
      (weekday === "Saturday" || weekday === "Sunday")
    ) {
      diagnostics.push(
        diagnostic(
          "weekend_disabled",
          `${date} cannot be a teaching date while weekend timetables are disabled.`,
          { date, groupPlanId: plan.id },
        ),
      );
    }
  });
  if (
    plan.mainTopicIds.length < masterData.settings.minMainTopics ||
    plan.mainTopicIds.length > masterData.settings.maxMainTopics
  ) {
    diagnostics.push(
      diagnostic(
        "topic_limit",
        `Choose between ${masterData.settings.minMainTopics} and ${masterData.settings.maxMainTopics} main topics.`,
        { groupPlanId: plan.id },
      ),
    );
  }
  if (plan.lessonParts.length === 0) {
    diagnostics.push(
      diagnostic("missing_lesson_plan", "Add at least one lesson-plan part.", {
        groupPlanId: plan.id,
      }),
    );
  }
  const seenLessonSubTopicIds = new Set<string>();
  plan.lessonParts.forEach((part) => {
    const topic = masterData.mainTopics.find(
      (item) => item.id === part.mainTopicId,
    );
    const subTopic = topic?.subTopics.find(
      (item) => item.id === part.subTopicId,
    );
    if (!topic || !plan.mainTopicIds.includes(topic.id)) {
      diagnostics.push(
        diagnostic(
          "invalid_lesson_topic",
          "Every lesson part must use one of the selected main topics.",
          { groupPlanId: plan.id, lessonPartId: part.id },
        ),
      );
    } else if (!subTopic) {
      diagnostics.push(
        diagnostic(
          "invalid_subtopic",
          `A lesson part under ${topic.name} has an invalid sub topic.`,
          { groupPlanId: plan.id, lessonPartId: part.id },
        ),
      );
    }
    if (subTopic) {
      if (seenLessonSubTopicIds.has(subTopic.id)) {
        diagnostics.push(
          diagnostic(
            "duplicate_lesson_subtopic",
            "Choose each Sub Topic only once in an Ordered Lesson Plan.",
            { groupPlanId: plan.id, lessonPartId: part.id },
          ),
        );
      }
      seenLessonSubTopicIds.add(subTopic.id);
    }
    if (!Number.isInteger(part.lessons) || part.lessons < 1) {
      diagnostics.push(
        diagnostic(
          "invalid_lesson_count",
          "Every lesson-plan part needs at least one lesson.",
          { groupPlanId: plan.id, lessonPartId: part.id },
        ),
      );
    }
    if (
      part.preferredInstructorId &&
      !masterData.instructors.some(
        (instructor) => instructor.id === part.preferredInstructorId,
      )
    ) {
      diagnostics.push(
        diagnostic(
          "unknown_instructor",
          "A preferred instructor no longer exists.",
          { groupPlanId: plan.id, lessonPartId: part.id },
        ),
      );
    }
    if (part.timetableInstructorId) {
      const timetableInstructor = masterData.instructors.find(
        (instructor) => instructor.id === part.timetableInstructorId,
      );
      if (!timetableInstructor) {
        diagnostics.push(
          diagnostic(
            "unknown_timetable_instructor",
            "The timetable-only instructor no longer exists.",
            { groupPlanId: plan.id, lessonPartId: part.id },
          ),
        );
      } else if (
        !timetableInstructor.roles.teaching ||
        timetableInstructor.teachingRateCents === null
      ) {
        diagnostics.push(
          diagnostic(
            "invalid_timetable_instructor",
            `${timetableInstructor.name} does not have the Teaching role and rate.`,
            {
              groupPlanId: plan.id,
              lessonPartId: part.id,
              instructorId: timetableInstructor.id,
            },
          ),
        );
      }
    }
  });
  if (document.budgetCents <= 0) {
    diagnostics.push(
      diagnostic("missing_budget", "Enter a monthly budget greater than R0."),
    );
  }
}

export function analyseTimetable(
  document: TimetableDocument,
  masterData: MasterData,
): TimetableAnalysis {
  const diagnostics: TimetableDiagnostic[] = [];
  const flags: TimetableFlag[] = [];
  const teachingOccurrences: TeachingOccurrence[] = [];
  const plannedTeachingDatesByPlan = new Map<string, Set<string>>();
  const usedGroups = new Set<string>();
  const periodDates = enumerateDates(
    document.period.startDate,
    document.period.endDate,
  );
  const periodDateSet = new Set(periodDates);

  if (document.groupPlans.length === 0) {
    diagnostics.push(
      diagnostic("missing_group_plans", "Add at least one group plan."),
    );
  }

  document.groupPlans.forEach((plan) => {
    validateGroupPlan(
      plan,
      document,
      masterData,
      usedGroups,
      periodDateSet,
      diagnostics,
    );
    const dates = [
      ...new Set([
        ...periodDates.filter((date) =>
          plan.teachingWeekdays.includes(weekdayForDate(date)),
        ),
        ...(plan.teachingDates ?? []).filter((date) => periodDateSet.has(date)),
      ]),
    ].sort();
    const plannedTeachingDates = new Set(dates);
    plannedTeachingDatesByPlan.set(plan.id, plannedTeachingDates);
    dates.forEach((date) => {
      const id = `teaching_${plan.id}_${date}`;
      const holiday = holidayOnDate(date, masterData.holidays);
      let effectiveDate: string | null = date;
      if (holiday) {
        const flag = buildFlag(
          document,
          id,
          "teaching",
          date,
          holiday.id,
          holiday.name,
        );
        flags.push(flag);
        effectiveDate = validateReplacement(
          flag,
          document,
          masterData,
          diagnostics,
        );
      }
      if (effectiveDate) {
        plannedTeachingDates.add(effectiveDate);
        teachingOccurrences.push({
          id,
          originalDate: date,
          date: effectiveDate,
          groupPlan: plan,
        });
      }
    });
  });

  const duplicateTeaching = new Map<string, TeachingOccurrence[]>();
  teachingOccurrences.forEach((occurrence) => {
    const key = `${occurrence.groupPlan.id}_${occurrence.date}`;
    duplicateTeaching.set(key, [
      ...(duplicateTeaching.get(key) ?? []),
      occurrence,
    ]);
  });
  duplicateTeaching.forEach((items) => {
    if (items.length > 1) {
      diagnostics.push(
        diagnostic(
          "duplicate_teaching_date",
          `More than one teaching session for the same group plan lands on ${items[0].date}.`,
          { date: items[0].date, groupPlanId: items[0].groupPlan.id },
        ),
      );
    }
  });

  const rawHelp = new Map<
    string,
    { sourceOccurrenceIds: string[]; groupIds: Set<string> }
  >();
  const addHelpSource = (
    date: string,
    sourceId: string,
    groupIds: string[],
  ) => {
    const existing = rawHelp.get(date) ?? {
      sourceOccurrenceIds: [],
      groupIds: new Set<string>(),
    };
    existing.sourceOccurrenceIds.push(sourceId);
    groupIds.forEach((groupId) => existing.groupIds.add(groupId));
    rawHelp.set(date, existing);
  };

  document.groupPlans.forEach((plan) => {
    const plannedTeachingDates =
      plannedTeachingDatesByPlan.get(plan.id) ?? new Set<string>();
    plan.groupIds.forEach((groupId) => {
      const group = masterData.groups.find((item) => item.id === groupId);
      if (!group) return;
      periodDates.forEach((date) => {
        const weekday = weekdayForDate(date);
        const isWorkingWeekday = weekday !== "Saturday" && weekday !== "Sunday";
        if (
          isWorkingWeekday &&
          !group.preferredTeachingDays.includes(weekday) &&
          !plannedTeachingDates.has(date)
        ) {
          addHelpSource(date, `preferred_help_${plan.id}_${group.id}_${date}`, [
            group.id,
          ]);
        }
      });
    });
  });

  teachingOccurrences.forEach((occurrence) => {
    const helpDate = addDays(occurrence.date, 1);
    const plannedTeachingDates =
      plannedTeachingDatesByPlan.get(occurrence.groupPlan.id) ??
      new Set<string>();
    if (
      helpDate >= document.period.startDate &&
      helpDate <= document.period.endDate &&
      !plannedTeachingDates.has(helpDate)
    ) {
      addHelpSource(helpDate, occurrence.id, occurrence.groupPlan.groupIds);
    }
  });
  periodDates
    .filter((date) => weekdayForDate(date) === "Friday")
    .forEach((date) => {
      addHelpSource(
        date,
        `friday_${date}`,
        document.groupPlans.flatMap((plan) => plan.groupIds),
      );
    });

  const resolvedHelp: HelpOccurrence[] = [];
  rawHelp.forEach(({ sourceOccurrenceIds, groupIds }, date) => {
    const id = `help_${date}`;
    const holiday = holidayOnDate(date, masterData.holidays);
    let effectiveDate: string | null = date;
    if (holiday) {
      const flag = buildFlag(
        document,
        id,
        "help",
        date,
        holiday.id,
        holiday.name,
      );
      flags.push(flag);
      effectiveDate = validateReplacement(
        flag,
        document,
        masterData,
        diagnostics,
      );
    }
    if (effectiveDate) {
      resolvedHelp.push({
        id,
        originalDate: date,
        date: effectiveDate,
        groupIds: [...groupIds].sort(),
        sourceOccurrenceIds,
      });
    }
  });

  const helpByDate = new Map<string, HelpOccurrence>();
  resolvedHelp.forEach((occurrence) => {
    const existing = helpByDate.get(occurrence.date);
    if (existing) {
      existing.sourceOccurrenceIds.push(...occurrence.sourceOccurrenceIds);
      existing.groupIds = [
        ...new Set([...existing.groupIds, ...occurrence.groupIds]),
      ].sort();
    } else {
      helpByDate.set(occurrence.date, { ...occurrence });
    }
  });

  const lessonCounts: Record<string, number> = {};
  document.groupPlans.forEach((plan) => {
    const available = teachingOccurrences.filter(
      (occurrence) => occurrence.groupPlan.id === plan.id,
    ).length;
    lessonCounts[plan.id] = available;
    const allocated = plan.lessonParts.reduce(
      (total, part) =>
        total + (Number.isFinite(part.lessons) ? part.lessons : 0),
      0,
    );
    if (allocated !== available) {
      diagnostics.push(
        diagnostic(
          "lesson_total_mismatch",
          `Allocate ${available} lessons in total (currently ${allocated}).`,
          { groupPlanId: plan.id },
        ),
      );
    }
  });

  return {
    flags: flags.sort((a, b) => a.originalDate.localeCompare(b.originalDate)),
    diagnostics,
    teachingOccurrences: teachingOccurrences.sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
    helpOccurrences: [...helpByDate.values()].sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
    lessonCounts,
  };
}

interface PartAssignment {
  plan: TimetableGroupPlan;
  part: TimetableGroupPlan["lessonParts"][number];
  occurrences: TeachingOccurrence[];
  candidates: Instructor[];
}

interface AllocationScore {
  sessionImbalance: number;
  payImbalance: number;
  maxSessionCount: number;
  helpSessionSpread: number;
  paySpread: number;
  totalCost: number;
  signature: string;
}

function combinations<T>(items: T[], count: number): T[][] {
  if (count === 0) return [[]];
  if (items.length < count) return [];
  const result: T[][] = [];
  const choose = (start: number, selected: T[]) => {
    if (selected.length === count) {
      result.push([...selected]);
      return;
    }
    for (
      let index = start;
      index <= items.length - (count - selected.length);
      index += 1
    ) {
      selected.push(items[index]);
      choose(index + 1, selected);
      selected.pop();
    }
  };
  choose(0, []);
  return result;
}

function normalizedDeviation(values: number[]): number {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total === 0 || values.length === 0) return 0;
  return (
    values.reduce(
      (sum, value) => sum + Math.abs(value * values.length - total),
      0,
    ) / total
  );
}

function scoreAllocation(
  sessions: Array<TeachingSession | HelpSession>,
  eligibleInstructorIds: string[],
): AllocationScore {
  const earnings = new Map(
    eligibleInstructorIds.map((instructorId) => [instructorId, 0]),
  );
  const sessionCounts = new Map(
    eligibleInstructorIds.map((instructorId) => [instructorId, 0]),
  );
  const helpSessionCounts = new Map(
    eligibleInstructorIds.map((instructorId) => [instructorId, 0]),
  );

  sessions.forEach((session) => {
    if (session.type === "teaching") {
      earnings.set(
        session.instructorId,
        (earnings.get(session.instructorId) ?? 0) + session.rateCents,
      );
      sessionCounts.set(
        session.instructorId,
        (sessionCounts.get(session.instructorId) ?? 0) + 1,
      );
      return;
    }
    session.instructors.forEach((instructor) => {
      earnings.set(
        instructor.id,
        (earnings.get(instructor.id) ?? 0) + instructor.rateCents,
      );
      sessionCounts.set(
        instructor.id,
        (sessionCounts.get(instructor.id) ?? 0) + 1,
      );
      helpSessionCounts.set(
        instructor.id,
        (helpSessionCounts.get(instructor.id) ?? 0) + 1,
      );
    });
  });

  const payValues = eligibleInstructorIds.map(
    (instructorId) => earnings.get(instructorId) ?? 0,
  );
  const sessionValues = eligibleInstructorIds.map(
    (instructorId) => sessionCounts.get(instructorId) ?? 0,
  );
  const helpValues = eligibleInstructorIds.map(
    (instructorId) => helpSessionCounts.get(instructorId) ?? 0,
  );
  const totalCost = payValues.reduce((sum, value) => sum + value, 0);
  return {
    sessionImbalance: normalizedDeviation(sessionValues),
    payImbalance: normalizedDeviation(payValues),
    maxSessionCount: Math.max(0, ...sessionValues),
    helpSessionSpread:
      helpValues.length === 0
        ? 0
        : Math.max(...helpValues) - Math.min(...helpValues),
    paySpread:
      payValues.length === 0
        ? 0
        : Math.max(...payValues) - Math.min(...payValues),
    totalCost,
    signature: sessions
      .map((session) =>
        session.type === "teaching"
          ? `${session.date}:teaching:${session.instructorId}`
          : `${session.date}:help:${session.instructorIds.join(",")}`,
      )
      .join("|"),
  };
}

function compareAllocationScores(
  first: AllocationScore,
  second: AllocationScore,
): number {
  const sessionImbalanceDifference =
    first.sessionImbalance - second.sessionImbalance;
  if (Math.abs(sessionImbalanceDifference) > 1e-12) {
    return sessionImbalanceDifference;
  }
  const payImbalanceDifference = first.payImbalance - second.payImbalance;
  return (
    first.maxSessionCount - second.maxSessionCount ||
    (Math.abs(payImbalanceDifference) > 1e-12 ? payImbalanceDifference : 0) ||
    first.paySpread - second.paySpread ||
    first.helpSessionSpread - second.helpSessionSpread ||
    first.totalCost - second.totalCost ||
    first.signature.localeCompare(second.signature)
  );
}

function buildPartAssignments(
  document: TimetableDocument,
  masterData: MasterData,
  analysis: TimetableAnalysis,
): { assignments: PartAssignment[]; diagnostics: TimetableDiagnostic[] } {
  const assignments: PartAssignment[] = [];
  const diagnostics: TimetableDiagnostic[] = [];
  document.groupPlans.forEach((plan) => {
    const dates = analysis.teachingOccurrences
      .filter((occurrence) => occurrence.groupPlan.id === plan.id)
      .sort((a, b) => a.date.localeCompare(b.date));
    let offset = 0;
    plan.lessonParts.forEach((part) => {
      const occurrences = dates.slice(offset, offset + part.lessons);
      offset += part.lessons;
      let candidates = masterData.instructors.filter((instructor) => {
        const hasTimetableOverride = Boolean(part.timetableInstructorId);
        const isSelectedOverride = instructor.id === part.timetableInstructorId;
        return (
          instructor.roles.teaching &&
          instructor.teachingRateCents !== null &&
          (hasTimetableOverride
            ? isSelectedOverride
            : instructor.teachableSubTopicIds.includes(part.subTopicId)) &&
          occurrences.every(
            (occurrence) => !isUnavailable(instructor, occurrence.date),
          )
        );
      });
      if (part.preferredInstructorId && !part.timetableInstructorId) {
        candidates = candidates.filter(
          (instructor) => instructor.id === part.preferredInstructorId,
        );
      }
      candidates.sort(
        (a, b) =>
          (a.teachingRateCents ?? Infinity) -
            (b.teachingRateCents ?? Infinity) || a.name.localeCompare(b.name),
      );
      if (candidates.length === 0) {
        const topic = masterData.mainTopics.find(
          (item) => item.id === part.mainTopicId,
        );
        const subTopic = topic?.subTopics.find(
          (item) => item.id === part.subTopicId,
        );
        const selectedInstructorId =
          part.timetableInstructorId ?? part.preferredInstructorId;
        const selectedInstructor = selectedInstructorId
          ? masterData.instructors.find(
              (instructor) => instructor.id === selectedInstructorId,
            )
          : undefined;
        const blockedByStartMonth =
          selectedInstructor &&
          occurrences.some(
            (occurrence) =>
              occurrence.date.slice(0, 7) < selectedInstructor.startMonth,
          );
        diagnostics.push(
          diagnostic(
            "no_teaching_instructor",
            blockedByStartMonth
              ? `${selectedInstructor.name} starts in ${selectedInstructor.startMonth} and cannot be assigned to earlier sessions in this lesson block.`
              : `${selectedInstructorId ? "The selected instructor cannot cover" : "No instructor can teach"} ${topic?.name ?? "the topic"}: ${subTopic?.name ?? "the sub topic"} on every date in its lesson block.`,
            {
              groupPlanId: plan.id,
              lessonPartId: part.id,
              instructorId: selectedInstructor?.id,
            },
          ),
        );
      }
      assignments.push({ plan, part, occurrences, candidates });
    });
  });
  assignments.sort(
    (a, b) =>
      a.candidates.length - b.candidates.length ||
      a.part.id.localeCompare(b.part.id),
  );
  return { assignments, diagnostics };
}

function assignmentLabel(
  assignment: PartAssignment,
  document: TimetableDocument,
  masterData: MasterData,
): string {
  const planNumber = document.groupPlans.findIndex(
    (plan) => plan.id === assignment.plan.id,
  );
  const topic = masterData.mainTopics.find(
    (item) => item.id === assignment.part.mainTopicId,
  );
  const subTopic = topic?.subTopics.find(
    (item) => item.id === assignment.part.subTopicId,
  );
  return `Group Plan ${planNumber + 1} (${topic?.name ?? "Unknown Topic"}: ${subTopic?.name ?? "Unknown Sub Topic"})`;
}

function assignmentClashItem(
  assignment: PartAssignment,
  document: TimetableDocument,
  masterData: MasterData,
): NonNullable<TimetableDiagnostic["clashItems"]>[number] {
  const topic = masterData.mainTopics.find(
    (item) => item.id === assignment.part.mainTopicId,
  );
  const subTopic = topic?.subTopics.find(
    (item) => item.id === assignment.part.subTopicId,
  );
  return {
    groupPlanNumber: assignmentPlanNumber(assignment, document),
    topicLabel: `${topic?.name ?? "Unknown Topic"}: ${subTopic?.name ?? "Unknown Sub Topic"}`,
  };
}

function assignmentPlanNumber(
  assignment: PartAssignment,
  document: TimetableDocument,
): number {
  return (
    document.groupPlans.findIndex((plan) => plan.id === assignment.plan.id) + 1
  );
}

function joinClashLabels(labels: string[]): string {
  if (labels.length < 3) return labels.join(" and ");
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

function clashDiagnostics(
  message: string,
  date: string,
  assignments: PartAssignment[],
  document: TimetableDocument,
  masterData: MasterData,
  includeHelpSession = false,
): TimetableDiagnostic[] {
  const seenParts = new Set<string>();
  const clashItems = assignments.map((assignment) =>
    assignmentClashItem(assignment, document, masterData),
  );
  if (includeHelpSession) {
    clashItems.push({ groupPlanNumber: null, topicLabel: "Help Session" });
  }
  return assignments
    .filter((assignment) => {
      if (seenParts.has(assignment.part.id)) return false;
      seenParts.add(assignment.part.id);
      return true;
    })
    .map((assignment) =>
      diagnostic("instructor_clash", message, {
        date,
        groupPlanId: assignment.plan.id,
        lessonPartId: assignment.part.id,
        clashItems,
      }),
    );
}

function maximumDistinctAssignments(candidateIds: string[][]): number {
  const instructorSlots = new Map<string, number>();
  const assignSlot = (slotIndex: number, visited: Set<string>): boolean => {
    for (const instructorId of candidateIds[slotIndex]) {
      if (visited.has(instructorId)) continue;
      visited.add(instructorId);
      const currentSlot = instructorSlots.get(instructorId);
      if (currentSlot === undefined || assignSlot(currentSlot, visited)) {
        instructorSlots.set(instructorId, slotIndex);
        return true;
      }
    }
    return false;
  };

  let assigned = 0;
  candidateIds.forEach((_, slotIndex) => {
    if (assignSlot(slotIndex, new Set())) assigned += 1;
  });
  return assigned;
}

function explainInstructorClashes(
  assignments: PartAssignment[],
  analysis: TimetableAnalysis,
  document: TimetableDocument,
  masterData: MasterData,
): TimetableDiagnostic[] {
  const diagnostics: TimetableDiagnostic[] = [];
  const dates = [
    ...new Set([
      ...assignments.flatMap((assignment) =>
        assignment.occurrences.map((occurrence) => occurrence.date),
      ),
      ...analysis.helpOccurrences.map((occurrence) => occurrence.date),
    ]),
  ].sort();

  dates.forEach((date) => {
    const teachingAssignments = assignments.filter((assignment) =>
      assignment.occurrences.some((occurrence) => occurrence.date === date),
    );
    const hasHelpSession = analysis.helpOccurrences.some(
      (occurrence) => occurrence.date === date,
    );
    const helpRequired = hasHelpSession
      ? masterData.settings.helpInstructorsByWeekday[weekdayForDate(date)]
      : 0;
    const helpCandidates = masterData.instructors.filter(
      (instructor) =>
        instructor.roles.help &&
        instructor.helpRateCents !== null &&
        !isUnavailable(instructor, date),
    );
    const slots = [
      ...teachingAssignments.map((assignment) =>
        assignment.candidates.map((instructor) => instructor.id),
      ),
      ...Array.from({ length: helpRequired }, () =>
        helpCandidates.map((instructor) => instructor.id),
      ),
    ];
    if (slots.length === 0) return;
    const coverable = maximumDistinctAssignments(slots);
    if (coverable === slots.length) return;

    const sortedTeachingAssignments = [...teachingAssignments].sort(
      (first, second) =>
        assignmentPlanNumber(first, document) -
        assignmentPlanNumber(second, document),
    );
    const sessionSummary = joinClashLabels(
      sortedTeachingAssignments
      .map((assignment) => assignmentLabel(assignment, document, masterData))
      .concat(
        sortedTeachingAssignments.length === 1 && helpRequired > 0
          ? ["Help Session"]
          : [],
      ),
    );
    const message = `Clash detected on ${formatDateWithWeekday(date)}: ${sessionSummary}.`;
    diagnostics.push(
      ...clashDiagnostics(
        message,
        date,
        sortedTeachingAssignments,
        document,
        masterData,
        sortedTeachingAssignments.length === 1 && helpRequired > 0,
      ),
    );
  });

  if (diagnostics.length > 0) return diagnostics;

  for (let firstIndex = 0; firstIndex < assignments.length; firstIndex += 1) {
    for (
      let secondIndex = firstIndex + 1;
      secondIndex < assignments.length;
      secondIndex += 1
    ) {
      const first = assignments[firstIndex];
      const second = assignments[secondIndex];
      const secondDates = new Set(
        second.occurrences.map((occurrence) => occurrence.date),
      );
      const sharedDates = first.occurrences
        .map((occurrence) => occurrence.date)
        .filter((date) => secondDates.has(date));
      const secondCandidateIds = new Set(
        second.candidates.map((instructor) => instructor.id),
      );
      const sharedInstructors = first.candidates.filter((instructor) =>
        secondCandidateIds.has(instructor.id),
      );
      if (sharedDates.length === 0 || sharedInstructors.length === 0) continue;
      const clashingAssignments = [first, second].sort(
        (left, right) =>
          assignmentPlanNumber(left, document) -
          assignmentPlanNumber(right, document),
      );
      const message = `Clash detected on ${formatDateWithWeekday(sharedDates[0])}: ${joinClashLabels(clashingAssignments.map((assignment) => assignmentLabel(assignment, document, masterData)))}.`;
      diagnostics.push(
        ...clashDiagnostics(
          message,
          sharedDates[0],
          clashingAssignments,
          document,
          masterData,
        ),
      );
      return diagnostics;
    }
  }

  const first = assignments[0];
  if (first) {
    diagnostics.push(
      diagnostic(
        "instructor_clash",
        `Clash detected on ${formatDateWithWeekday(first.occurrences[0]?.date ?? "")}: ${assignmentLabel(first, document, masterData)}.`,
        {
          date: first.occurrences[0]?.date,
          groupPlanId: first.plan.id,
          lessonPartId: first.part.id,
          clashItems: [assignmentClashItem(first, document, masterData)],
        },
      ),
    );
  }
  return diagnostics;
}

function createSessions(
  document: TimetableDocument,
  masterData: MasterData,
  analysis: TimetableAnalysis,
): { revision: TimetableRevision | null; diagnostics: TimetableDiagnostic[] } {
  const built = buildPartAssignments(document, masterData, analysis);
  if (built.diagnostics.length > 0) {
    return { revision: null, diagnostics: built.diagnostics };
  }

  let bestSessions: Array<TeachingSession | HelpSession> | null = null;
  let bestCost = Infinity;
  let bestScore: AllocationScore | null = null;
  let cheapestValidCost = Infinity;
  const busy = new Map<string, Set<string>>();
  const teachingSessions: TeachingSession[] = [];
  const eligibleInstructorIds = new Set<string>();
  built.assignments.forEach((assignment) =>
    assignment.candidates.forEach((instructor) =>
      eligibleInstructorIds.add(instructor.id),
    ),
  );
  analysis.helpOccurrences.forEach((occurrence) => {
    masterData.instructors
      .filter(
        (instructor) =>
          instructor.roles.help &&
          instructor.helpRateCents !== null &&
          !isUnavailable(instructor, occurrence.date),
      )
      .forEach((instructor) => eligibleInstructorIds.add(instructor.id));
  });
  const eligibleIds = [...eligibleInstructorIds].sort();

  const markBusy = (instructorId: string, dates: string[], add: boolean) => {
    dates.forEach((date) => {
      const onDate = busy.get(date) ?? new Set<string>();
      if (add) onDate.add(instructorId);
      else onDate.delete(instructorId);
      busy.set(date, onDate);
    });
  };

  const assignHelp = (
    teachingCost: number,
  ): { sessions: HelpSession[]; cost: number } | null => {
    const sessions: HelpSession[] = [];
    let cost = 0;
    const earnings = new Map(eligibleIds.map((id) => [id, 0]));
    const sessionCounts = new Map(eligibleIds.map((id) => [id, 0]));
    const helpCounts = new Map(eligibleIds.map((id) => [id, 0]));
    teachingSessions.forEach((session) => {
      earnings.set(
        session.instructorId,
        (earnings.get(session.instructorId) ?? 0) + session.rateCents,
      );
      sessionCounts.set(
        session.instructorId,
        (sessionCounts.get(session.instructorId) ?? 0) + 1,
      );
    });

    const options = analysis.helpOccurrences.map((occurrence) => {
      const required =
        masterData.settings.helpInstructorsByWeekday[
          weekdayForDate(occurrence.date)
        ];
      const available = masterData.instructors
        .filter(
          (instructor) =>
            instructor.roles.help &&
            instructor.helpRateCents !== null &&
            !isUnavailable(instructor, occurrence.date) &&
            !busy.get(occurrence.date)?.has(instructor.id),
        )
        .sort(
          (a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
        );
      const minimumCost = [...available]
        .sort(
          (a, b) =>
            a.helpRateCents! - b.helpRateCents! || a.name.localeCompare(b.name),
        )
        .slice(0, required)
        .reduce((sum, instructor) => sum + instructor.helpRateCents!, 0);
      return { occurrence, required, available, minimumCost };
    });
    if (options.some((option) => option.available.length < option.required)) {
      return null;
    }

    const remainingMinimumCosts = Array(options.length + 1).fill(0) as number[];
    for (let index = options.length - 1; index >= 0; index -= 1) {
      remainingMinimumCosts[index] =
        remainingMinimumCosts[index + 1] + options[index].minimumCost;
    }
    cheapestValidCost = Math.min(
      cheapestValidCost,
      teachingCost + remainingMinimumCosts[0],
    );
    if (teachingCost + remainingMinimumCosts[0] > document.budgetCents) {
      return null;
    }

    for (let index = 0; index < options.length; index += 1) {
      const { occurrence, required, available } = options[index];
      const affordableChoices = combinations(available, required)
        .map((selected) => {
          const choiceCost = selected.reduce(
            (sum, instructor) => sum + instructor.helpRateCents!,
            0,
          );
          if (
            teachingCost +
              cost +
              choiceCost +
              remainingMinimumCosts[index + 1] >
            document.budgetCents
          ) {
            return null;
          }

          const projectedEarnings = new Map(earnings);
          const projectedSessionCounts = new Map(sessionCounts);
          const projectedHelpCounts = new Map(helpCounts);
          selected.forEach((instructor) => {
            projectedEarnings.set(
              instructor.id,
              (projectedEarnings.get(instructor.id) ?? 0) +
                instructor.helpRateCents!,
            );
            projectedSessionCounts.set(
              instructor.id,
              (projectedSessionCounts.get(instructor.id) ?? 0) + 1,
            );
            projectedHelpCounts.set(
              instructor.id,
              (projectedHelpCounts.get(instructor.id) ?? 0) + 1,
            );
          });
          const payValues = eligibleIds.map(
            (id) => projectedEarnings.get(id) ?? 0,
          );
          const countValues = eligibleIds.map(
            (id) => projectedSessionCounts.get(id) ?? 0,
          );
          const helpValues = eligibleIds.map(
            (id) => projectedHelpCounts.get(id) ?? 0,
          );
          return {
            selected,
            choiceCost,
            maxSessionCount: Math.max(0, ...countValues),
            sessionSpread:
              countValues.length === 0
                ? 0
                : Math.max(...countValues) - Math.min(...countValues),
            sessionImbalance: normalizedDeviation(countValues),
            payImbalance: normalizedDeviation(payValues),
            maxHelpCount: Math.max(0, ...helpValues),
            helpSpread:
              helpValues.length === 0
                ? 0
                : Math.max(...helpValues) - Math.min(...helpValues),
            signature: selected.map((instructor) => instructor.id).join("|"),
          };
        })
        .filter((choice) => choice !== null)
        .sort(
          (a, b) =>
            a.maxSessionCount - b.maxSessionCount ||
            a.sessionSpread - b.sessionSpread ||
            a.sessionImbalance - b.sessionImbalance ||
            a.payImbalance - b.payImbalance ||
            a.maxHelpCount - b.maxHelpCount ||
            a.helpSpread - b.helpSpread ||
            a.choiceCost - b.choiceCost ||
            a.signature.localeCompare(b.signature),
        );
      const choice = affordableChoices[0];
      if (!choice) return null;
      const selected = choice.selected;
      const instructors = selected.map((instructor) => ({
        id: instructor.id,
        name: instructor.name,
        rateCents: instructor.helpRateCents!,
      }));
      cost += choice.choiceCost;
      selected.forEach((instructor) => {
        earnings.set(
          instructor.id,
          (earnings.get(instructor.id) ?? 0) + instructor.helpRateCents!,
        );
        sessionCounts.set(
          instructor.id,
          (sessionCounts.get(instructor.id) ?? 0) + 1,
        );
        helpCounts.set(instructor.id, (helpCounts.get(instructor.id) ?? 0) + 1);
      });
      sessions.push({
        id: `help_session_${occurrence.date}`,
        type: "help",
        date: occurrence.date,
        startTime: masterData.settings.sessionStart,
        endTime: masterData.settings.sessionEnd,
        timezone: DEFAULT_SESSION_TIMEZONE,
        groupIds: occurrence.groupIds,
        instructorIds: instructors.map((item) => item.id),
        instructors,
        sourceOccurrenceIds: occurrence.sourceOccurrenceIds,
      });
    }
    return { sessions, cost };
  };

  const search = (index: number, teachingCost: number) => {
    if (index === built.assignments.length) {
      const help = assignHelp(teachingCost);
      if (!help) return;
      const total = teachingCost + help.cost;
      const candidateSessions = [
        ...teachingSessions.map((session) => ({ ...session })),
        ...help.sessions,
      ].sort((a, b) => a.date.localeCompare(b.date));
      const candidateScore = scoreAllocation(candidateSessions, eligibleIds);
      if (
        total <= document.budgetCents &&
        (!bestScore || compareAllocationScores(candidateScore, bestScore) < 0)
      ) {
        bestCost = total;
        bestScore = candidateScore;
        bestSessions = candidateSessions;
      }
      return;
    }

    const assignment = built.assignments[index];
    for (const instructor of assignment.candidates) {
      const dates = assignment.occurrences.map((occurrence) => occurrence.date);
      if (dates.some((date) => busy.get(date)?.has(instructor.id))) continue;
      const rate = instructor.teachingRateCents!;
      markBusy(instructor.id, dates, true);
      const startLength = teachingSessions.length;
      const topic = masterData.mainTopics.find(
        (item) => item.id === assignment.part.mainTopicId,
      )!;
      const subTopic = topic.subTopics.find(
        (item) => item.id === assignment.part.subTopicId,
      )!;
      assignment.occurrences.forEach((occurrence) => {
        teachingSessions.push({
          id: `teaching_session_${occurrence.id}`,
          type: "teaching",
          date: occurrence.date,
          startTime: masterData.settings.sessionStart,
          endTime: masterData.settings.sessionEnd,
          timezone: DEFAULT_SESSION_TIMEZONE,
          groupPlanId: assignment.plan.id,
          groupIds: assignment.plan.groupIds,
          mainTopicId: topic.id,
          mainTopicName: topic.name,
          subTopicId: subTopic.id,
          subTopicName: subTopic.name,
          instructorId: instructor.id,
          instructorName: instructor.name,
          rateCents: rate,
          sourceOccurrenceId: occurrence.id,
        });
      });
      search(index + 1, teachingCost + rate * dates.length);
      teachingSessions.splice(startLength);
      markBusy(instructor.id, dates, false);
    }
  };

  search(0, 0);

  if (!bestSessions) {
    const diagnostics: TimetableDiagnostic[] = [];
    if (Number.isFinite(cheapestValidCost)) {
      diagnostics.push(
        diagnostic(
          "budget_exceeded",
          `The cheapest valid timetable costs R${(cheapestValidCost / 100).toFixed(2)}, which is R${((cheapestValidCost - document.budgetCents) / 100).toFixed(2)} over budget.`,
        ),
      );
    } else {
      analysis.helpOccurrences.forEach((occurrence) => {
        const required =
          masterData.settings.helpInstructorsByWeekday[
            weekdayForDate(occurrence.date)
          ];
        const available = masterData.instructors.filter(
          (instructor) =>
            instructor.roles.help &&
            !isUnavailable(instructor, occurrence.date),
        ).length;
        if (available < required) {
          diagnostics.push(
            diagnostic(
              "insufficient_help_instructors",
              `Help session on ${occurrence.date} needs ${required} instructors, but only ${available} are available.`,
              { date: occurrence.date },
            ),
          );
        }
      });
      if (diagnostics.length === 0) {
        diagnostics.push(
          ...explainInstructorClashes(
            built.assignments,
            analysis,
            document,
            masterData,
          ),
        );
      }
    }
    return { revision: null, diagnostics };
  }

  const solvedSessions = bestSessions as Array<TeachingSession | HelpSession>;
  const counts: Record<string, number> = {};
  solvedSessions.forEach((session) => {
    const ids =
      session.type === "teaching"
        ? [session.instructorId]
        : session.instructorIds;
    ids.forEach((id) => {
      counts[id] = (counts[id] ?? 0) + 1;
    });
  });
  return {
    revision: {
      id: crypto.randomUUID(),
      revisionNumber: document.revisions.length + 1,
      generatedAt: new Date().toISOString(),
      solverVersion: "2",
      sessions: solvedSessions,
      totalCostCents: bestCost,
      instructorSessionCounts: counts,
      fairnessEligibleInstructorIds: eligibleIds,
    },
    diagnostics: [],
  };
}

export function generateTimetable(
  document: TimetableDocument,
  masterData: MasterData,
): {
  document: TimetableDocument;
  revision: TimetableRevision | null;
} {
  const workingDocument = masterData.settings.trackTimetableChanges
    ? document
    : {
        ...document,
        revisions: [],
        currentRevisionId: null,
        audits: [],
      };
  const analysis = analyseTimetable(workingDocument, masterData);
  if (analysis.diagnostics.length > 0) {
    return {
      document: {
        ...workingDocument,
        status: "draft",
        flags: analysis.flags,
        diagnostics: analysis.diagnostics,
        currentRevisionId: null,
      },
      revision: null,
    };
  }
  const solved = createSessions(workingDocument, masterData, analysis);
  if (!solved.revision) {
    return {
      document: {
        ...workingDocument,
        status: "draft",
        flags: analysis.flags,
        diagnostics: solved.diagnostics,
        currentRevisionId: null,
      },
      revision: null,
    };
  }
  return {
    document: {
      ...workingDocument,
      status: "generated",
      flags: analysis.flags,
      diagnostics: [],
      revisions: [...workingDocument.revisions, solved.revision],
      currentRevisionId: solved.revision.id,
    },
    revision: solved.revision,
  };
}

export const PLANNING_WEEKDAYS: Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Saturday",
  "Sunday",
];
