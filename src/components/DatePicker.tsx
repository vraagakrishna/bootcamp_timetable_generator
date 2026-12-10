import { useEffect, useMemo, useRef, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isAfter,
  isSameDay,
  isSameMonth,
  isValid,
  isWeekend,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";

interface DatePickerProps {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  ariaInvalid?: boolean;
  disableWeekends?: boolean;
  min?: string;
  max?: string;
  disabledWeekdays?: number[];
}

function selectedDate(value: string): Date | null {
  if (!value) return null;
  const date = parseISO(value);
  return isValid(date) ? date : null;
}

export function DatePicker({
  value,
  onChange,
  ariaLabel,
  ariaInvalid = false,
  disableWeekends = false,
  min,
  max,
  disabledWeekdays = [],
}: DatePickerProps) {
  const selected = selectedDate(value);
  const minimum = selectedDate(min ?? "");
  const maximum = selectedDate(max ?? "");
  const [open, setOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(selected ?? minimum ?? new Date()),
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selected) {
      setVisibleMonth(startOfMonth(selected));
    } else if (minimum) {
      setVisibleMonth(startOfMonth(minimum));
    }
  }, [value, min]);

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

  const days = useMemo(() => {
    const first = startOfWeek(startOfMonth(visibleMonth), { weekStartsOn: 1 });
    const last = endOfWeek(endOfMonth(visibleMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start: first, end: last });
  }, [visibleMonth]);

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-invalid={ariaInvalid}
        onClick={() => setOpen(!open)}
        className={`flex min-h-11 w-full items-center justify-between rounded-xl border bg-white px-3.5 text-left text-ink-950 shadow-sm transition focus:border-leaf-600 focus:ring-2 focus:ring-leaf-100 ${
          ariaInvalid ? "border-red-400" : "border-ink-950/15"
        }`}
      >
        <span className={selected ? "text-ink-950" : "text-ink-400"}>
          {selected ? format(selected, "dd MMM yyyy") : "Select date"}
        </span>
        <CalendarDays size={18} className="shrink-0 text-ink-600" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`${ariaLabel} calendar`}
          className="absolute left-0 top-[calc(100%+0.5rem)] z-50 w-[min(320px,calc(100vw-2rem))] rounded-2xl border border-ink-950/15 bg-white p-4 shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setVisibleMonth(subMonths(visibleMonth, 1))}
              className="rounded-lg p-2 hover:bg-ink-950/5"
            >
              <ChevronLeft size={18} />
            </button>
            <strong className="text-sm">
              {format(visibleMonth, "MMMM yyyy")}
            </strong>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setVisibleMonth(addMonths(visibleMonth, 1))}
              className="rounded-lg p-2 hover:bg-ink-950/5"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-xs font-bold text-ink-600">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <span key={day} className="py-2">
                {day}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {days.map((day) => {
              const disabled =
                (disableWeekends && isWeekend(day)) ||
                disabledWeekdays.includes(day.getDay()) ||
                (minimum !== null &&
                  isBefore(startOfDay(day), startOfDay(minimum))) ||
                (maximum !== null &&
                  isAfter(startOfDay(day), startOfDay(maximum)));
              const active = selected ? isSameDay(day, selected) : false;
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={disabled}
                  aria-label={format(day, "EEEE, d MMMM yyyy")}
                  onClick={() => {
                    onChange(format(day, "yyyy-MM-dd"));
                    setOpen(false);
                  }}
                  className={`aspect-square rounded-lg text-sm font-medium transition ${
                    active
                      ? "bg-ink-950 text-white"
                      : isSameMonth(day, visibleMonth)
                        ? "text-ink-950 hover:bg-leaf-100"
                        : "text-ink-400 hover:bg-ink-950/5"
                  } disabled:cursor-not-allowed disabled:bg-ink-950/5 disabled:text-ink-400 disabled:line-through`}
                >
                  {format(day, "d")}
                </button>
              );
            })}
          </div>
          {disableWeekends && (
            <p className="mt-3 border-t border-ink-950/10 pt-3 text-xs text-ink-600">
              Saturday and Sunday are unavailable because weekend timetables are
              off.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
