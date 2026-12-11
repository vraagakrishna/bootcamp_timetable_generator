import type { Holiday, MasterData } from "../types";

const now = new Date().toISOString();

const publicHolidays2026: Holiday[] = [
  ["New Year’s Day 2026", "2026-01-01"],
  ["Human Rights Day 2026", "2026-03-21"],
  ["Good Friday 2026", "2026-04-03"],
  ["Family Day 2026", "2026-04-06"],
  ["Freedom Day 2026", "2026-04-27"],
  ["Workers’ Day 2026", "2026-05-01"],
  ["Youth Day 2026", "2026-06-16"],
  ["National Women’s Day 2026", "2026-08-09"],
  ["National Women’s Day Observed 2026", "2026-08-10"],
  ["Heritage Day 2026", "2026-09-24"],
  ["Local Government Election Day 2026", "2026-11-04"],
  ["Day of Reconciliation 2026", "2026-12-16"],
  ["Christmas Day 2026", "2026-12-25"],
  ["Day of Goodwill 2026", "2026-12-26"],
].map(([name, date], index) => ({
  id: `holiday_2026_${index + 1}`,
  name,
  category: "Public holiday",
  startDate: date,
  endDate: date,
}));

export function createDefaultMasterData(): MasterData {
  return {
    documentType: "master_data",
    schemaVersion: 2,
    metadata: {
      createdAt: now,
      updatedAt: now,
      source: "Bootcamp Timetable Generator",
    },
    mainTopics: [],
    instructors: [],
    groups: [],
    holidays: publicHolidays2026,
    monthGroupings: [
      {
        id: "month_grouping_december_january",
        name: "December and January",
        months: [12, 1],
      },
    ],
    settings: {
      sessionStart: "18:00",
      sessionEnd: "20:00",
      weekendTimetablesEnabled: false,
      showInstructorPayInTimetable: false,
      minMainTopics: 1,
      maxMainTopics: 2,
      helpInstructorsByWeekday: {
        Monday: 2,
        Tuesday: 2,
        Wednesday: 2,
        Thursday: 2,
        Friday: 3,
        Saturday: 0,
        Sunday: 0,
      },
      trackTimetableChanges: false,
      currency: "ZAR",
    },
  };
}
