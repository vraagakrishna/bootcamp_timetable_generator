export const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export const DEFAULT_SESSION_TIMEZONE = "Africa/Johannesburg";

export const HOLIDAY_CATEGORIES = [
  "Public holiday",
  "Festive holiday",
  "Custom",
] as const;

export type HolidayCategory = (typeof HOLIDAY_CATEGORIES)[number];

export interface SubTopic {
  id: string;
  name: string;
}

export interface MainTopic {
  id: string;
  name: string;
  subTopics: SubTopic[];
}

export interface UnavailableRange {
  id: string;
  startDate: string;
  endDate: string;
}

export interface Instructor {
  id: string;
  name: string;
  startMonth: string;
  roles: {
    teaching: boolean;
    help: boolean;
  };
  teachingRateCents: number | null;
  helpRateCents: number | null;
  teachableSubTopicIds: string[];
  unavailableWeekdays: Weekday[];
  unavailableRanges: UnavailableRange[];
}

export interface Group {
  id: string;
  number: string;
  startMonth: string;
  preferredTeachingDays: Weekday[];
}

export interface Holiday {
  id: string;
  name: string;
  category: HolidayCategory;
  startDate: string;
  endDate: string;
  /** When true, the month/day range is applied in every calendar year. */
  repeatsAnnually?: boolean;
  /** Optional offset from Easter Sunday for movable annual public holidays. */
  annualEasterOffsetDays?: number;
}

export interface MonthGrouping {
  id: string;
  name: string;
  months: number[];
}

export interface SystemSettings {
  sessionStart: string;
  sessionEnd: string;
  weekendTimetablesEnabled: boolean;
  showInstructorPayInTimetable: boolean;
  minMainTopics: number;
  maxMainTopics: number;
  helpInstructorsByWeekday: Record<Weekday, number>;
  trackTimetableChanges: boolean;
  currency: "ZAR";
}

export interface MasterData {
  documentType: "master_data";
  schemaVersion: 2;
  metadata: {
    createdAt: string;
    updatedAt: string;
    source: string;
  };
  mainTopics: MainTopic[];
  instructors: Instructor[];
  groups: Group[];
  holidays: Holiday[];
  monthGroupings: MonthGrouping[];
  settings: SystemSettings;
}

export interface PlanningPeriod {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  months: string[];
  monthGroupingId: string | null;
}

export interface LessonPlanPart {
  id: string;
  mainTopicId: string;
  subTopicId: string;
  lessons: number;
  preferredInstructorId: string | null;
  timetableInstructorId: string | null;
}

export interface TimetableGroupPlan {
  id: string;
  groupIds: string[];
  teachingWeekdays: Weekday[];
  teachingDates: string[];
  mainTopicIds: string[];
  lessonParts: LessonPlanPart[];
}

export type TimetableSessionType = "teaching" | "help";

export interface TimetableFlag {
  occurrenceId: string;
  sessionType: TimetableSessionType;
  originalDate: string;
  cause: string;
  holidayId: string | null;
  decision: "unresolved" | "moved" | "skipped";
  replacementDate: string | null;
}

export interface TimetableDiagnostic {
  id: string;
  severity: "error" | "warning";
  code: string;
  message: string;
  date?: string;
  groupPlanId?: string;
  lessonPartId?: string;
  instructorId?: string;
  clashItems?: Array<{
    groupPlanNumber: number | null;
    topicLabel: string;
  }>;
}

export interface TeachingSession {
  id: string;
  type: "teaching";
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  groupPlanId: string;
  groupIds: string[];
  mainTopicId: string;
  mainTopicName: string;
  subTopicId: string;
  subTopicName: string;
  instructorId: string;
  instructorName: string;
  rateCents: number;
  sourceOccurrenceId: string;
}

export interface HelpSession {
  id: string;
  type: "help";
  date: string;
  startTime: string;
  endTime: string;
  timezone: string;
  groupIds: string[];
  instructorIds: string[];
  instructors: Array<{
    id: string;
    name: string;
    rateCents: number;
  }>;
  sourceOccurrenceIds: string[];
}

export type TimetableSession = TeachingSession | HelpSession;

export interface TimetableRevision {
  id: string;
  revisionNumber: number;
  generatedAt: string;
  solverVersion: "1" | "2";
  sessions: TimetableSession[];
  totalCostCents: number;
  instructorSessionCounts: Record<string, number>;
  fairnessEligibleInstructorIds?: string[];
}

export interface TimetableAuditEntry {
  id: string;
  timestamp: string;
  action:
    | "created"
    | "saved"
    | "generated"
    | "generation_failed"
    | "published"
    | "instructor_replaced";
  summary: string;
}

export interface TimetableDocument {
  documentType: "timetable";
  schemaVersion: 1;
  storageKey: string;
  period: PlanningPeriod;
  status: "draft" | "generated" | "published";
  budgetCents: number;
  groupPlans: TimetableGroupPlan[];
  flags: TimetableFlag[];
  diagnostics: TimetableDiagnostic[];
  revisions: TimetableRevision[];
  currentRevisionId: string | null;
  audits: TimetableAuditEntry[];
  metadata: {
    createdAt: string;
    updatedAt: string;
  };
}

export type MasterSection =
  | "overview"
  | "planning"
  | "topics"
  | "instructors"
  | "groups"
  | "holidays"
  | "month-groupings"
  | "settings"
  | "data";
