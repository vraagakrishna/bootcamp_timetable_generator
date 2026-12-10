import { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface MonthPickerProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  ariaInvalid?: boolean;
  placeholder?: string;
  minYear?: number;
  maxYear?: number;
}

function selectedParts(value: string) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return match
    ? { year: Number(match[1]), monthIndex: Number(match[2]) - 1 }
    : null;
}

export function MonthPicker({
  value,
  onChange,
  ariaLabel,
  ariaInvalid = false,
  placeholder = "Select month and year",
  minYear = 2000,
  maxYear = 2100,
}: MonthPickerProps) {
  const selected = selectedParts(value);
  const [open, setOpen] = useState(false);
  const [visibleYear, setVisibleYear] = useState(
    selected?.year ?? new Date().getFullYear(),
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected) setVisibleYear(selected.year);
  }, [value]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", closeWithEscape);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", closeWithEscape);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-invalid={ariaInvalid}
        onClick={() => setOpen(!open)}
        className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left shadow-sm transition focus:border-leaf-600 focus:ring-2 focus:ring-leaf-100 ${
          ariaInvalid ? "border-red-400" : "border-ink-950/15"
        }`}
      >
        <span
          className={`min-w-0 truncate whitespace-nowrap ${selected ? "text-ink-950" : "text-ink-400"}`}
        >
          {selected
            ? `${months[selected.monthIndex]} ${selected.year}`
            : placeholder}
        </span>
        <CalendarDays size={18} className="shrink-0 text-ink-600" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${ariaLabel} picker`}
          className="absolute left-0 top-[calc(100%+0.5rem)] z-50 w-[min(340px,calc(100vw-2rem))] rounded-2xl border border-ink-950/15 bg-white p-4 shadow-2xl"
        >
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous year"
              disabled={visibleYear <= minYear}
              onClick={() => setVisibleYear(visibleYear - 1)}
              className="rounded-lg p-2 hover:bg-ink-950/5 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronLeft size={18} />
            </button>
            <strong>{visibleYear}</strong>
            <button
              type="button"
              aria-label="Next year"
              disabled={visibleYear >= maxYear}
              onClick={() => setVisibleYear(visibleYear + 1)}
              className="rounded-lg p-2 hover:bg-ink-950/5 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {months.map((month, monthIndex) => {
              const active =
                selected?.year === visibleYear &&
                selected.monthIndex === monthIndex;
              return (
                <button
                  key={month}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onChange(
                      `${visibleYear}-${String(monthIndex + 1).padStart(2, "0")}`,
                    );
                    setOpen(false);
                  }}
                  className={`rounded-xl px-2 py-3 text-sm font-semibold transition ${
                    active
                      ? "bg-ink-950 text-white"
                      : "bg-paper text-ink-800 hover:bg-leaf-100 hover:text-leaf-700"
                  }`}
                >
                  {month.slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
