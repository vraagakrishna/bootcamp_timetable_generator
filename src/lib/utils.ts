export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-ZA");
}

export function displayName(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) => {
      if (!word) return word;
      const first = word.charAt(0);
      return first === first.toLocaleLowerCase("en-ZA")
        ? `${first.toLocaleUpperCase("en-ZA")}${word.slice(1)}`
        : word;
    })
    .join(" ");
}

export function formatCurrency(cents: number | null): string {
  if (cents === null) return "—";
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
  }).format(cents / 100);
}

export function randToCents(value: string): number | null {
  if (!value.trim()) return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : null;
}

export function centsToRand(value: number | null): string {
  return value === null ? "" : (value / 100).toFixed(2);
}

export function formatDate(date: string): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

export function formatDateWithWeekday(date: string): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-ZA", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

export function formatMonth(month: string): string {
  if (!month) return "—";
  return new Intl.DateTimeFormat("en-ZA", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${month}-01T12:00:00`));
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
