import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  Download,
  GripVertical,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DatePicker } from "../../components/DatePicker";
import { MonthPicker } from "../../components/MonthPicker";
import {
  Button,
  Card,
  EmptyState,
  Field,
  FieldError,
  Input,
  Notice,
  PageHeader,
  Select,
  ToggleChip,
} from "../../components/ui";
import {
  clearTimetable,
  createTimetableDocument,
  downloadTimetable,
  loadTimetable,
  saveTimetable,
} from "../../data/timetableStorage";
import {
  createId,
  displayName,
  formatCurrency,
  formatDate,
  formatDateWithWeekday,
  formatMonth,
  normalizeName,
} from "../../lib/utils";
import {
  analyseTimetable,
  generateTimetable,
  PLANNING_WEEKDAYS,
} from "../../timetable/generator";
import {
  addDays,
  enumerateDates,
  programmeMonthLabels,
  resolvePlanningPeriod,
  weekdayForDate,
} from "../../timetable/dates";
import type {
  LessonPlanPart,
  HelpSession,
  MasterData,
  PlanningPeriod,
  TimetableDocument,
  TimetableDiagnostic,
  TimetableFlag,
  TimetableGroupPlan,
  TimetableSession,
  TeachingSession,
} from "../../types";
import { focusFirstInvalidField, useUnsavedChanges } from "../master/shared";

interface PlanningPageProps {
  data: MasterData;
  updateData: (mutate: (draft: MasterData) => void) => void;
  notify: (message: string, tone?: "success" | "error") => void;
  setUnsavedChanges: (hasUnsavedChanges: boolean) => void;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function openPeriod(month: string, data: MasterData): TimetableDocument {
  const period = resolvePlanningPeriod(month, data.monthGroupings);
  return loadTimetable(period) ?? createTimetableDocument(period);
}

function blankGroupPlan(): TimetableGroupPlan {
  return {
    id: createId("group_plan"),
    groupIds: [],
    teachingWeekdays: [],
    teachingDates: [],
    mainTopicIds: [],
    lessonParts: [],
  };
}

function blankLessonPart(): LessonPlanPart {
  return {
    id: createId("lesson_part"),
    mainTopicId: "",
    subTopicId: "",
    lessons: 1,
    preferredInstructorId: null,
    timetableInstructorId: null,
  };
}

function diagnosticMessages(
  diagnostics: TimetableDiagnostic[],
  codes: string[],
): string[] {
  return [
    ...new Set(
      diagnostics
        .filter((item) => codes.includes(item.code))
        .map((item) => item.message),
    ),
  ];
}

export function PlanningPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: PlanningPageProps) {
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [timetable, setTimetable] = useState(() =>
    openPeriod(currentMonth(), data),
  );
  const [collapsedGroupPlanIds, setCollapsedGroupPlanIds] = useState<
    Set<string>
  >(() => new Set());
  const [dirty, setDirty] = useState(false);
  const [inlineSubTopicDraftIds, setInlineSubTopicDraftIds] = useState<
    Set<string>
  >(() => new Set());
  const planningFormRef = useRef<HTMLFormElement>(null);
  const hasUnsavedPlanningChanges = dirty || inlineSubTopicDraftIds.size > 0;
  useUnsavedChanges(hasUnsavedPlanningChanges, setUnsavedChanges);

  useEffect(() => {
    if (timetable.status !== "generated" && timetable.status !== "published") {
      return;
    }
    setCollapsedGroupPlanIds(
      new Set(timetable.groupPlans.map((plan) => plan.id)),
    );
  }, [timetable.status, timetable.storageKey]);

  const analysis = useMemo(
    () => analyseTimetable(timetable, data),
    [timetable, data],
  );
  const currentRevision = timetable.revisions.find(
    (revision) => revision.id === timetable.currentRevisionId,
  );
  const isPublished = timetable.status === "published";
  const allGroupPlansCollapsed =
    timetable.groupPlans.length > 0 &&
    timetable.groupPlans.every((plan) => collapsedGroupPlanIds.has(plan.id));
  const budgetErrors = diagnosticMessages(timetable.diagnostics, [
    "missing_budget",
    "budget_exceeded",
  ]);
  const groupPlanErrors = diagnosticMessages(timetable.diagnostics, [
    "missing_group_plans",
  ]);

  const replaceTimetable = (mutate: (draft: TimetableDocument) => void) => {
    const draft = structuredClone(timetable);
    mutate(draft);
    draft.status = "draft";
    draft.currentRevisionId = null;
    draft.diagnostics = [];
    setTimetable(draft);
    setDirty(true);
  };

  const changeMonth = (month: string) => {
    if (
      hasUnsavedPlanningChanges &&
      !window.confirm(
        "You have unsaved changes. Change period and discard them?",
      )
    ) {
      return;
    }
    try {
      setSelectedMonth(month);
      setTimetable(openPeriod(month, data));
      setCollapsedGroupPlanIds(new Set());
      setInlineSubTopicDraftIds(new Set());
      setDirty(false);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "Could not open timetable.",
        "error",
      );
    }
  };

  const updatePlan = (
    planId: string,
    mutate: (plan: TimetableGroupPlan) => void,
  ) => {
    replaceTimetable((draft) => {
      const plan = draft.groupPlans.find((item) => item.id === planId);
      if (plan) mutate(plan);
    });
  };

  const saveDraft = () => {
    const next = saveTimetable(
      {
        ...timetable,
        flags: analysis.flags,
        diagnostics: analysis.diagnostics,
      },
      "saved",
      `Saved draft with ${analysis.diagnostics.length} validation issue(s).`,
    );
    setTimetable(next);
    setDirty(false);
    notify(`${next.storageKey} saved locally.`);
  };

  const generate = () => {
    const result = generateTimetable(timetable, data);
    const success = result.revision !== null;
    const saved = saveTimetable(
      result.document,
      success ? "generated" : "generation_failed",
      success
        ? `Generated revision ${result.revision!.revisionNumber}.`
        : `Generation stopped with ${result.document.diagnostics.length} issue(s).`,
      data.settings.trackTimetableChanges,
    );
    setTimetable(saved);
    if (success) {
      setCollapsedGroupPlanIds(
        new Set(saved.groupPlans.map((plan) => plan.id)),
      );
    } else {
      const invalidPlanIds = new Set(
        saved.diagnostics
          .map((item) => item.groupPlanId)
          .filter((id): id is string => Boolean(id)),
      );
      setCollapsedGroupPlanIds((current) => {
        const next = new Set(current);
        invalidPlanIds.forEach((id) => next.delete(id));
        return next;
      });
    }
    setDirty(false);
    notify(
      success
        ? "Timetable generated and saved."
        : "Timetable could not be generated. Review every flagged issue.",
      success ? "success" : "error",
    );
    if (success) {
      window.requestAnimationFrame(() => {
        window.document
          .getElementById("generated-timetable")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } else {
      window.requestAnimationFrame(() =>
        focusFirstInvalidField(planningFormRef),
      );
    }
  };

  const downloadCurrent = () => {
    downloadTimetable({
      ...timetable,
      flags: analysis.flags,
      diagnostics:
        timetable.diagnostics.length > 0
          ? timetable.diagnostics
          : analysis.diagnostics,
    });
    notify("Timetable downloaded. Remember to also download master_data.json.");
  };

  const publishCurrent = () => {
    if (!currentRevision || timetable.status !== "generated") return;
    if (
      !window.confirm(
        `Publish the ${timetable.period.label} timetable? Planning inputs will be locked.`,
      )
    ) {
      return;
    }
    const published = saveTimetable(
      { ...timetable, status: "published" },
      "published",
      `Published revision ${currentRevision.revisionNumber}.`,
      true,
    );
    setTimetable(published);
    setDirty(false);
    downloadTimetable(published);
    notify(
      "Timetable published and downloaded. Remember to also download master_data.json.",
    );
  };

  const replaceSessionInstructor = (
    sessionId: string,
    currentInstructorId: string,
    replacementInstructorId: string,
  ): boolean => {
    if (!currentRevision || timetable.status !== "published") return false;
    const session = currentRevision.sessions.find(
      (item) => item.id === sessionId,
    );
    const currentInstructor =
      session?.type === "teaching"
        ? session.instructorId === currentInstructorId
          ? {
              id: session.instructorId,
              name: session.instructorName,
              rateCents: session.rateCents,
            }
          : undefined
        : session?.instructors.find((item) => item.id === currentInstructorId);
    const replacement = eligibleReplacementInstructors(
      session,
      currentInstructorId,
      currentRevision.sessions,
      data,
    ).find((instructor) => instructor.id === replacementInstructorId);
    const replacementRateCents =
      session?.type === "teaching"
        ? replacement?.teachingRateCents
        : replacement?.helpRateCents;
    if (
      !session ||
      !currentInstructor ||
      !replacement ||
      replacementRateCents === null ||
      replacementRateCents === undefined
    ) {
      notify("Choose an available instructor for this session.", "error");
      return false;
    }

    const sessions = currentRevision.sessions.map((item) => {
      if (item.id !== session.id) return item;
      if (item.type === "teaching") {
        return {
          ...item,
          instructorId: replacement.id,
          instructorName: replacement.name,
          rateCents: replacementRateCents,
        };
      }
      return {
        ...item,
        instructorIds: item.instructorIds.map((id) =>
          id === currentInstructorId ? replacement.id : id,
        ),
        instructors: item.instructors.map((instructor) =>
          instructor.id === currentInstructorId
            ? {
                id: replacement.id,
                name: replacement.name,
                rateCents: replacementRateCents,
              }
            : instructor,
        ),
      };
    });
    const totalCostCents =
      currentRevision.totalCostCents -
      currentInstructor.rateCents +
      replacementRateCents;
    if (totalCostCents > timetable.budgetCents) {
      notify("This replacement would exceed the maximum budget.", "error");
      return false;
    }

    const instructorSessionCounts: Record<string, number> = {};
    sessions.forEach((item) => {
      const instructorIds =
        item.type === "teaching" ? [item.instructorId] : item.instructorIds;
      instructorIds.forEach((id) => {
        instructorSessionCounts[id] = (instructorSessionCounts[id] ?? 0) + 1;
      });
    });
    const revisionNumber =
      Math.max(0, ...timetable.revisions.map((item) => item.revisionNumber)) +
      1;
    const replacementRevision = {
      ...currentRevision,
      id: createId("revision"),
      revisionNumber,
      generatedAt: new Date().toISOString(),
      sessions,
      totalCostCents,
      instructorSessionCounts,
      fairnessEligibleInstructorIds: [
        ...new Set([
          ...(currentRevision.fairnessEligibleInstructorIds ?? []),
          replacement.id,
        ]),
      ],
    };
    const updated = saveTimetable(
      {
        ...timetable,
        status: "published",
        revisions: [...timetable.revisions, replacementRevision],
        currentRevisionId: replacementRevision.id,
      },
      "instructor_replaced",
      session.type === "teaching"
        ? `Replaced ${currentInstructor.name} with ${replacement.name} for ${session.mainTopicName}: ${session.subTopicName} on ${formatDateWithWeekday(session.date)}.`
        : `Replaced ${currentInstructor.name} with ${replacement.name} for the Help Session on ${formatDateWithWeekday(session.date)}.`,
      true,
    );
    setTimetable(updated);
    setDirty(false);
    notify("Instructor replaced and the published change was audited.");
    return true;
  };

  const clearCurrentTimetable = () => {
    const confirmed = window.confirm(
      `Clear the ${timetable.period.label} timetable? This cannot be undone.`,
    );
    if (!confirmed) return;

    const cleared = clearTimetable(timetable.period);
    setTimetable(cleared);
    setCollapsedGroupPlanIds(new Set());
    setInlineSubTopicDraftIds(new Set());
    setDirty(false);
    notify(`${cleared.storageKey} was cleared.`);
  };

  const updateFlags = (
    occurrenceIds: string[],
    update: Partial<Pick<TimetableFlag, "decision" | "replacementDate">>,
  ) => {
    replaceTimetable((draft) => {
      const latestFlags = analyseTimetable(draft, data).flags;
      draft.flags = latestFlags.map((flag) =>
        occurrenceIds.includes(flag.occurrenceId)
          ? { ...flag, ...update }
          : flag,
      );
    });
  };

  return (
    <form ref={planningFormRef} onSubmit={(event) => event.preventDefault()}>
      <PageHeader
        eyebrow="Planning"
        title="Generate Timetable"
        description="Build a monthly or grouped-period plan, resolve holiday flags, and generate a fair, clash-free instructor allocation without exceeding the budget."
        action={
          <div className="flex flex-wrap gap-2">
            {!isPublished && (
              <Button variant="danger" onClick={clearCurrentTimetable}>
                <Trash2 size={18} /> Clear Timetable
              </Button>
            )}
            <Button variant="secondary" onClick={downloadCurrent}>
              <Download size={18} /> Download JSON
            </Button>
            {!isPublished && (
              <>
                <Button variant="secondary" onClick={saveDraft}>
                  <Save size={18} /> Save Draft
                </Button>
                <Button onClick={generate}>
                  <Sparkles size={18} /> Generate Timetable
                </Button>
                {timetable.status === "generated" && currentRevision && (
                  <Button onClick={publishCurrent}>
                    <CalendarCheck size={18} /> Publish
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <Card className="p-6">
        <div className="grid gap-5 md:grid-cols-[minmax(240px,0.7fr)_1fr_minmax(220px,0.6fr)] md:items-end">
          <Field label="Planning month" hint="Choose any past or future month.">
            <MonthPicker
              value={selectedMonth}
              onChange={changeMonth}
              ariaLabel="Planning month"
            />
          </Field>
          <div className="rounded-xl bg-leaf-100 px-4 py-3">
            <span className="block text-sm font-semibold text-leaf-700">
              Resolved planning period
            </span>
            <strong className="mt-1 block text-lg">
              {timetable.period.label}
            </strong>
            <span className="text-sm text-ink-600">{timetable.storageKey}</span>
          </div>
          <Field label="Maximum budget (ZAR)" error={budgetErrors}>
            <Input
              type="number"
              min="0"
              step="0.01"
              disabled={isPublished}
              aria-invalid={budgetErrors.length > 0}
              value={(timetable.budgetCents / 100).toString()}
              onChange={(event) =>
                replaceTimetable((draft) => {
                  draft.budgetCents = Math.max(
                    0,
                    Math.round(Number(event.target.value || 0) * 100),
                  );
                })
              }
            />
          </Field>
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-950/10 pb-4">
          <div>
            <h2 className="text-xl font-semibold">Group Plans</h2>
            <p className="mt-1 text-sm text-ink-600">
              Configure the groups, teaching schedule, topics, and lesson
              allocation for this planning period.
            </p>
          </div>
          <Button
            variant="secondary"
            disabled={timetable.groupPlans.length === 0}
            aria-expanded={!allGroupPlansCollapsed}
            aria-controls="group-plans"
            onClick={() =>
              setCollapsedGroupPlanIds(
                allGroupPlansCollapsed
                  ? new Set()
                  : new Set(timetable.groupPlans.map((plan) => plan.id)),
              )
            }
          >
            {allGroupPlansCollapsed ? (
              <>
                <ChevronsDown size={18} /> Expand All
              </>
            ) : (
              <>
                <ChevronsUp size={18} /> Collapse All
              </>
            )}
          </Button>
        </div>

        <div id="group-plans" className="mt-5 space-y-6">
          {timetable.groupPlans.map((plan, planIndex) => (
            <GroupPlanEditor
              key={plan.id}
              plan={plan}
              planIndex={planIndex}
              data={data}
              updateData={updateData}
              notify={notify}
              periodStart={timetable.period.startDate}
              periodEnd={timetable.period.endDate}
              period={timetable.period}
              lessonCount={analysis.lessonCounts[plan.id] ?? 0}
              diagnostics={timetable.diagnostics.filter(
                (item) => item.groupPlanId === plan.id,
              )}
              isCollapsed={collapsedGroupPlanIds.has(plan.id)}
              readOnly={isPublished}
              groupIdsAssignedToOtherPlans={
                new Set(
                  timetable.groupPlans
                    .filter((otherPlan) => otherPlan.id !== plan.id)
                    .flatMap((otherPlan) => otherPlan.groupIds),
                )
              }
              onToggleCollapsed={() =>
                setCollapsedGroupPlanIds((current) => {
                  const next = new Set(current);
                  if (next.has(plan.id)) next.delete(plan.id);
                  else next.add(plan.id);
                  return next;
                })
              }
              onUpdate={(mutate) => updatePlan(plan.id, mutate)}
              onSubTopicDraftChange={(partId, hasDraft) =>
                setInlineSubTopicDraftIds((current) => {
                  const next = new Set(current);
                  if (hasDraft) next.add(partId);
                  else next.delete(partId);
                  return next;
                })
              }
              onRemove={() => {
                setCollapsedGroupPlanIds((current) => {
                  const next = new Set(current);
                  next.delete(plan.id);
                  return next;
                });
                setInlineSubTopicDraftIds((current) => {
                  const next = new Set(current);
                  plan.lessonParts.forEach((part) => next.delete(part.id));
                  return next;
                });
                replaceTimetable((draft) => {
                  draft.groupPlans = draft.groupPlans.filter(
                    (item) => item.id !== plan.id,
                  );
                });
              }}
            />
          ))}
        </div>

        {!isPublished && (
          <>
            <Button
              variant="secondary"
              className="mt-5"
              aria-invalid={groupPlanErrors.length > 0}
              onClick={() =>
                replaceTimetable((draft) => {
                  draft.groupPlans.push(blankGroupPlan());
                })
              }
            >
              <Plus size={18} /> Add Group Plan
            </Button>
            <FieldError messages={groupPlanErrors} />
          </>
        )}
      </Card>

      <HolidayFlags
        flags={analysis.flags}
        timetable={timetable}
        data={data}
        diagnostics={timetable.diagnostics}
        readOnly={isPublished}
        onUpdate={updateFlags}
      />

      <Diagnostics
        diagnostics={
          timetable.diagnostics.length > 0
            ? timetable.diagnostics
            : analysis.diagnostics
        }
      />

      {currentRevision && (
        <GeneratedResult
          revision={currentRevision}
          data={data}
          timetable={timetable}
          onReplaceInstructor={replaceSessionInstructor}
          onDownload={() => {
            downloadTimetable(timetable);
            notify(
              "Timetable downloaded. Remember to also download master_data.json.",
            );
          }}
        />
      )}

      {!currentRevision && timetable.groupPlans.length === 0 && (
        <div className="mt-6">
          <EmptyState title="No group plans yet">
            Add a group plan to choose groups, teaching days, topics and the
            ordered lesson split for this period.
          </EmptyState>
        </div>
      )}
    </form>
  );
}

function GroupPlanEditor({
  plan,
  planIndex,
  data,
  updateData,
  notify,
  periodStart,
  periodEnd,
  period,
  lessonCount,
  diagnostics,
  isCollapsed,
  readOnly,
  groupIdsAssignedToOtherPlans,
  onToggleCollapsed,
  onUpdate,
  onSubTopicDraftChange,
  onRemove,
}: {
  plan: TimetableGroupPlan;
  planIndex: number;
  data: MasterData;
  updateData: (mutate: (draft: MasterData) => void) => void;
  notify: (message: string, tone?: "success" | "error") => void;
  periodStart: string;
  periodEnd: string;
  period: PlanningPeriod;
  lessonCount: number;
  diagnostics: TimetableDiagnostic[];
  isCollapsed: boolean;
  readOnly: boolean;
  groupIdsAssignedToOtherPlans: Set<string>;
  onToggleCollapsed: () => void;
  onUpdate: (mutate: (plan: TimetableGroupPlan) => void) => void;
  onSubTopicDraftChange: (partId: string, hasDraft: boolean) => void;
  onRemove: () => void;
}) {
  const [individualTeachingDate, setIndividualTeachingDate] = useState("");
  const [subTopicDraft, setSubTopicDraft] = useState<{
    partId: string;
    name: string;
    error: string;
  } | null>(null);
  const [draggedLessonPartId, setDraggedLessonPartId] = useState<string | null>(
    null,
  );
  const [lessonPartDropTarget, setLessonPartDropTarget] = useState<{
    id: string;
    position: "before" | "after";
  } | null>(null);
  const subTopicEditorRef = useRef<HTMLDivElement>(null);
  const errorsFor = (codes: string[], lessonPartId?: string) =>
    diagnosticMessages(
      diagnostics.filter((item) =>
        lessonPartId ? item.lessonPartId === lessonPartId : !item.lessonPartId,
      ),
      codes,
    );
  const groupErrors = errorsFor([
    "missing_groups",
    "unknown_group",
    "group_not_started",
    "duplicate_group",
  ]);
  const teachingDayErrors = errorsFor([
    "missing_teaching_days",
    "friday_teaching",
    "weekend_disabled",
    "teaching_date_outside_period",
    "duplicate_teaching_date",
  ]);
  const topicErrors = errorsFor(["topic_limit"]);
  const missingLessonPlanErrors = errorsFor(["missing_lesson_plan"]);
  const lessonTotalErrors = errorsFor(["lesson_total_mismatch"]);

  const reorderLessonPart = (
    partId: string,
    targetId: string,
    position: "before" | "after",
  ) => {
    if (partId === targetId) return;
    onUpdate((draft) => {
      const movingPart = draft.lessonParts.find((item) => item.id === partId);
      if (!movingPart) return;
      const reordered = draft.lessonParts.filter((item) => item.id !== partId);
      const targetIndex = reordered.findIndex((item) => item.id === targetId);
      if (targetIndex < 0) return;
      reordered.splice(
        targetIndex + (position === "after" ? 1 : 0),
        0,
        movingPart,
      );
      draft.lessonParts = reordered;
    });
  };

  const moveLessonPart = (partId: string, offset: -1 | 1) => {
    const currentIndex = plan.lessonParts.findIndex(
      (item) => item.id === partId,
    );
    const target = plan.lessonParts[currentIndex + offset];
    if (!target) return;
    reorderLessonPart(partId, target.id, offset < 0 ? "before" : "after");
  };

  const closeSubTopicDraft = () => {
    if (subTopicDraft) onSubTopicDraftChange(subTopicDraft.partId, false);
    setSubTopicDraft(null);
  };

  const openSubTopicDraft = (partId: string) => {
    if (subTopicDraft && subTopicDraft.partId !== partId) {
      window.alert("Add or cancel the current sub topic first.");
      return;
    }
    setSubTopicDraft({ partId, name: "", error: "" });
    onSubTopicDraftChange(partId, true);
    window.requestAnimationFrame(() =>
      subTopicEditorRef.current?.querySelector("input")?.focus(),
    );
  };

  const addSubTopic = (part: LessonPlanPart) => {
    if (!subTopicDraft || subTopicDraft.partId !== part.id) return;
    const normalizedName = normalizeName(subTopicDraft.name);
    if (!normalizedName) {
      setSubTopicDraft({
        ...subTopicDraft,
        error: "Enter a sub topic name.",
      });
      window.requestAnimationFrame(() =>
        subTopicEditorRef.current?.querySelector("input")?.focus(),
      );
      return;
    }
    if (
      data.mainTopics.some((mainTopic) =>
        mainTopic.subTopics.some(
          (subTopic) => normalizeName(subTopic.name) === normalizedName,
        ),
      )
    ) {
      setSubTopicDraft({
        ...subTopicDraft,
        error: "A sub topic with this name already exists.",
      });
      window.requestAnimationFrame(() =>
        subTopicEditorRef.current?.querySelector("input")?.focus(),
      );
      return;
    }
    const topic = data.mainTopics.find(
      (mainTopic) => mainTopic.id === part.mainTopicId,
    );
    if (!topic) {
      setSubTopicDraft({
        ...subTopicDraft,
        error: "Choose a main topic first.",
      });
      return;
    }

    const subTopic = {
      id: createId("subtopic"),
      name: displayName(subTopicDraft.name),
    };
    updateData((draft) => {
      const masterTopic = draft.mainTopics.find(
        (mainTopic) => mainTopic.id === topic.id,
      );
      masterTopic?.subTopics.push(subTopic);
    });
    onUpdate((draft) => {
      const lessonPart = draft.lessonParts.find((item) => item.id === part.id);
      if (!lessonPart) return;
      lessonPart.subTopicId = subTopic.id;
      lessonPart.preferredInstructorId = null;
      lessonPart.timetableInstructorId = null;
    });
    onSubTopicDraftChange(part.id, false);
    setSubTopicDraft(null);
    notify(`${topic.name}: ${subTopic.name} added to master data.`);
  };
  const allocated = plan.lessonParts.reduce(
    (total, part) => total + Number(part.lessons || 0),
    0,
  );
  const weekdays = data.settings.weekendTimetablesEnabled
    ? PLANNING_WEEKDAYS
    : PLANNING_WEEKDAYS.filter((day) => day !== "Saturday" && day !== "Sunday");
  const planningStartMonth = periodStart.slice(0, 7);
  const groupsByStartMonth = data.groups
    .filter((group) => group.startMonth <= planningStartMonth)
    .sort(
      (first, second) =>
        first.startMonth.localeCompare(second.startMonth) ||
        first.number.localeCompare(second.number, "en-ZA", { numeric: true }),
    );
  const selectedGroupRecords = groupsByStartMonth.filter((group) =>
    plan.groupIds.includes(group.id),
  );
  const selectedGroups = selectedGroupRecords.map((group) => group.number);
  const programmeMonths = selectedGroupRecords.map((group) => {
    const labels = programmeMonthLabels(
      group.startMonth,
      period,
      data.monthGroupings,
    );
    return `${group.number}: ${labels
      .map(({ month, label }) =>
        period.months.length > 1 ? `${formatMonth(month)} — ${label}` : label,
      )
      .join(", ")}`;
  });
  const selectedTeachingDays = weekdays.filter((day) =>
    plan.teachingWeekdays.includes(day),
  );
  const selectedTeachingDates = [...(plan.teachingDates ?? [])].sort();
  const teachingScheduleSummary = [
    selectedTeachingDays.length > 0
      ? `Recurring: ${selectedTeachingDays.join(", ")}`
      : null,
    selectedTeachingDates.length > 0
      ? `Individual: ${selectedTeachingDates.map(formatDate).join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const selectedTopicRecords = data.mainTopics.filter((topic) =>
    plan.mainTopicIds.includes(topic.id),
  );
  const selectedTopics = selectedTopicRecords.map((topic) => topic.name);
  const usedSubTopicIds = new Set(
    plan.lessonParts.map((part) => part.subTopicId),
  );
  const hasUnusedSubTopics = selectedTopicRecords.some((topic) =>
    topic.subTopics.some((subTopic) => !usedSubTopicIds.has(subTopic.id)),
  );
  const hasBlankLessonPart = plan.lessonParts.some((part) => !part.subTopicId);
  const summaryItems = [
    {
      label: "Groups",
      value:
        selectedGroups.length > 0 ? selectedGroups.join(", ") : "None selected",
    },
    {
      label: "Teaching days",
      value: teachingScheduleSummary || "None selected",
    },
    {
      label: "Programme month",
      value:
        programmeMonths.length > 0
          ? programmeMonths.join(" · ")
          : "Select a group",
    },
    {
      label: "Main topics",
      value:
        selectedTopics.length > 0 ? selectedTopics.join(", ") : "None selected",
    },
    {
      label: "Lesson allocation",
      value: `${allocated} of ${lessonCount} lessons`,
    },
  ];

  const toggleGroup = (groupId: string) => {
    if (
      !plan.groupIds.includes(groupId) &&
      groupIdsAssignedToOtherPlans.has(groupId)
    ) {
      return;
    }

    onUpdate((draft) => {
      const selected = draft.groupIds.includes(groupId);
      draft.groupIds = selected
        ? draft.groupIds.filter((id) => id !== groupId)
        : [...draft.groupIds, groupId];
      if (
        !selected &&
        draft.teachingWeekdays.length === 0 &&
        (draft.teachingDates ?? []).length === 0
      ) {
        const group = data.groups.find((item) => item.id === groupId);
        draft.teachingWeekdays =
          group?.preferredTeachingDays.filter(
            (day) => day !== "Friday" && weekdays.includes(day),
          ) ?? [];
      }
    });
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-leaf-700">
            Group Plan {planIndex + 1}
          </p>
          <h2 className="mt-1 text-xl font-semibold">Monthly details</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={onToggleCollapsed}
            aria-expanded={!isCollapsed}
            aria-controls={`group-plan-${plan.id}-details`}
          >
            {isCollapsed ? (
              <>
                <ChevronsDown size={18} /> Expand
              </>
            ) : (
              <>
                <ChevronsUp size={18} /> Collapse
              </>
            )}
          </Button>
          {!readOnly && (
            <Button
              variant="ghost"
              onClick={onRemove}
              aria-label="Remove group plan"
            >
              <Trash2 size={18} /> Remove
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 rounded-xl border border-ink-950/10 bg-paper p-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryItems.map((item) => (
          <div key={item.label} className="min-w-0">
            <p className="text-sm font-semibold text-ink-600">{item.label}</p>
            <p className="mt-1 break-words font-medium text-ink-950">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <fieldset
        id={`group-plan-${plan.id}-details`}
        hidden={isCollapsed}
        disabled={readOnly}
        className="m-0 min-w-0 border-0 p-0"
      >
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Field
            label="Groups"
            hint="Select several groups to merge their sessions."
            error={groupErrors}
          >
            <div
              tabIndex={groupErrors.length > 0 ? -1 : undefined}
              aria-invalid={groupErrors.length > 0}
              className="flex min-h-11 flex-wrap gap-2 rounded-xl border border-ink-950/15 bg-paper p-2 focus:border-leaf-600 focus:outline-none focus:ring-2 focus:ring-leaf-100 aria-[invalid=true]:border-red-400"
            >
              {groupsByStartMonth.map((group) => (
                <ToggleChip
                  key={group.id}
                  checked={plan.groupIds.includes(group.id)}
                  disabled={
                    !plan.groupIds.includes(group.id) &&
                    groupIdsAssignedToOtherPlans.has(group.id)
                  }
                  onChange={() => toggleGroup(group.id)}
                  title={
                    groupIdsAssignedToOtherPlans.has(group.id)
                      ? "Already selected in another group plan"
                      : undefined
                  }
                >
                  {group.number}
                </ToggleChip>
              ))}
              {data.groups.length === 0 && (
                <span className="px-2 py-1 text-sm text-ink-600">
                  Add groups in Master Data first.
                </span>
              )}
            </div>
          </Field>
          <Field
            label="Teaching days"
            hint="Choose recurring weekdays, individual dates, or both. Friday is reserved for help sessions."
            error={teachingDayErrors}
          >
            <span className="mb-1.5 block text-sm font-medium text-ink-600">
              Recurring weekdays
            </span>
            <div className="flex min-h-11 flex-wrap gap-2 rounded-xl border border-ink-950/15 bg-paper p-2">
              {weekdays.map((day) => (
                <ToggleChip
                  key={day}
                  checked={plan.teachingWeekdays.includes(day)}
                  onChange={() =>
                    onUpdate((draft) => {
                      draft.teachingWeekdays = draft.teachingWeekdays.includes(
                        day,
                      )
                        ? draft.teachingWeekdays.filter((item) => item !== day)
                        : [...draft.teachingWeekdays, day];
                    })
                  }
                >
                  {day}
                </ToggleChip>
              ))}
            </div>
            <span className="mb-1.5 mt-4 block text-sm font-medium text-ink-600">
              Individual teaching dates
            </span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <DatePicker
                value={individualTeachingDate}
                onChange={setIndividualTeachingDate}
                ariaLabel="Individual teaching date"
                min={periodStart}
                max={periodEnd}
                disabledWeekdays={[5]}
                disableWeekends={!data.settings.weekendTimetablesEnabled}
                ariaInvalid={teachingDayErrors.length > 0}
              />
              <Button
                variant="secondary"
                disabled={
                  !individualTeachingDate ||
                  selectedTeachingDates.includes(individualTeachingDate)
                }
                onClick={() => {
                  if (!individualTeachingDate) return;
                  onUpdate((draft) => {
                    draft.teachingDates = [
                      ...new Set([
                        ...(draft.teachingDates ?? []),
                        individualTeachingDate,
                      ]),
                    ].sort();
                  });
                  setIndividualTeachingDate("");
                }}
              >
                <Plus size={18} /> Add Date
              </Button>
            </div>
            {selectedTeachingDates.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedTeachingDates.map((date) => (
                  <span
                    key={date}
                    className="inline-flex items-center gap-2 rounded-full bg-leaf-100 px-3 py-1.5 text-sm font-medium text-leaf-700"
                  >
                    {formatDateWithWeekday(date)}
                    <button
                      type="button"
                      className="rounded-full p-0.5 hover:bg-leaf-200"
                      aria-label={`Remove individual teaching date ${formatDateWithWeekday(date)}`}
                      onClick={() =>
                        onUpdate((draft) => {
                          draft.teachingDates = (
                            draft.teachingDates ?? []
                          ).filter((item) => item !== date);
                        })
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </Field>
        </div>

        <Field
          label="Main topics"
          hint={`Choose ${data.settings.minMainTopics}–${data.settings.maxMainTopics} topics.`}
          error={topicErrors}
        >
          <div
            tabIndex={topicErrors.length > 0 ? -1 : undefined}
            aria-invalid={topicErrors.length > 0}
            className="mt-1 flex min-h-11 flex-wrap gap-2 rounded-xl border border-ink-950/15 bg-paper p-2 focus:border-leaf-600 focus:outline-none focus:ring-2 focus:ring-leaf-100 aria-[invalid=true]:border-red-400"
          >
            {data.mainTopics.map((topic) => (
              <ToggleChip
                key={topic.id}
                checked={plan.mainTopicIds.includes(topic.id)}
                onChange={() =>
                  onUpdate((draft) => {
                    const removing = draft.mainTopicIds.includes(topic.id);
                    draft.mainTopicIds = removing
                      ? draft.mainTopicIds.filter((id) => id !== topic.id)
                      : [...draft.mainTopicIds, topic.id];
                    if (removing) {
                      draft.lessonParts = draft.lessonParts.filter(
                        (part) => part.mainTopicId !== topic.id,
                      );
                    }
                  })
                }
              >
                {topic.name}
              </ToggleChip>
            ))}
          </div>
        </Field>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-ink-950/10 pt-5">
          <div>
            <h3 className="font-semibold">Ordered lesson plan</h3>
            <p
              className={`text-sm ${allocated === lessonCount ? "text-leaf-700" : "text-amber-700"}`}
            >
              {lessonCount} teaching dates · {allocated} lessons allocated ·{" "}
              {lessonCount - allocated} remaining
            </p>
          </div>
          <Button
            variant="secondary"
            disabled={
              plan.mainTopicIds.length === 0 ||
              !hasUnusedSubTopics ||
              hasBlankLessonPart
            }
            aria-invalid={missingLessonPlanErrors.length > 0}
            onClick={() =>
              onUpdate((draft) => {
                draft.lessonParts.push(blankLessonPart());
              })
            }
          >
            <Plus size={18} /> Add Lesson Part
          </Button>
        </div>
        <FieldError messages={missingLessonPlanErrors} />

        <div className="mt-4 space-y-3">
          {plan.lessonParts.map((part, index) => {
            const topic = data.mainTopics.find(
              (item) => item.id === part.mainTopicId,
            );
            const eligibleInstructors = data.instructors.filter(
              (instructor) =>
                instructor.startMonth <= planningStartMonth &&
                instructor.roles.teaching &&
                instructor.teachableSubTopicIds.includes(part.subTopicId),
            );
            const timetableOnlyInstructors = data.instructors.filter(
              (instructor) =>
                instructor.startMonth <= planningStartMonth &&
                instructor.roles.teaching,
            );
            const subTopicErrors = errorsFor(
              [
                "invalid_lesson_topic",
                "invalid_subtopic",
                "duplicate_lesson_subtopic",
              ],
              part.id,
            );
            const subTopicIdsUsedByOtherParts = new Set(
              plan.lessonParts
                .filter((lessonPart) => lessonPart.id !== part.id)
                .map((lessonPart) => lessonPart.subTopicId),
            );
            const lessonErrors = [
              ...errorsFor(["invalid_lesson_count"], part.id),
              ...(index === 0 ? lessonTotalErrors : []),
            ];
            const assignmentClashDiagnostics = diagnostics.filter(
              (item) =>
                item.code === "instructor_clash" &&
                item.lessonPartId === part.id,
            );
            const preferredInstructorErrors = errorsFor(
              ["unknown_instructor"],
              part.id,
            );
            const timetableInstructorErrors = errorsFor(
              [
                "unknown_timetable_instructor",
                "invalid_timetable_instructor",
                "no_teaching_instructor",
              ],
              part.id,
            );
            const hasAssignmentClash = assignmentClashDiagnostics.length > 0;
            const showTimetableInstructor =
              eligibleInstructors.length === 0 ||
              Boolean(part.timetableInstructorId) ||
              timetableInstructorErrors.length > 0;
            return (
              <div
                key={part.id}
                className={`grid gap-3 rounded-xl border-2 bg-paper p-4 md:grid-cols-[3.25rem_minmax(0,1.5fr)_minmax(10rem,0.7fr)_minmax(0,1fr)_auto] md:items-start ${
                  lessonPartDropTarget?.id === part.id
                    ? lessonPartDropTarget.position === "before"
                      ? "border-t-leaf-600 border-x-transparent border-b-transparent"
                      : "border-b-leaf-600 border-x-transparent border-t-transparent"
                    : "border-transparent"
                }`}
                onDragOver={(event) => {
                  if (!draggedLessonPartId || draggedLessonPartId === part.id)
                    return;
                  event.preventDefault();
                  const bounds = event.currentTarget.getBoundingClientRect();
                  setLessonPartDropTarget({
                    id: part.id,
                    position:
                      event.clientY < bounds.top + bounds.height / 2
                        ? "before"
                        : "after",
                  });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (draggedLessonPartId && draggedLessonPartId !== part.id) {
                    const bounds = event.currentTarget.getBoundingClientRect();
                    reorderLessonPart(
                      draggedLessonPartId,
                      part.id,
                      event.clientY < bounds.top + bounds.height / 2
                        ? "before"
                        : "after",
                    );
                  }
                  setDraggedLessonPartId(null);
                  setLessonPartDropTarget(null);
                }}
              >
                <div className="flex items-center gap-0.5 self-start">
                  <button
                    type="button"
                    draggable
                    aria-label={`Drag lesson part ${index + 1}`}
                    title="Drag to reorder"
                    className="flex cursor-grab items-center gap-0.5 rounded-lg p-1 text-sm font-bold text-ink-500 hover:bg-ink-950/5 active:cursor-grabbing"
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", part.id);
                      setDraggedLessonPartId(part.id);
                    }}
                    onDragEnd={() => {
                      setDraggedLessonPartId(null);
                      setLessonPartDropTarget(null);
                    }}
                  >
                    <GripVertical size={17} /> {index + 1}
                  </button>
                  <div className="flex flex-col">
                    <button
                      type="button"
                      disabled={index === 0}
                      aria-label={`Move lesson part ${index + 1} up`}
                      title="Move up"
                      className="rounded p-0.5 text-ink-500 hover:bg-ink-950/5 disabled:cursor-not-allowed disabled:opacity-30"
                      onClick={() => moveLessonPart(part.id, -1)}
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      type="button"
                      disabled={index === plan.lessonParts.length - 1}
                      aria-label={`Move lesson part ${index + 1} down`}
                      title="Move down"
                      className="rounded p-0.5 text-ink-500 hover:bg-ink-950/5 disabled:cursor-not-allowed disabled:opacity-30"
                      onClick={() => moveLessonPart(part.id, 1)}
                    >
                      <ChevronDown size={14} />
                    </button>
                  </div>
                </div>
                <Field label="Sub topic" error={subTopicErrors}>
                  <Select
                    aria-invalid={subTopicErrors.length > 0}
                    value={part.subTopicId}
                    onChange={(event) =>
                      onUpdate((draft) => {
                        const item = draft.lessonParts.find(
                          (lesson) => lesson.id === part.id,
                        );
                        if (item) {
                          const selectedTopic = data.mainTopics.find(
                            (mainTopic) =>
                              plan.mainTopicIds.includes(mainTopic.id) &&
                              mainTopic.subTopics.some(
                                (subTopic) =>
                                  subTopic.id === event.target.value,
                              ),
                          );
                          item.mainTopicId = selectedTopic?.id ?? "";
                          item.subTopicId = event.target.value;
                          item.preferredInstructorId = null;
                          item.timetableInstructorId = null;
                        }
                      })
                    }
                  >
                    <option value="">Choose a Sub Topic</option>
                    {data.mainTopics
                      .filter((mainTopic) =>
                        plan.mainTopicIds.includes(mainTopic.id),
                      )
                      .flatMap((mainTopic) =>
                        mainTopic.subTopics.map((subTopic) => (
                          <option
                            key={subTopic.id}
                            value={subTopic.id}
                            disabled={subTopicIdsUsedByOtherParts.has(
                              subTopic.id,
                            )}
                          >
                            {mainTopic.name}: {subTopic.name}
                          </option>
                        )),
                      )}
                  </Select>
                  <Button
                    variant="ghost"
                    className="mt-1.5 min-h-9 px-2.5"
                    disabled={!part.mainTopicId}
                    onClick={() => openSubTopicDraft(part.id)}
                  >
                    <Plus size={16} /> Add Sub Topic
                  </Button>
                </Field>
                <Field label="Lessons" error={lessonErrors}>
                  <Input
                    type="number"
                    min="1"
                    aria-invalid={lessonErrors.length > 0}
                    value={part.lessons}
                    onChange={(event) =>
                      onUpdate((draft) => {
                        const item = draft.lessonParts.find(
                          (lesson) => lesson.id === part.id,
                        );
                        if (item) item.lessons = Number(event.target.value);
                      })
                    }
                  />
                </Field>
                <div>
                  <Field
                    label="Preferred instructor"
                    hint={`Shows teaching instructors who started by ${formatMonth(planningStartMonth)} and can teach this Sub Topic.`}
                    error={preferredInstructorErrors}
                  >
                    <Select
                      aria-invalid={
                        preferredInstructorErrors.length > 0 ||
                        (!part.timetableInstructorId && hasAssignmentClash)
                      }
                      value={part.preferredInstructorId ?? ""}
                      onChange={(event) =>
                        onUpdate((draft) => {
                          const item = draft.lessonParts.find(
                            (lesson) => lesson.id === part.id,
                          );
                          if (item) {
                            item.preferredInstructorId =
                              event.target.value || null;
                            if (item.preferredInstructorId) {
                              item.timetableInstructorId = null;
                            }
                          }
                        })
                      }
                    >
                      <option value="">Choose balanced valid</option>
                      {eligibleInstructors.map((instructor) => (
                        <option key={instructor.id} value={instructor.id}>
                          {instructor.name} · starts{" "}
                          {formatMonth(instructor.startMonth)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {!part.timetableInstructorId && (
                    <InstructorClashDetails
                      diagnostics={assignmentClashDiagnostics}
                    />
                  )}
                </div>
                <Button
                  variant="ghost"
                  className="md:mt-[1.625rem]"
                  aria-label={`Remove lesson part ${index + 1}`}
                  onClick={() => {
                    if (subTopicDraft?.partId === part.id) {
                      closeSubTopicDraft();
                    }
                    onUpdate((draft) => {
                      draft.lessonParts = draft.lessonParts.filter(
                        (item) => item.id !== part.id,
                      );
                    });
                  }}
                >
                  <Trash2 size={18} />
                </Button>
                {showTimetableInstructor && (
                  <div className="md:col-start-2 md:col-end-5">
                    <Field
                      label="Timetable-only instructor"
                      hint="Assigns this lesson part only. Master data is not changed."
                      error={timetableInstructorErrors}
                    >
                      <Select
                        aria-invalid={
                          timetableInstructorErrors.length > 0 ||
                          hasAssignmentClash
                        }
                        value={part.timetableInstructorId ?? ""}
                        onChange={(event) =>
                          onUpdate((draft) => {
                            const item = draft.lessonParts.find(
                              (lesson) => lesson.id === part.id,
                            );
                            if (!item) return;
                            item.timetableInstructorId =
                              event.target.value || null;
                            if (item.timetableInstructorId) {
                              item.preferredInstructorId = null;
                            }
                          })
                        }
                      >
                        <option value="">Choose an instructor</option>
                        {timetableOnlyInstructors.map((instructor) => (
                          <option key={instructor.id} value={instructor.id}>
                            {instructor.name} · starts{" "}
                            {formatMonth(instructor.startMonth)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <InstructorClashDetails
                      diagnostics={assignmentClashDiagnostics}
                    />
                  </div>
                )}
                {subTopicDraft?.partId === part.id && (
                  <div
                    ref={subTopicEditorRef}
                    className="rounded-xl border border-leaf-200 bg-white p-3 md:col-start-2 md:col-end-6"
                  >
                    <p className="mb-2 text-sm font-semibold text-ink-800">
                      Add a Sub Topic under {topic?.name ?? "the Main Topic"}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        aria-label="New sub topic name"
                        aria-invalid={Boolean(subTopicDraft.error)}
                        value={subTopicDraft.name}
                        placeholder="Sub Topic name"
                        onChange={(event) =>
                          setSubTopicDraft({
                            ...subTopicDraft,
                            name: event.target.value,
                            error: "",
                          })
                        }
                        onKeyDown={(event) => {
                          if (event.key !== "Enter") return;
                          event.preventDefault();
                          addSubTopic(part);
                        }}
                      />
                      <Button onClick={() => addSubTopic(part)}>
                        <Plus size={16} /> Add
                      </Button>
                      <Button variant="secondary" onClick={closeSubTopicDraft}>
                        Cancel
                      </Button>
                    </div>
                    <FieldError
                      messages={
                        subTopicDraft.error ? [subTopicDraft.error] : []
                      }
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
    </Card>
  );
}

function HolidayFlags({
  flags,
  timetable,
  data,
  diagnostics,
  readOnly,
  onUpdate,
}: {
  flags: TimetableFlag[];
  timetable: TimetableDocument;
  data: MasterData;
  diagnostics: TimetableDiagnostic[];
  readOnly: boolean;
  onUpdate: (
    occurrenceIds: string[],
    update: Partial<Pick<TimetableFlag, "decision" | "replacementDate">>,
  ) => void;
}) {
  if (flags.length === 0) return null;

  const holidayGroups = Array.from(
    flags.reduce((groups, flag) => {
      const key = flag.holidayId ?? flag.cause;
      groups.set(key, [...(groups.get(key) ?? []), flag]);
      return groups;
    }, new Map<string, TimetableFlag[]>()),
  ).map(([key, holidayFlags]) => ({
    key,
    holiday: data.holidays.find(
      (holiday) => holiday.id === holidayFlags[0].holidayId,
    ),
    flags: holidayFlags,
  }));

  return (
    <Card className="mt-6 overflow-visible p-6">
      <div id="holiday-flags" className="scroll-mt-24" />
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-amber-100 p-2.5 text-amber-800">
          <AlertTriangle size={22} />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Holiday Flags</h2>
          <p className="text-sm text-ink-600">
            Apply one decision to a whole holiday, then expand it to review or
            override individual sessions.
          </p>
        </div>
      </div>
      <fieldset
        disabled={readOnly}
        className="m-0 mt-5 min-w-0 space-y-4 border-0 p-0"
      >
        {holidayGroups.map(({ key, holiday, flags: holidayFlags }) => {
          const errorsForFlag = (flag: TimetableFlag) =>
            diagnostics.filter(
              (item) =>
                !item.groupPlanId &&
                ((["unresolved_holiday", "missing_replacement"].includes(
                  item.code,
                ) &&
                  item.date === flag.originalDate) ||
                  ([
                    "replacement_outside_period",
                    "friday_teaching",
                    "weekend_disabled",
                    "replacement_on_holiday",
                  ].includes(item.code) &&
                    item.date === flag.replacementDate)),
            );
          const holidayErrors = [
            ...new Set(
              holidayFlags.flatMap((flag) =>
                errorsForFlag(flag).map((item) => item.message),
              ),
            ),
          ];
          const decisions = new Set(holidayFlags.map((flag) => flag.decision));
          const bulkDecision =
            decisions.size === 1 ? holidayFlags[0].decision : "mixed";
          const unresolvedCount = holidayFlags.filter(
            (flag) => flag.decision === "unresolved",
          ).length;
          const rangeLabel = holiday
            ? holiday.startDate === holiday.endDate
              ? formatDate(holiday.startDate)
              : `${formatDate(holiday.startDate)} – ${formatDate(holiday.endDate)}`
            : formatDate(holidayFlags[0].originalDate);

          return (
            <div
              key={key}
              className="rounded-xl border border-amber-200 bg-amber-50 p-4"
            >
              <div className="grid gap-4 md:grid-cols-[1fr_minmax(220px,0.45fr)] md:items-end">
                <div>
                  <span className="text-sm font-bold uppercase text-amber-800">
                    {holiday?.category ?? "Holiday"}
                  </span>
                  <h3 className="mt-1 text-lg font-semibold">
                    {holiday?.name ?? holidayFlags[0].cause}
                  </h3>
                  <p className="mt-1 text-sm text-ink-600">
                    {rangeLabel} · {holidayFlags.length} affected session
                    {holidayFlags.length === 1 ? "" : "s"}
                    {unresolvedCount > 0
                      ? ` · ${unresolvedCount} awaiting a decision`
                      : ""}
                  </p>
                </div>
                <Field
                  label="Apply to all affected sessions"
                  error={holidayErrors}
                >
                  <Select
                    aria-invalid={holidayErrors.length > 0}
                    value={bulkDecision}
                    onChange={(event) => {
                      const decision = event.target
                        .value as TimetableFlag["decision"];
                      onUpdate(
                        holidayFlags.map((flag) => flag.occurrenceId),
                        decision === "moved"
                          ? { decision }
                          : { decision, replacementDate: null },
                      );
                    }}
                  >
                    {bulkDecision === "mixed" && (
                      <option value="mixed" disabled>
                        Mixed decisions
                      </option>
                    )}
                    <option value="unresolved">Needs decision</option>
                    <option value="moved">Move all sessions</option>
                    <option value="skipped">Skip all sessions</option>
                  </Select>
                </Field>
              </div>

              <details
                open={holidayErrors.length > 0 || undefined}
                className="mt-4 border-t border-amber-200 pt-4"
              >
                <summary className="cursor-pointer font-semibold text-amber-900">
                  Review or override individual sessions
                </summary>
                <div className="mt-3 space-y-3">
                  {holidayFlags.map((flag) => {
                    const flagDiagnostics = errorsForFlag(flag);
                    const decisionErrors = flagDiagnostics
                      .filter((item) => item.code === "unresolved_holiday")
                      .map((item) => item.message);
                    const replacementErrors = flagDiagnostics
                      .filter((item) => item.code !== "unresolved_holiday")
                      .map((item) => item.message);
                    return (
                      <div
                        key={flag.occurrenceId}
                        className={`grid gap-4 rounded-xl border border-amber-200 bg-white p-4 md:items-end ${
                          flag.decision === "moved"
                            ? "md:grid-cols-[minmax(220px,1fr)_minmax(220px,0.55fr)_minmax(240px,0.7fr)]"
                            : "md:grid-cols-[minmax(220px,1fr)_minmax(280px,0.7fr)]"
                        }`}
                      >
                        <div>
                          <span className="text-sm font-bold uppercase text-amber-800">
                            {flag.sessionType} session
                          </span>
                          <p className="mt-1 font-semibold">
                            {formatDateWithWeekday(flag.originalDate)}
                          </p>
                        </div>
                        <Field label="Decision" error={decisionErrors}>
                          <Select
                            aria-invalid={decisionErrors.length > 0}
                            value={flag.decision}
                            onChange={(event) =>
                              onUpdate(
                                [flag.occurrenceId],
                                event.target.value === "moved"
                                  ? {
                                      decision: event.target
                                        .value as TimetableFlag["decision"],
                                    }
                                  : {
                                      decision: event.target
                                        .value as TimetableFlag["decision"],
                                      replacementDate: null,
                                    },
                              )
                            }
                          >
                            <option value="unresolved">Needs decision</option>
                            <option value="moved">Move session</option>
                            <option value="skipped">Skip session</option>
                          </Select>
                        </Field>
                        {flag.decision === "moved" && (
                          <Field
                            label="Replacement date"
                            error={replacementErrors}
                          >
                            <DatePicker
                              value={flag.replacementDate ?? ""}
                              onChange={(replacementDate) =>
                                onUpdate([flag.occurrenceId], {
                                  replacementDate,
                                })
                              }
                              ariaLabel={`Replacement date for ${flag.originalDate}`}
                              ariaInvalid={replacementErrors.length > 0}
                              disableWeekends={
                                !data.settings.weekendTimetablesEnabled
                              }
                              min={timetable.period.startDate}
                            />
                          </Field>
                        )}
                      </div>
                    );
                  })}
                </div>
              </details>
            </div>
          );
        })}
      </fieldset>
    </Card>
  );
}

function Diagnostics({
  diagnostics,
}: {
  diagnostics: TimetableDocument["diagnostics"];
}) {
  if (diagnostics.length === 0) return null;
  const uniqueDiagnostics = diagnostics.filter(
    (item, index, items) =>
      items.findIndex((candidate) => candidate.message === item.message) ===
      index,
  );
  return (
    <Card className="mt-6 border-red-200 p-6">
      <div id="timetable-diagnostics" className="scroll-mt-24" />
      <div className="flex items-center gap-3 text-red-800">
        <AlertTriangle size={22} />
        <h2 className="text-xl font-semibold">
          {uniqueDiagnostics.length} Issue
          {uniqueDiagnostics.length === 1 ? "" : "s"} to Fix
        </h2>
      </div>
      <ul className="mt-4 space-y-2">
        {uniqueDiagnostics.map((item) => (
          <li
            key={item.id}
            className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          >
            {item.code === "instructor_clash" ? (
              <ClashDetail diagnostic={item} />
            ) : (
              item.message
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function InstructorClashDetails({
  diagnostics,
}: {
  diagnostics: TimetableDiagnostic[];
}) {
  const uniqueDiagnostics = diagnostics.filter(
    (item, index, items) =>
      items.findIndex((candidate) => candidate.message === item.message) ===
      index,
  );
  if (uniqueDiagnostics.length === 0) return null;
  return (
    <details className="mt-2 rounded-lg border border-red-200 bg-red-50 text-red-800">
      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
        Clash · {uniqueDiagnostics.length} date
        {uniqueDiagnostics.length === 1 ? "" : "s"} · View details
      </summary>
      <div className="space-y-2 border-t border-red-200 p-2">
        {uniqueDiagnostics.map((diagnostic) => (
          <div key={diagnostic.id} className="rounded-md bg-white p-2.5">
            <ClashDetail diagnostic={diagnostic} />
          </div>
        ))}
      </div>
    </details>
  );
}

function ClashDetail({ diagnostic }: { diagnostic: TimetableDiagnostic }) {
  return (
    <div>
      <p className="font-semibold">
        Clash · {formatDateWithWeekday(diagnostic.date ?? "")}
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {diagnostic.clashItems && diagnostic.clashItems.length > 0 ? (
          diagnostic.clashItems.map((item) => (
            <div
              key={`${item.groupPlanNumber ?? "help"}-${item.topicLabel}`}
              className="rounded-md border border-red-100 bg-red-50/60 px-2.5 py-2"
            >
              <span className="block font-semibold">
                {item.groupPlanNumber === null
                  ? "Help Session"
                  : `Group Plan ${item.groupPlanNumber}`}
              </span>
              <span className="mt-0.5 block font-normal">
                {item.groupPlanNumber === null
                  ? "Required instructor coverage"
                  : item.topicLabel}
              </span>
            </div>
          ))
        ) : (
          <span>{diagnostic.message}</span>
        )}
      </div>
    </div>
  );
}

function groupNumbers(groupIds: string[], data: MasterData): string {
  const selected = new Set(groupIds);
  const knownGroups = data.groups
    .filter((group) => selected.has(group.id))
    .sort(
      (first, second) =>
        first.startMonth.localeCompare(second.startMonth) ||
        first.number.localeCompare(second.number, "en-ZA", { numeric: true }),
    );
  const knownIds = new Set(knownGroups.map((group) => group.id));
  return [
    ...knownGroups.map((group) => group.number),
    ...groupIds.filter((groupId) => !knownIds.has(groupId)),
  ].join(", ");
}

function sessionTimeLabel(
  session: Pick<TimetableSession, "startTime" | "endTime" | "timezone">,
): string {
  return `${session.startTime}–${session.endTime} · ${session.timezone}`;
}

function instructorUnavailableOnDate(
  instructor: MasterData["instructors"][number],
  date: string,
): boolean {
  return (
    instructor.startMonth > date.slice(0, 7) ||
    instructor.unavailableWeekdays.includes(weekdayForDate(date)) ||
    instructor.unavailableRanges.some(
      (range) => range.startDate <= date && range.endDate >= date,
    )
  );
}

function eligibleReplacementInstructors(
  session: TimetableSession | undefined,
  currentInstructorId: string,
  sessions: TimetableSession[],
  data: MasterData,
) {
  if (!session) return [];
  const busyInstructorIds = new Set(
    sessions
      .filter((item) => item.id !== session.id && item.date === session.date)
      .flatMap((item) =>
        item.type === "teaching" ? [item.instructorId] : item.instructorIds,
      ),
  );
  return data.instructors
    .filter(
      (instructor) =>
        instructor.id !== currentInstructorId &&
        !(
          session.type === "help" &&
          session.instructorIds.includes(instructor.id)
        ) &&
        (session.type === "teaching"
          ? instructor.roles.teaching &&
            instructor.teachingRateCents !== null &&
            instructor.teachableSubTopicIds.includes(session.subTopicId)
          : instructor.roles.help && instructor.helpRateCents !== null) &&
        !instructorUnavailableOnDate(instructor, session.date) &&
        !busyInstructorIds.has(instructor.id),
    )
    .sort((first, second) => first.name.localeCompare(second.name));
}

type PlanningWeek = [string, string[]];

function sessionsByPlanningWeek(
  sessions: TimetableSession[],
  weeks: PlanningWeek[],
) {
  const sessionsByDate = new Map<string, TimetableSession[]>();
  sessions.forEach((session) => {
    sessionsByDate.set(session.date, [
      ...(sessionsByDate.get(session.date) ?? []),
      session,
    ]);
  });
  return weeks
    .map(([weekStart, dates], index) => ({
      weekStart,
      weekNumber: index + 1,
      sessions: dates.flatMap((date) => sessionsByDate.get(date) ?? []),
    }))
    .filter((week) => week.sessions.length > 0);
}

function SessionTypeChip({ type }: { type: TimetableSession["type"] }) {
  return (
    <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold text-white">
      {type === "teaching" ? "Teaching Session" : "Help Session"}
    </span>
  );
}

function GeneratedResult({
  revision,
  data,
  timetable,
  onDownload,
  onReplaceInstructor,
}: {
  revision: TimetableDocument["revisions"][number];
  data: MasterData;
  timetable: TimetableDocument;
  onDownload: () => void;
  onReplaceInstructor: (
    sessionId: string,
    currentInstructorId: string,
    replacementInstructorId: string,
  ) => boolean;
}) {
  const [instructorSummariesCollapsed, setInstructorSummariesCollapsed] =
    useState(true);
  const [groupSummariesCollapsed, setGroupSummariesCollapsed] = useState(true);
  const [instructorSummaryExpansionKey, setInstructorSummaryExpansionKey] =
    useState(0);
  const [groupSummaryExpansionKey, setGroupSummaryExpansionKey] = useState(0);
  useEffect(() => {
    setInstructorSummariesCollapsed(true);
    setGroupSummariesCollapsed(true);
    setInstructorSummaryExpansionKey((current) => current + 1);
    setGroupSummaryExpansionKey((current) => current + 1);
  }, [timetable.status]);
  const sessionsByDate = new Map<string, typeof revision.sessions>();
  revision.sessions.forEach((session) => {
    sessionsByDate.set(session.date, [
      ...(sessionsByDate.get(session.date) ?? []),
      session,
    ]);
  });
  const allocationByInstructor = new Map<
    string,
    {
      teachingSessionCount: number;
      teachingEarningsCents: number;
      helpSessionCount: number;
      helpEarningsCents: number;
      sessions: TimetableSession[];
    }
  >();
  revision.sessions.forEach((session) => {
    const allocations =
      session.type === "teaching"
        ? [{ id: session.instructorId, rateCents: session.rateCents }]
        : session.instructors;
    allocations.forEach((allocation) => {
      const current = allocationByInstructor.get(allocation.id) ?? {
        teachingSessionCount: 0,
        teachingEarningsCents: 0,
        helpSessionCount: 0,
        helpEarningsCents: 0,
        sessions: [],
      };
      allocationByInstructor.set(allocation.id, {
        ...current,
        sessions: [...current.sessions, session],
        ...(session.type === "teaching"
          ? {
              teachingSessionCount: current.teachingSessionCount + 1,
              teachingEarningsCents:
                current.teachingEarningsCents + allocation.rateCents,
            }
          : {
              helpSessionCount: current.helpSessionCount + 1,
              helpEarningsCents:
                current.helpEarningsCents + allocation.rateCents,
            }),
      });
    });
  });
  const fairnessEligibleInstructorIds = new Set(
    revision.fairnessEligibleInstructorIds ?? allocationByInstructor.keys(),
  );
  const instructorAllocations = data.instructors
    .filter((instructor) => fairnessEligibleInstructorIds.has(instructor.id))
    .map((instructor) => ({
      instructor,
      ...(allocationByInstructor.get(instructor.id) ?? {
        teachingSessionCount: 0,
        teachingEarningsCents: 0,
        helpSessionCount: 0,
        helpEarningsCents: 0,
        sessions: [],
      }),
    }))
    .sort((first, second) =>
      first.instructor.name.localeCompare(second.instructor.name),
    );
  const plannedGroupIds = new Set(
    timetable.groupPlans.flatMap((plan) => plan.groupIds),
  );
  const groupTimetables = data.groups
    .filter((group) => plannedGroupIds.has(group.id))
    .sort(
      (first, second) =>
        first.startMonth.localeCompare(second.startMonth) ||
        first.number.localeCompare(second.number, "en-ZA", { numeric: true }),
    )
    .map((group) => ({
      group,
      sessions: revision.sessions.filter((session) =>
        session.groupIds.includes(group.id),
      ),
    }));
  const weekDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  const weeksByStart = new Map<string, string[]>();
  enumerateDates(timetable.period.startDate, timetable.period.endDate)
    .filter((date) => {
      if (data.settings.weekendTimetablesEnabled) return true;
      const weekday = weekdayForDate(date);
      return weekday !== "Saturday" && weekday !== "Sunday";
    })
    .forEach((date) => {
      const weekdayIndex = weekDays.indexOf(weekdayForDate(date));
      const weekStart = addDays(date, -weekdayIndex);
      weeksByStart.set(weekStart, [
        ...(weeksByStart.get(weekStart) ?? []),
        date,
      ]);
    });
  const weeks = [...weeksByStart.entries()];
  return (
    <div id="generated-timetable" className="mt-6 scroll-mt-24">
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
              <CalendarCheck size={22} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">
                {timetable.status === "published"
                  ? "Published Timetable"
                  : "Generated Timetable"}
              </h2>
              <p className="text-sm text-ink-600">
                Revision {revision.revisionNumber} · {revision.sessions.length}{" "}
                sessions
                {data.settings.showInstructorPayInTimetable && (
                  <>
                    {" "}
                    · {formatCurrency(revision.totalCostCents)} of{" "}
                    {formatCurrency(timetable.budgetCents)}
                  </>
                )}
              </p>
            </div>
          </div>
          <Button variant="secondary" onClick={onDownload}>
            <Download size={18} /> Download JSON
          </Button>
        </div>
        <Notice tone="success">
          {timetable.status === "published"
            ? "This timetable is published. Planning inputs are locked; instructor substitutions remain available and are always audited."
            : "All hard rules passed: no holiday sessions, unavailable instructors, double bookings, missing help coverage or budget overrun were found. Instructor workload and earnings were balanced across eligible staff."}
        </Notice>
        {timetable.status === "published" && (
          <PublishedAuditHistory audits={timetable.audits} />
        )}
        <div className="mt-5 rounded-2xl border border-ink-950/10 bg-paper p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">Instructor timetable summaries</h3>
              <p className="mt-1 text-sm text-ink-600">
                Review each instructor's generated sessions, workload, and pay
                distribution.
              </p>
            </div>
            <Button
              variant="secondary"
              aria-expanded={!instructorSummariesCollapsed}
              aria-controls="instructor-timetable-summaries"
              onClick={() => {
                if (instructorSummariesCollapsed) {
                  setInstructorSummaryExpansionKey((current) => current + 1);
                  setInstructorSummariesCollapsed(false);
                } else {
                  setInstructorSummariesCollapsed(true);
                }
              }}
            >
              {instructorSummariesCollapsed ? (
                <>
                  <ChevronsDown size={18} /> Expand All
                </>
              ) : (
                <>
                  <ChevronsUp size={18} /> Collapse All
                </>
              )}
            </Button>
          </div>
          <div
            id="instructor-timetable-summaries"
            hidden={instructorSummariesCollapsed}
            className="mt-3 space-y-4"
          >
            {instructorAllocations.map(
              ({
                instructor,
                teachingSessionCount,
                teachingEarningsCents,
                helpSessionCount,
                helpEarningsCents,
                sessions,
              }) => (
                <InstructorTimetableSummary
                  key={`${instructor.id}-${instructorSummaryExpansionKey}`}
                  summaryId={`instructor-summary-${instructor.id}`}
                  instructorName={instructor.name}
                  teachingSessionCount={teachingSessionCount}
                  teachingEarningsCents={teachingEarningsCents}
                  helpSessionCount={helpSessionCount}
                  helpEarningsCents={helpEarningsCents}
                  sessions={sessions}
                  data={data}
                  weeks={weeks}
                  showPayAmounts={data.settings.showInstructorPayInTimetable}
                />
              ),
            )}
          </div>
        </div>
        <div className="mt-5 rounded-2xl border border-ink-950/10 bg-paper p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">Group timetable summaries</h3>
              <p className="mt-1 text-sm text-ink-600">
                Review the generated timetable from each group's student point
                of view.
              </p>
            </div>
            <Button
              variant="secondary"
              aria-expanded={!groupSummariesCollapsed}
              aria-controls="group-timetable-summaries"
              onClick={() => {
                if (groupSummariesCollapsed) {
                  setGroupSummaryExpansionKey((current) => current + 1);
                  setGroupSummariesCollapsed(false);
                } else {
                  setGroupSummariesCollapsed(true);
                }
              }}
            >
              {groupSummariesCollapsed ? (
                <>
                  <ChevronsDown size={18} /> Expand All
                </>
              ) : (
                <>
                  <ChevronsUp size={18} /> Collapse All
                </>
              )}
            </Button>
          </div>
          <div
            id="group-timetable-summaries"
            hidden={groupSummariesCollapsed}
            className="mt-3 space-y-4"
          >
            {groupTimetables.map(({ group, sessions }) => (
              <GroupTimetableSummary
                key={`${group.id}-${groupSummaryExpansionKey}`}
                summaryId={`group-summary-${group.id}`}
                groupNumber={group.number}
                sessions={sessions}
                weeks={weeks}
              />
            ))}
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-[rgb(22,101,52)]" />
            Teaching session
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm bg-[rgb(146,64,14)]" />
            Help session
          </span>
        </div>
        <div className="mt-5 space-y-5">
          {weeks.map(([weekStart, dates], weekIndex) => (
            <section
              key={weekStart}
              className="overflow-hidden rounded-2xl border border-ink-950/15"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 bg-ink-950 px-4 py-3 text-white">
                <h3 className="font-semibold">Week {weekIndex + 1}</h3>
                <span className="text-sm text-white/70">
                  Week of {formatDateWithWeekday(weekStart)}
                </span>
              </div>
              <div className="divide-y divide-ink-950/10">
                {dates.map((date) => {
                  const sessions = sessionsByDate.get(date) ?? [];
                  const holiday = data.holidays.find(
                    (item) => item.startDate <= date && item.endDate >= date,
                  );
                  return (
                    <div
                      key={date}
                      className={`grid gap-3 px-4 py-4 md:grid-cols-[190px_1fr] ${holiday ? "bg-red-50/50" : "bg-white"}`}
                    >
                      <div>
                        <strong className="block">
                          {formatDateWithWeekday(date)}
                        </strong>
                        {holiday && (
                          <span className="mt-2 inline-flex rounded-full border border-red-200 bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">
                            {holiday.category}
                          </span>
                        )}
                      </div>
                      <div className="space-y-2">
                        {holiday && (
                          <div className="rounded-lg border border-red-200 bg-red-100 px-3 py-2 text-sm text-red-900">
                            <strong>{holiday.name}</strong>
                            <span className="ml-1">
                              — no sessions are scheduled on this holiday.
                            </span>
                          </div>
                        )}
                        {sessions.map((session) => (
                          <div
                            key={session.id}
                            className={`rounded-lg p-3 text-sm text-white ${session.type === "teaching" ? "bg-[rgb(22,101,52)]" : "bg-[rgb(146,64,14)]"}`}
                          >
                            {session.type === "teaching" ? (
                              <>
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <strong>
                                    {groupNumbers(session.groupIds, data)}
                                  </strong>
                                  <SessionTypeChip type={session.type} />
                                </div>
                                <span className="mt-1 block text-white/85">
                                  {sessionTimeLabel(session)}
                                </span>
                                <span className="mt-1 block text-white/85">
                                  {session.mainTopicName}:{" "}
                                  {session.subTopicName} ·{" "}
                                  {session.instructorName}
                                </span>
                                {timetable.status === "published" && (
                                  <PublishedInstructorReplacement
                                    session={session}
                                    sessions={revision.sessions}
                                    data={data}
                                    onReplace={onReplaceInstructor}
                                  />
                                )}
                              </>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <strong>
                                    {groupNumbers(session.groupIds, data)}
                                  </strong>
                                  <SessionTypeChip type={session.type} />
                                </div>
                                <span className="mt-1 block text-white/85">
                                  {sessionTimeLabel(session)}
                                </span>
                                <span className="mt-1 block text-white/85">
                                  Instructors:{" "}
                                  {session.instructors
                                    .map((item) => item.name)
                                    .join(", ")}
                                </span>
                                {timetable.status === "published" && (
                                  <PublishedHelpInstructorReplacement
                                    session={session}
                                    sessions={revision.sessions}
                                    data={data}
                                    onReplace={onReplaceInstructor}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        ))}
                        {sessions.length === 0 && !holiday && (
                          <p className="py-2 text-sm text-ink-400">
                            No scheduled sessions.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </Card>
    </div>
  );
}

function PublishedInstructorReplacement({
  session,
  sessions,
  data,
  onReplace,
}: {
  session: TeachingSession;
  sessions: TimetableSession[];
  data: MasterData;
  onReplace: (
    sessionId: string,
    currentInstructorId: string,
    replacementInstructorId: string,
  ) => boolean;
}) {
  const [replacementInstructorId, setReplacementInstructorId] = useState("");
  const eligibleInstructors = eligibleReplacementInstructors(
    session,
    session.instructorId,
    sessions,
    data,
  );

  return (
    <details className="mt-3 rounded-lg bg-white/10 p-2.5">
      <summary className="cursor-pointer font-semibold">
        Assign another instructor
      </summary>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <Select
          className="text-ink-950"
          aria-label={`Replacement instructor for ${session.mainTopicName}: ${session.subTopicName} on ${session.date}`}
          value={replacementInstructorId}
          onChange={(event) => setReplacementInstructorId(event.target.value)}
        >
          <option value="">Choose an available instructor</option>
          {eligibleInstructors.map((instructor) => (
            <option key={instructor.id} value={instructor.id}>
              {instructor.name}
            </option>
          ))}
        </Select>
        <Button
          variant="secondary"
          disabled={!replacementInstructorId}
          onClick={() => {
            if (
              onReplace(
                session.id,
                session.instructorId,
                replacementInstructorId,
              )
            ) {
              setReplacementInstructorId("");
            }
          }}
        >
          Save replacement
        </Button>
      </div>
      {eligibleInstructors.length === 0 && (
        <p className="mt-2 text-sm text-white/85">
          No other qualified instructor is available for this session.
        </p>
      )}
    </details>
  );
}

function PublishedHelpInstructorReplacement({
  session,
  sessions,
  data,
  onReplace,
}: {
  session: HelpSession;
  sessions: TimetableSession[];
  data: MasterData;
  onReplace: (
    sessionId: string,
    currentInstructorId: string,
    replacementInstructorId: string,
  ) => boolean;
}) {
  const [currentInstructorId, setCurrentInstructorId] = useState("");
  const [replacementInstructorId, setReplacementInstructorId] = useState("");
  const eligibleInstructors = eligibleReplacementInstructors(
    session,
    currentInstructorId,
    sessions,
    data,
  );

  return (
    <details className="mt-3 rounded-lg bg-white/10 p-2.5">
      <summary className="cursor-pointer font-semibold">
        Assign another instructor
      </summary>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Select
          className="text-ink-950"
          aria-label={`Help instructor to replace on ${session.date}`}
          value={currentInstructorId}
          onChange={(event) => {
            setCurrentInstructorId(event.target.value);
            setReplacementInstructorId("");
          }}
        >
          <option value="">Choose instructor to replace</option>
          {session.instructors.map((instructor) => (
            <option key={instructor.id} value={instructor.id}>
              {instructor.name}
            </option>
          ))}
        </Select>
        <Select
          className="text-ink-950"
          aria-label={`Replacement help instructor on ${session.date}`}
          disabled={!currentInstructorId}
          value={replacementInstructorId}
          onChange={(event) => setReplacementInstructorId(event.target.value)}
        >
          <option value="">Choose an available replacement</option>
          {eligibleInstructors.map((instructor) => (
            <option key={instructor.id} value={instructor.id}>
              {instructor.name}
            </option>
          ))}
        </Select>
      </div>
      <Button
        variant="secondary"
        className="mt-2"
        disabled={!currentInstructorId || !replacementInstructorId}
        onClick={() => {
          if (
            onReplace(session.id, currentInstructorId, replacementInstructorId)
          ) {
            setCurrentInstructorId("");
            setReplacementInstructorId("");
          }
        }}
      >
        Save replacement
      </Button>
      {currentInstructorId && eligibleInstructors.length === 0 && (
        <p className="mt-2 text-sm text-white/85">
          No other help instructor is available for this session.
        </p>
      )}
    </details>
  );
}

function PublishedAuditHistory({
  audits,
}: {
  audits: TimetableDocument["audits"];
}) {
  const publishedAudits = [...audits]
    .filter(
      (audit) =>
        audit.action === "published" || audit.action === "instructor_replaced",
    )
    .reverse();

  return (
    <section className="mt-5 rounded-2xl border border-leaf-200 bg-leaf-50 p-5">
      <div>
        <h3 className="font-semibold">Published change history</h3>
        <p className="mt-1 text-sm text-ink-600">
          Publication and instructor changes are always audited.
        </p>
      </div>
      <ol className="mt-4 space-y-3">
        {publishedAudits.map((audit) => (
          <li
            key={audit.id}
            className="rounded-xl border border-leaf-200 bg-white px-4 py-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm">
                {audit.action === "published"
                  ? "Timetable published"
                  : "Instructor changed"}
              </strong>
              <time className="text-sm text-ink-600" dateTime={audit.timestamp}>
                {new Date(audit.timestamp).toLocaleString("en-ZA", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </time>
            </div>
            <p className="mt-1 text-sm text-ink-800">{audit.summary}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function InstructorTimetableSummary({
  summaryId,
  instructorName,
  teachingSessionCount,
  teachingEarningsCents,
  helpSessionCount,
  helpEarningsCents,
  sessions,
  data,
  weeks,
  showPayAmounts,
}: {
  summaryId: string;
  instructorName: string;
  teachingSessionCount: number;
  teachingEarningsCents: number;
  helpSessionCount: number;
  helpEarningsCents: number;
  sessions: TimetableSession[];
  data: MasterData;
  weeks: PlanningWeek[];
  showPayAmounts: boolean;
}) {
  const [collapsed, setCollapsed] = useState(true);
  const sessionWeeks = sessionsByPlanningWeek(sessions, weeks);
  const totalSessionCount = teachingSessionCount + helpSessionCount;
  const totalEarningsCents = teachingEarningsCents + helpEarningsCents;

  return (
    <section className="overflow-hidden rounded-2xl border border-ink-950/15 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 bg-paper px-5 py-4">
        <div>
          <h4 className="text-lg font-semibold">{instructorName}</h4>
          <p className="mt-1 text-sm text-ink-600">
            {totalSessionCount} session{totalSessionCount === 1 ? "" : "s"}
            {showPayAmounts && (
              <> · {formatCurrency(totalEarningsCents)} total pay</>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-green-50 px-3 py-1.5 text-[rgb(22,101,52)]">
              Teaching: {teachingSessionCount}
              {showPayAmounts && (
                <> · {formatCurrency(teachingEarningsCents)}</>
              )}
            </span>
            <span className="rounded-full bg-orange-50 px-3 py-1.5 text-[rgb(146,64,14)]">
              Help: {helpSessionCount}
              {showPayAmounts && <> · {formatCurrency(helpEarningsCents)}</>}
            </span>
          </div>
          <Button
            variant="secondary"
            aria-expanded={!collapsed}
            aria-controls={summaryId}
            onClick={() => setCollapsed((current) => !current)}
          >
            {collapsed ? (
              <>
                <ChevronsDown size={18} /> Expand
              </>
            ) : (
              <>
                <ChevronsUp size={18} /> Collapse
              </>
            )}
          </Button>
        </div>
      </div>
      <div
        id={summaryId}
        hidden={collapsed}
        className="border-t border-ink-950/10 p-5"
      >
        {sessions.length === 0 ? (
          <p className="text-sm text-ink-400">No sessions allocated.</p>
        ) : (
          <div className="space-y-4">
            {sessionWeeks.map((week) => (
              <section
                key={week.weekStart}
                className="overflow-hidden rounded-xl border border-ink-950/15"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-ink-950 px-4 py-2.5 text-white">
                  <h5 className="font-semibold">Week {week.weekNumber}</h5>
                  <span className="text-sm text-white/70">
                    Week of {formatDateWithWeekday(week.weekStart)}
                  </span>
                </div>
                <div className="space-y-3 p-3">
                  {week.sessions.map((session) => {
                    const sessionGroupNumbers = groupNumbers(
                      session.groupIds,
                      data,
                    );
                    return (
                      <article
                        key={session.id}
                        className={`rounded-xl px-4 py-3 text-white ${
                          session.type === "teaching"
                            ? "bg-[rgb(22,101,52)]"
                            : "bg-[rgb(146,64,14)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <strong className="block">
                              {formatDateWithWeekday(session.date)}
                            </strong>
                            <span className="mt-1 block text-sm text-white/85">
                              {sessionTimeLabel(session)}
                            </span>
                          </div>
                          <SessionTypeChip type={session.type} />
                        </div>
                        {session.type === "teaching" ? (
                          <p className="mt-3 text-sm text-white/85">
                            <strong className="text-white">
                              {sessionGroupNumbers}
                            </strong>{" "}
                            · {session.mainTopicName}: {session.subTopicName}
                          </p>
                        ) : (
                          <p className="mt-3 text-sm text-white/85">
                            <strong className="text-white">
                              {sessionGroupNumbers}
                            </strong>
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function GroupTimetableSummary({
  summaryId,
  groupNumber,
  sessions,
  weeks,
}: {
  summaryId: string;
  groupNumber: string;
  sessions: TimetableSession[];
  weeks: PlanningWeek[];
}) {
  const [collapsed, setCollapsed] = useState(true);
  const sessionWeeks = sessionsByPlanningWeek(sessions, weeks);
  const teachingSessionCount = sessions.filter(
    (session) => session.type === "teaching",
  ).length;
  const helpSessionCount = sessions.length - teachingSessionCount;

  return (
    <section className="overflow-hidden rounded-2xl border border-ink-950/15 bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 bg-paper px-5 py-4">
        <div>
          <h4 className="text-lg font-semibold">{groupNumber}</h4>
          <p className="mt-1 text-sm text-ink-600">
            {sessions.length} session{sessions.length === 1 ? "" : "s"} in this
            timetable
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-green-50 px-3 py-1.5 text-[rgb(22,101,52)]">
              Teaching: {teachingSessionCount}
            </span>
            <span className="rounded-full bg-orange-50 px-3 py-1.5 text-[rgb(146,64,14)]">
              Help: {helpSessionCount}
            </span>
          </div>
          <Button
            variant="secondary"
            aria-expanded={!collapsed}
            aria-controls={summaryId}
            onClick={() => setCollapsed((current) => !current)}
          >
            {collapsed ? (
              <>
                <ChevronsDown size={18} /> Expand
              </>
            ) : (
              <>
                <ChevronsUp size={18} /> Collapse
              </>
            )}
          </Button>
        </div>
      </div>
      <div
        id={summaryId}
        hidden={collapsed}
        className="border-t border-ink-950/10 p-5"
      >
        {sessions.length === 0 ? (
          <p className="text-sm text-ink-400">No sessions scheduled.</p>
        ) : (
          <div className="space-y-4">
            {sessionWeeks.map((week) => (
              <section
                key={week.weekStart}
                className="overflow-hidden rounded-xl border border-ink-950/15"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 bg-ink-950 px-4 py-2.5 text-white">
                  <h5 className="font-semibold">Week {week.weekNumber}</h5>
                  <span className="text-sm text-white/70">
                    Week of {formatDateWithWeekday(week.weekStart)}
                  </span>
                </div>
                <div className="space-y-3 p-3">
                  {week.sessions.map((session) => (
                    <article
                      key={session.id}
                      className={`rounded-xl px-4 py-3 text-white ${
                        session.type === "teaching"
                          ? "bg-[rgb(22,101,52)]"
                          : "bg-[rgb(146,64,14)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <strong className="block">
                            {formatDateWithWeekday(session.date)}
                          </strong>
                          <span className="mt-1 block text-sm text-white/85">
                            {sessionTimeLabel(session)}
                          </span>
                        </div>
                        <SessionTypeChip type={session.type} />
                      </div>
                      {session.type === "teaching" ? (
                        <p className="mt-3 text-sm text-white/85">
                          <strong className="text-white">
                            {session.mainTopicName}: {session.subTopicName}
                          </strong>{" "}
                          · Instructor: {session.instructorName}
                        </p>
                      ) : (
                        <p className="mt-3 text-sm text-white/85">
                          <strong className="text-white">Instructors:</strong>{" "}
                          {session.instructors
                            .map((item) => item.name)
                            .join(", ")}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
