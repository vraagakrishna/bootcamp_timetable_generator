import { useEffect, useRef, useState, type FormEvent } from "react";
import { Clock3, SlidersHorizontal } from "lucide-react";
import { Button, Card, Field, Input, PageHeader } from "../../components/ui";
import {
  DEFAULT_SESSION_TIMEZONE,
  WEEKDAYS,
  type SystemSettings,
  type Weekday,
} from "../../types";
import {
  focusFirstInvalidField,
  useUnsavedChanges,
  type MasterPageProps,
} from "./shared";

type SettingsErrors = Partial<
  Record<
    "sessionStart" | "sessionEnd" | "minMainTopics" | "maxMainTopics",
    string
  >
>;

const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export function SettingsPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [settings, setSettings] = useState<SystemSettings>(data.settings);
  const [baseline, setBaseline] = useState<SystemSettings>(data.settings);
  const [errors, setErrors] = useState<SettingsErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setSettings(data.settings);
    setBaseline(data.settings);
  }, [data.settings]);

  useUnsavedChanges(
    JSON.stringify(settings) !== JSON.stringify(baseline),
    setUnsavedChanges,
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: SettingsErrors = {};
    const validStart = timePattern.test(settings.sessionStart);
    const validEnd = timePattern.test(settings.sessionEnd);
    if (!validStart)
      nextErrors.sessionStart = "Choose a valid session start time.";
    if (!validEnd) {
      nextErrors.sessionEnd = "Choose a valid session end time.";
    } else if (validStart && settings.sessionEnd <= settings.sessionStart) {
      nextErrors.sessionEnd =
        "Session end time must be later than the start time.";
    }
    if (settings.minMainTopics < 1)
      nextErrors.minMainTopics = "Minimum main topics must be at least 1.";
    if (settings.maxMainTopics < settings.minMainTopics)
      nextErrors.maxMainTopics =
        "Maximum main topics must be at least the minimum.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstInvalidField(formRef);
      return;
    }
    const savedSettings = settings;
    updateData((draft) => {
      draft.settings = savedSettings;
    });
    setSettings(savedSettings);
    setBaseline(savedSettings);
    setErrors({});
    notify("System settings saved.");
  };

  const planningWeekdays = settings.weekendTimetablesEnabled
    ? WEEKDAYS
    : WEEKDAYS.filter((day) => day !== "Saturday" && day !== "Sunday");

  const updateHelpCount = (day: Weekday, value: number) => {
    setSettings({
      ...settings,
      helpInstructorsByWeekday: {
        ...settings.helpInstructorsByWeekday,
        [day]: Math.max(0, value),
      },
    });
  };

  return (
    <>
      <PageHeader
        title="System settings"
        description="Set the timetable rules used for every planning period. Changes affect future generation, not historical snapshots."
      />
      <form ref={formRef} onSubmit={submit} className="space-y-6">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
              <Clock3 size={22} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Session time</h2>
              <p className="text-sm text-ink-600">
                All teaching and help sessions share this time and timezone.
              </p>
            </div>
          </div>
          <div className="mt-5 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Starts" error={errors.sessionStart}>
              <Input
                aria-invalid={Boolean(errors.sessionStart)}
                type="time"
                value={settings.sessionStart}
                onChange={(event) =>
                  setSettings({ ...settings, sessionStart: event.target.value })
                }
              />
            </Field>
            <Field label="Ends" error={errors.sessionEnd}>
              <Input
                aria-invalid={Boolean(errors.sessionEnd)}
                type="time"
                value={settings.sessionEnd}
                onChange={(event) =>
                  setSettings({ ...settings, sessionEnd: event.target.value })
                }
              />
            </Field>
            <Field label="Timezone">
              <div className="flex min-h-11 items-center rounded-xl border border-ink-950/10 bg-paper px-3.5 text-sm font-medium text-ink-800">
                {DEFAULT_SESSION_TIMEZONE}
              </div>
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Weekend timetables</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-600">
                Allow teaching and help sessions on Saturday and Sunday.
                Holidays can still fall on weekends when this is off.
              </p>
            </div>
            <div
              className="inline-flex w-fit rounded-xl border border-ink-950/15 bg-paper p-1"
              aria-label="Allow weekend timetables"
            >
              {[true, false].map((enabled) => (
                <button
                  key={String(enabled)}
                  type="button"
                  aria-pressed={settings.weekendTimetablesEnabled === enabled}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      weekendTimetablesEnabled: enabled,
                    })
                  }
                  className={`min-w-20 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    settings.weekendTimetablesEnabled === enabled
                      ? "bg-ink-950 text-white shadow-sm"
                      : "text-ink-600 hover:text-ink-950"
                  }`}
                >
                  {enabled ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                Show instructor pay in generated timetables
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-600">
                The generator still uses instructor rates and the maximum budget
                when pay amounts are hidden.
              </p>
            </div>
            <div
              className="inline-flex w-fit rounded-xl border border-ink-950/15 bg-paper p-1"
              aria-label="Show instructor pay in generated timetables"
            >
              {[true, false].map((enabled) => (
                <button
                  key={String(enabled)}
                  type="button"
                  aria-pressed={
                    settings.showInstructorPayInTimetable === enabled
                  }
                  onClick={() =>
                    setSettings({
                      ...settings,
                      showInstructorPayInTimetable: enabled,
                    })
                  }
                  className={`min-w-20 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                    settings.showInstructorPayInTimetable === enabled
                      ? "bg-ink-950 text-white shadow-sm"
                      : "text-ink-600 hover:text-ink-950"
                  }`}
                >
                  {enabled ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
              <SlidersHorizontal size={22} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Planning rules</h2>
              <p className="text-sm text-ink-600">
                Topic limits and required help-session coverage.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-6 xl:grid-cols-[360px_1fr]">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Minimum main topics" error={errors.minMainTopics}>
                <Input
                  aria-invalid={Boolean(errors.minMainTopics)}
                  type="number"
                  min="1"
                  value={settings.minMainTopics}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      minMainTopics: Number(event.target.value),
                    })
                  }
                  className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </Field>
              <Field label="Maximum main topics" error={errors.maxMainTopics}>
                <Input
                  aria-invalid={Boolean(errors.maxMainTopics)}
                  type="number"
                  min="1"
                  value={settings.maxMainTopics}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      maxMainTopics: Number(event.target.value),
                    })
                  }
                  className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </Field>
            </div>
            <Field label="Help instructors required by weekday">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {planningWeekdays.map((day) => (
                  <label
                    key={day}
                    className="rounded-xl border border-ink-950/10 bg-paper p-3 text-center"
                  >
                    <span className="mb-2 block text-sm font-semibold">
                      {day.slice(0, 3)}
                    </span>
                    <Input
                      aria-label={`${day} help instructors`}
                      type="number"
                      min="0"
                      value={settings.helpInstructorsByWeekday[day]}
                      onChange={(event) =>
                        updateHelpCount(day, Number(event.target.value))
                      }
                      className="px-2 text-center text-base font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                  </label>
                ))}
              </div>
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <label className="flex cursor-pointer items-start justify-between gap-5">
            <div>
              <h2 className="text-lg font-semibold">Track timetable changes</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-600">
                When enabled, draft and generated revision history is retained
                in the browser-local timetable. Published changes are always
                audited.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.trackTimetableChanges}
              onChange={(event) =>
                setSettings({
                  ...settings,
                  trackTimetableChanges: event.target.checked,
                })
              }
              className="mt-1 h-6 w-6 accent-leaf-600"
            />
          </label>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" className="min-w-40">
            Save settings
          </Button>
        </div>
      </form>
    </>
  );
}
