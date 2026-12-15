import type { Holiday, MonthGrouping, PlanningPeriod, Weekday } from "../types";

const WEEKDAY_BY_INDEX: Weekday[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export function formatDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(value: string, amount: number): string {
  const date = parseDateOnly(value);
  date.setDate(date.getDate() + amount);
  return formatDateOnly(date);
}

export function weekdayForDate(value: string): Weekday {
  return WEEKDAY_BY_INDEX[parseDateOnly(value).getDay()];
}

export function enumerateDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}

export function holidayOnDate(
  date: string,
  holidays: Holiday[],
): Holiday | undefined {
  return holidays.find((holiday) => {
    if (!holiday.repeatsAnnually) {
      return holiday.startDate <= date && holiday.endDate >= date;
    }

    const year = Number(date.slice(0, 4));
    if (holiday.annualEasterOffsetDays !== undefined) {
      const easter = easterSunday(year);
      easter.setDate(easter.getDate() + holiday.annualEasterOffsetDays);
      return formatDateOnly(easter) === date;
    }

    const yearText = String(year);
    const start = `${yearText}-${holiday.startDate.slice(5)}`;
    const end = `${yearText}-${holiday.endDate.slice(5)}`;
    return start <= date && end >= date;
  });
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day, 12);
}

function monthValue(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function monthLabel(value: string): string {
  const [year, month] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-ZA", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1, 12));
}

export function resolvePlanningPeriod(
  selectedMonth: string,
  groupings: MonthGrouping[],
): PlanningPeriod {
  const [selectedYear, selectedMonthNumber] = selectedMonth
    .split("-")
    .map(Number);
  const grouping = groupings.find((item) =>
    item.months.includes(selectedMonthNumber),
  );

  let months = [selectedMonth];
  if (grouping) {
    const selectedIndex = grouping.months.indexOf(selectedMonthNumber);
    const years = Array<number>(grouping.months.length).fill(selectedYear);

    for (let index = selectedIndex - 1; index >= 0; index -= 1) {
      years[index] =
        years[index + 1] -
        (grouping.months[index] > grouping.months[index + 1] ? 1 : 0);
    }
    for (
      let index = selectedIndex + 1;
      index < grouping.months.length;
      index += 1
    ) {
      years[index] =
        years[index - 1] +
        (grouping.months[index] < grouping.months[index - 1] ? 1 : 0);
    }
    months = grouping.months.map((month, index) =>
      monthValue(years[index], month),
    );
  }

  const firstMonth = months[0];
  const lastMonth = months.at(-1)!;
  const [lastYear, lastMonthNumber] = lastMonth.split("-").map(Number);
  const lastDay = new Date(lastYear, lastMonthNumber, 0, 12).getDate();

  return {
    key: months.join("_"),
    label: months.map(monthLabel).join(" – "),
    startDate: `${firstMonth}-01`,
    endDate: `${lastMonth}-${String(lastDay).padStart(2, "0")}`,
    months,
    monthGroupingId: grouping?.id ?? null,
  };
}

function nextMonth(value: string): string {
  const [year, month] = value.split("-").map(Number);
  return month === 12 ? monthValue(year + 1, 1) : monthValue(year, month + 1);
}

export function programmeMonthLabels(
  groupStartMonth: string,
  period: PlanningPeriod,
  groupings: MonthGrouping[],
): Array<{ month: string; label: string }> {
  const lastPeriodMonth = period.months.at(-1);
  if (!lastPeriodMonth || groupStartMonth > lastPeriodMonth) return [];

  let programmeMonth = 0;
  const programmeMonthByPeriod = new Map<string, number>();
  const labels: Array<{ month: string; label: string }> = [];

  for (
    let month = groupStartMonth;
    month <= lastPeriodMonth;
    month = nextMonth(month)
  ) {
    const resolved = resolvePlanningPeriod(month, groupings);
    if (!programmeMonthByPeriod.has(resolved.key)) {
      programmeMonth += 1;
      programmeMonthByPeriod.set(resolved.key, programmeMonth);
    }
    if (!period.months.includes(month)) continue;
    const memberIndex = period.months.indexOf(month);
    const resolvedProgrammeMonth = programmeMonthByPeriod.get(resolved.key)!;
    labels.push({
      month,
      label:
        period.months.length > 1
          ? `Month ${resolvedProgrammeMonth}.${memberIndex + 1}`
          : `Month ${resolvedProgrammeMonth}`,
    });
  }

  return labels;
}
