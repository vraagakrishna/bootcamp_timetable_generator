import { useRef, useState, type FormEvent } from "react";
import { isWeekend, parseISO } from "date-fns";
import { CalendarOff, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  ToggleChip,
} from "../../components/ui";
import { DatePicker } from "../../components/DatePicker";
import { MonthPicker } from "../../components/MonthPicker";
import { isReferencedByTimetables } from "../../data/storage";
import {
  centsToRand,
  createId,
  displayName,
  formatCurrency,
  formatMonth,
  normalizeName,
  randToCents,
} from "../../lib/utils";
import {
  WEEKDAYS,
  type Instructor,
  type UnavailableRange,
  type Weekday,
} from "../../types";
import {
  canReplaceForm,
  focusFirstInvalidField,
  useUnsavedChanges,
  type MasterPageProps,
} from "./shared";

interface InstructorForm {
  id: string | null;
  name: string;
  startMonth: string;
  teaching: boolean;
  help: boolean;
  teachingRate: string;
  helpRate: string;
  subTopicIds: string[];
  unavailableWeekdays: Weekday[];
  unavailableRanges: UnavailableRange[];
}

type InstructorErrors = Partial<
  Record<
    | "name"
    | "startMonth"
    | "roles"
    | "teachingRate"
    | "helpRate"
    | "subTopics"
    | "range",
    string
  >
>;

const emptyForm = (): InstructorForm => ({
  id: null,
  name: "",
  startMonth: "",
  teaching: true,
  help: false,
  teachingRate: "",
  helpRate: "",
  subTopicIds: [],
  unavailableWeekdays: [],
  unavailableRanges: [],
});

export function InstructorsPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [form, setForm] = useState<InstructorForm>(emptyForm);
  const [baseline, setBaseline] = useState(() => ({
    form: emptyForm(),
    rangeStart: "",
    rangeEnd: "",
  }));
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [errors, setErrors] = useState<InstructorErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const weekendTimetablesEnabled = data.settings.weekendTimetablesEnabled;
  const availabilityWeekdays = weekendTimetablesEnabled
    ? WEEKDAYS
    : WEEKDAYS.filter((day) => day !== "Saturday" && day !== "Sunday");

  const formHasUnsavedChanges =
    JSON.stringify({ form, rangeStart, rangeEnd }) !== JSON.stringify(baseline);
  useUnsavedChanges(formHasUnsavedChanges, setUnsavedChanges);

  const subTopics = data.mainTopics.flatMap((topic) =>
    topic.subTopics.map((subTopic) => ({ ...subTopic, topicName: topic.name })),
  );

  const reset = () => {
    const empty = emptyForm();
    setForm(empty);
    setRangeStart("");
    setRangeEnd("");
    setBaseline({ form: empty, rangeStart: "", rangeEnd: "" });
    setErrors({});
  };

  const validate = (): InstructorErrors => {
    const nextErrors: InstructorErrors = {};
    if (!normalizeName(form.name)) {
      nextErrors.name = "Enter an instructor name.";
    } else if (
      data.instructors.some(
        (item) =>
          item.id !== form.id &&
          normalizeName(item.name) === normalizeName(form.name),
      )
    ) {
      nextErrors.name = "An instructor with this name already exists.";
    }
    if (!form.teaching && !form.help)
      nextErrors.roles = "Select at least one instructor role.";
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.startMonth))
      nextErrors.startMonth = "Choose the instructor start month and year.";
    if (form.teaching && randToCents(form.teachingRate) === null)
      nextErrors.teachingRate = "Enter a valid teaching rate.";
    if (form.help && randToCents(form.helpRate) === null)
      nextErrors.helpRate = "Enter a valid help-session rate.";
    if (form.teaching && form.subTopicIds.length === 0)
      nextErrors.subTopics =
        "Select at least one sub topic this instructor can teach.";
    return nextErrors;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      focusFirstInvalidField(formRef);
      return;
    }

    const instructor: Instructor = {
      id: form.id ?? createId("instructor"),
      name: displayName(form.name),
      startMonth: form.startMonth,
      roles: { teaching: form.teaching, help: form.help },
      teachingRateCents: form.teaching ? randToCents(form.teachingRate) : null,
      helpRateCents: form.help ? randToCents(form.helpRate) : null,
      teachableSubTopicIds: form.teaching ? form.subTopicIds : [],
      unavailableWeekdays: form.unavailableWeekdays,
      unavailableRanges: form.unavailableRanges,
    };

    updateData((draft) => {
      const index = draft.instructors.findIndex(
        (item) => item.id === instructor.id,
      );
      if (index >= 0) draft.instructors[index] = instructor;
      else draft.instructors.push(instructor);
    });
    notify(form.id ? "Instructor updated." : "Instructor added.");
    reset();
  };

  const edit = (instructor: Instructor) => {
    if (!canReplaceForm(formHasUnsavedChanges)) return;
    const editable: InstructorForm = {
      id: instructor.id,
      name: instructor.name,
      startMonth: instructor.startMonth,
      teaching: instructor.roles.teaching,
      help: instructor.roles.help,
      teachingRate: centsToRand(instructor.teachingRateCents),
      helpRate: centsToRand(instructor.helpRateCents),
      subTopicIds: instructor.teachableSubTopicIds,
      unavailableWeekdays: instructor.unavailableWeekdays,
      unavailableRanges: instructor.unavailableRanges,
    };
    setForm(editable);
    setRangeStart("");
    setRangeEnd("");
    setBaseline({ form: editable, rangeStart: "", rangeEnd: "" });
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const remove = (id: string) => {
    if (isReferencedByTimetables(id)) {
      return notify(
        "This instructor is referenced by a timetable and cannot be deleted.",
        "error",
      );
    }
    if (!window.confirm("Delete this instructor permanently?")) return;
    updateData((draft) => {
      draft.instructors = draft.instructors.filter((item) => item.id !== id);
    });
    notify("Instructor deleted.");
  };

  const toggleArrayValue = <T,>(items: T[], value: T): T[] =>
    items.includes(value)
      ? items.filter((item) => item !== value)
      : [...items, value];

  const addRange = () => {
    if (!rangeStart || !rangeEnd) {
      setErrors({
        ...errors,
        range: "Choose both dates for the unavailable range.",
      });
      focusFirstInvalidField(formRef);
      return;
    }
    if (rangeEnd < rangeStart) {
      setErrors({
        ...errors,
        range: "Unavailable range must end on or after it starts.",
      });
      focusFirstInvalidField(formRef);
      return;
    }
    if (
      !weekendTimetablesEnabled &&
      (isWeekend(parseISO(rangeStart)) || isWeekend(parseISO(rangeEnd)))
    ) {
      setErrors({
        ...errors,
        range:
          "Unavailable range dates cannot start or end on a weekend while weekend timetables are off.",
      });
      focusFirstInvalidField(formRef);
      return;
    }
    setForm({
      ...form,
      unavailableRanges: [
        ...form.unavailableRanges,
        {
          id: createId("unavailable"),
          startDate: rangeStart,
          endDate: rangeEnd,
        },
      ],
    });
    setRangeStart("");
    setRangeEnd("");
    setErrors(({ range: _range, ...currentErrors }) => currentErrors);
  };

  return (
    <>
      <PageHeader
        title="Instructors"
        description="Capture each instructor’s start month, roles, session rates, teaching capabilities and availability."
      />

      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
            <UserRound size={22} />
          </div>
          <div>
            <h2 className="text-xl font-semibold">
              {form.id ? "Edit instructor" : "Add instructor"}
            </h2>
            <p className="text-sm text-ink-600">
              Names must be unique, ignoring spaces and letter case.
            </p>
          </div>
        </div>

        <form
          ref={formRef}
          onSubmit={submit}
          className="mt-6 scroll-mt-24 space-y-6"
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(165px,1fr)_minmax(215px,1.2fr)_minmax(240px,1.3fr)_minmax(125px,0.65fr)_minmax(125px,0.65fr)]">
            <Field label="Instructor name" error={errors.name}>
              <Input
                aria-invalid={Boolean(errors.name)}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="Full name"
              />
            </Field>
            <Field label="Start month" error={errors.startMonth}>
              <MonthPicker
                ariaLabel="Instructor start month and year"
                value={form.startMonth}
                onChange={(startMonth) => setForm({ ...form, startMonth })}
                ariaInvalid={Boolean(errors.startMonth)}
                placeholder="Choose month"
              />
            </Field>
            <Field
              label="Roles"
              hint="At least one role is required."
              error={errors.roles}
            >
              <div
                role="group"
                tabIndex={errors.roles ? -1 : undefined}
                aria-invalid={Boolean(errors.roles)}
                className="flex flex-nowrap gap-2 pt-0.5"
              >
                <ToggleChip
                  checked={form.teaching}
                  onChange={() =>
                    setForm({ ...form, teaching: !form.teaching })
                  }
                >
                  Teaching
                </ToggleChip>
                <ToggleChip
                  checked={form.help}
                  onChange={() => setForm({ ...form, help: !form.help })}
                >
                  Help session
                </ToggleChip>
              </div>
            </Field>
            {form.teaching && (
              <Field label="Teaching rate (R)" error={errors.teachingRate}>
                <Input
                  aria-invalid={Boolean(errors.teachingRate)}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.teachingRate}
                  onChange={(event) =>
                    setForm({ ...form, teachingRate: event.target.value })
                  }
                />
              </Field>
            )}
            {form.help && (
              <Field label="Help rate (R)" error={errors.helpRate}>
                <Input
                  aria-invalid={Boolean(errors.helpRate)}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.helpRate}
                  onChange={(event) =>
                    setForm({ ...form, helpRate: event.target.value })
                  }
                />
              </Field>
            )}
          </div>

          {form.teaching && (
            <Field
              label="Sub topics they can teach"
              error={errors.subTopics}
              hint={
                subTopics.length
                  ? "Select every applicable sub topic."
                  : "Add topics before creating a teaching instructor."
              }
            >
              <div
                role="group"
                tabIndex={errors.subTopics ? -1 : undefined}
                aria-invalid={Boolean(errors.subTopics)}
                className="flex flex-wrap gap-2 rounded-xl border border-ink-950/10 bg-paper p-3"
              >
                {subTopics.length === 0 ? (
                  <span className="text-sm text-ink-600">
                    No sub topics available.
                  </span>
                ) : (
                  subTopics.map((subTopic) => (
                    <ToggleChip
                      key={subTopic.id}
                      checked={form.subTopicIds.includes(subTopic.id)}
                      onChange={() =>
                        setForm({
                          ...form,
                          subTopicIds: toggleArrayValue(
                            form.subTopicIds,
                            subTopic.id,
                          ),
                        })
                      }
                    >
                      {subTopic.topicName}: {subTopic.name}
                    </ToggleChip>
                  ))
                )}
              </div>
            </Field>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <Field label="Recurring days not available">
              <div className="flex flex-wrap gap-2">
                {availabilityWeekdays.map((day) => (
                  <ToggleChip
                    key={day}
                    checked={form.unavailableWeekdays.includes(day)}
                    onChange={() =>
                      setForm({
                        ...form,
                        unavailableWeekdays: toggleArrayValue(
                          form.unavailableWeekdays,
                          day,
                        ),
                      })
                    }
                  >
                    {day.slice(0, 3)}
                  </ToggleChip>
                ))}
              </div>
            </Field>
            <Field
              label="Specific unavailable date ranges"
              error={errors.range}
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <DatePicker
                  ariaLabel="Unavailable start date"
                  ariaInvalid={Boolean(errors.range)}
                  value={rangeStart}
                  onChange={setRangeStart}
                  disableWeekends={!weekendTimetablesEnabled}
                />
                <DatePicker
                  ariaLabel="Unavailable end date"
                  value={rangeEnd}
                  onChange={setRangeEnd}
                  min={rangeStart}
                  disableWeekends={!weekendTimetablesEnabled}
                />
                <Button variant="secondary" onClick={addRange}>
                  <Plus size={17} /> Add
                </Button>
              </div>
              {form.unavailableRanges.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {form.unavailableRanges.map((range) => (
                    <span
                      key={range.id}
                      className="inline-flex items-center gap-2 rounded-full bg-ink-950/5 px-3 py-1.5 text-sm"
                    >
                      <CalendarOff size={15} /> {range.startDate} –{" "}
                      {range.endDate}
                      <button
                        type="button"
                        aria-label="Remove range"
                        onClick={() =>
                          setForm({
                            ...form,
                            unavailableRanges: form.unavailableRanges.filter(
                              (item) => item.id !== range.id,
                            ),
                          })
                        }
                        className="text-red-700"
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </Field>
          </div>

          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={form.teaching && subTopics.length === 0}
            >
              {form.id ? "Save instructor" : "Add instructor"}
            </Button>
            {form.id && (
              <Button variant="secondary" onClick={reset}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      {data.instructors.length === 0 ? (
        <EmptyState title="No instructors yet">
          Add instructors once your topic list is ready.
        </EmptyState>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.instructors.map((instructor) => (
            <Card key={instructor.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{instructor.name}</h2>
                  <p className="mt-1 text-sm text-ink-600">
                    {[
                      instructor.roles.teaching && "Teaching",
                      instructor.roles.help && "Help session",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex">
                  <Button
                    variant="ghost"
                    aria-label={`Edit ${instructor.name}`}
                    onClick={() => edit(instructor)}
                  >
                    <Pencil size={17} />
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Delete ${instructor.name}`}
                    onClick={() => remove(instructor.id)}
                  >
                    <Trash2 size={17} />
                  </Button>
                </div>
              </div>
              <div className="mt-4 grid gap-3 rounded-xl bg-paper p-3 text-sm sm:grid-cols-3">
                <div>
                  <span className="block text-ink-600">Start month</span>
                  <strong>{formatMonth(instructor.startMonth)}</strong>
                </div>
                <div>
                  <span className="block text-ink-600">Teaching rate</span>
                  <strong>
                    {formatCurrency(instructor.teachingRateCents)}
                  </strong>
                </div>
                <div>
                  <span className="block text-ink-600">Help rate</span>
                  <strong>{formatCurrency(instructor.helpRateCents)}</strong>
                </div>
              </div>
              {instructor.roles.teaching && (
                <p className="mt-4 text-sm leading-6 text-ink-600">
                  <strong className="text-ink-800">Teaches:</strong>{" "}
                  {subTopics
                    .filter((subTopic) =>
                      instructor.teachableSubTopicIds.includes(subTopic.id),
                    )
                    .map(
                      (subTopic) => `${subTopic.topicName}: ${subTopic.name}`,
                    )
                    .join(", ") || "None"}
                </p>
              )}
              <p className="mt-2 text-sm leading-6 text-ink-600">
                <strong className="text-ink-800">Unavailable:</strong>{" "}
                {[
                  ...instructor.unavailableWeekdays,
                  ...instructor.unavailableRanges.map(
                    (range) => `${range.startDate}–${range.endDate}`,
                  ),
                ].join(", ") || "No restrictions"}
              </p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
