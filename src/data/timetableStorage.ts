import type {
  PlanningPeriod,
  TimetableAuditEntry,
  TimetableDocument,
} from "../types";

export const TIMETABLE_KEY_PREFIX = "timetable_";

export function timetableStorageKey(period: PlanningPeriod): string {
  return `${TIMETABLE_KEY_PREFIX}${period.key}`;
}

function audit(
  action: TimetableAuditEntry["action"],
  summary: string,
): TimetableAuditEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    action,
    summary,
  };
}

export function createTimetableDocument(
  period: PlanningPeriod,
): TimetableDocument {
  const now = new Date().toISOString();
  return {
    documentType: "timetable",
    schemaVersion: 1,
    storageKey: timetableStorageKey(period),
    period,
    status: "draft",
    budgetCents: 0,
    groupPlans: [],
    flags: [],
    diagnostics: [],
    revisions: [],
    currentRevisionId: null,
    audits: [audit("created", `Created draft for ${period.label}.`)],
    metadata: { createdAt: now, updatedAt: now },
  };
}

export function loadTimetable(
  period: PlanningPeriod,
): TimetableDocument | null {
  const raw = localStorage.getItem(timetableStorageKey(period));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as TimetableDocument;
    if (
      parsed.documentType !== "timetable" ||
      parsed.schemaVersion !== 1 ||
      parsed.period?.key !== period.key ||
      !["draft", "generated", "published"].includes(parsed.status) ||
      !Array.isArray(parsed.groupPlans) ||
      !Array.isArray(parsed.flags) ||
      !Array.isArray(parsed.diagnostics) ||
      !Array.isArray(parsed.revisions) ||
      !Array.isArray(parsed.audits)
    ) {
      throw new Error("Unexpected timetable structure.");
    }
    const fallbackGroupIds = [
      ...new Set(parsed.groupPlans.flatMap((plan) => plan.groupIds)),
    ];
    return {
      ...parsed,
      groupPlans: parsed.groupPlans.map((plan) => ({
        ...plan,
        teachingDates: Array.isArray(plan.teachingDates)
          ? plan.teachingDates
          : [],
        lessonParts: plan.lessonParts.map((part) => ({
          ...part,
          timetableInstructorId: part.timetableInstructorId ?? null,
        })),
      })),
      revisions: parsed.revisions.map((revision) => ({
        ...revision,
        sessions: revision.sessions.map((session) =>
          session.type === "help"
            ? {
                ...session,
                groupIds: Array.isArray(session.groupIds)
                  ? session.groupIds
                  : fallbackGroupIds,
              }
            : session,
        ),
      })),
    };
  } catch {
    throw new Error(
      `The saved ${timetableStorageKey(period)} document is not valid.`,
    );
  }
}

export function saveTimetable(
  document: TimetableDocument,
  action: TimetableAuditEntry["action"],
  summary: string,
  recordAudit = true,
): TimetableDocument {
  const saved: TimetableDocument = {
    ...document,
    storageKey: timetableStorageKey(document.period),
    metadata: { ...document.metadata, updatedAt: new Date().toISOString() },
    audits: recordAudit
      ? [...document.audits, audit(action, summary)]
      : document.audits,
  };
  localStorage.setItem(saved.storageKey, JSON.stringify(saved));
  return saved;
}

export function clearTimetable(period: PlanningPeriod): TimetableDocument {
  localStorage.removeItem(timetableStorageKey(period));
  return createTimetableDocument(period);
}

export function downloadTimetable(timetable: TimetableDocument): void {
  const blob = new Blob([JSON.stringify(timetable, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${timetable.storageKey}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
