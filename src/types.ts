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
  minMainTopics: number;
  maxMainTopics: number;
  helpInstructorsByWeekday: Record<Weekday, number>;
  trackTimetableChanges: boolean;
  currency: "ZAR";
}

export interface MasterData {
  documentType: "master_data";
  schemaVersion: 1;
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

export type MasterSection =
  | "overview"
  | "topics"
  | "instructors"
  | "groups"
  | "holidays"
  | "month-groupings"
  | "settings"
  | "data";
