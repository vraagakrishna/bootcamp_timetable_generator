import { useRef, useState, type FormEvent } from "react";
import { CalendarRange, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Notice,
  PageHeader,
  ToggleChip,
} from "../../components/ui";
import { isReferencedByTimetables } from "../../data/storage";
import { createId, displayName, normalizeName } from "../../lib/utils";
import type { MonthGrouping } from "../../types";
import {
  canReplaceForm,
  focusFirstInvalidField,
  useUnsavedChanges,
  type MasterPageProps,
} from "./shared";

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

const emptyForm = () => ({
  id: null as string | null,
  name: "",
  months: [] as number[],
});

type MonthGroupingErrors = Partial<Record<"name" | "months", string>>;

export function MonthGroupingsPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [errors, setErrors] = useState<MonthGroupingErrors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const formHasUnsavedChanges =
    JSON.stringify(form) !== JSON.stringify(baseline);
  useUnsavedChanges(formHasUnsavedChanges, setUnsavedChanges);

  const reset = () => {
    const empty = emptyForm();
    setForm(empty);
    setBaseline(empty);
    setErrors({});
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: MonthGroupingErrors = {};
    if (!normalizeName(form.name)) {
      nextErrors.name = "Enter a grouping name.";
    } else if (
      data.monthGroupings.some(
        (item) =>
          item.id !== form.id &&
          normalizeName(item.name) === normalizeName(form.name),
      )
    ) {
      nextErrors.name = "A month grouping with this name already exists.";
    }
    if (form.months.length < 2)
      nextErrors.months =
        "Select at least two months in their programme order.";
    const usedElsewhere = data.monthGroupings
      .filter((item) => item.id !== form.id)
      .flatMap((item) => item.months);
    if (form.months.some((month) => usedElsewhere.includes(month)))
      nextErrors.months = "A month cannot belong to more than one grouping.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstInvalidField(formRef);
      return;
    }

    const grouping: MonthGrouping = {
      id: form.id ?? createId("month_grouping"),
      name: displayName(form.name),
      months: form.months,
    };
    updateData((draft) => {
      const index = draft.monthGroupings.findIndex(
        (item) => item.id === grouping.id,
      );
      if (index >= 0) draft.monthGroupings[index] = grouping;
      else draft.monthGroupings.push(grouping);
    });
    notify(form.id ? "Month grouping updated." : "Month grouping added.");
    reset();
  };

  const remove = (id: string) => {
    if (isReferencedByTimetables(id))
      return notify(
        "This month grouping is referenced by a timetable and cannot be deleted.",
        "error",
      );
    if (!window.confirm("Delete this month grouping permanently?")) return;
    updateData((draft) => {
      draft.monthGroupings = draft.monthGroupings.filter(
        (item) => item.id !== id,
      );
    });
    notify("Month grouping deleted.");
  };

  return (
    <>
      <PageHeader
        title="Month groupings"
        description="Define calendar months that count as one programme month and are planned as one period."
      />
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <Card className="h-fit p-5 xl:sticky xl:top-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
              <CalendarRange size={22} />
            </div>
            <h2 className="text-xl font-semibold">
              {form.id ? "Edit grouping" : "Add grouping"}
            </h2>
          </div>
          <form
            ref={formRef}
            onSubmit={submit}
            className="mt-5 scroll-mt-24 space-y-5"
          >
            <Field label="Grouping name" error={errors.name}>
              <Input
                aria-invalid={Boolean(errors.name)}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. December and January"
              />
            </Field>
            <Field
              label="Months in programme order"
              hint="Select in order. Selecting again removes a month."
              error={errors.months}
            >
              <div
                role="group"
                tabIndex={errors.months ? -1 : undefined}
                aria-invalid={Boolean(errors.months)}
                className="flex flex-wrap gap-2"
              >
                {months.map((month, index) => (
                  <ToggleChip
                    key={month}
                    checked={form.months.includes(index + 1)}
                    onChange={() =>
                      setForm({
                        ...form,
                        months: form.months.includes(index + 1)
                          ? form.months.filter((item) => item !== index + 1)
                          : [...form.months, index + 1],
                      })
                    }
                  >
                    {month.slice(0, 3)}
                  </ToggleChip>
                ))}
              </div>
            </Field>
            {form.months.length > 0 && (
              <p className="rounded-xl bg-paper px-4 py-3 text-sm">
                <strong>Order:</strong>{" "}
                {form.months.map((month) => months[month - 1]).join(" → ")}
              </p>
            )}
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">
                {form.id ? "Save grouping" : "Add grouping"}
              </Button>
              {form.id && (
                <Button variant="secondary" onClick={reset}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </Card>
        <div className="space-y-4">
          <Notice tone="info">
            Selecting either month in a grouping will eventually open the same
            combined timetable. Grouped months advance a group’s programme month
            only once.
          </Notice>
          {data.monthGroupings.length === 0 ? (
            <EmptyState title="No grouped months">
              Without a grouping, every calendar month counts separately.
            </EmptyState>
          ) : (
            data.monthGroupings.map((grouping) => (
              <Card
                key={grouping.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div>
                  <h2 className="text-lg font-semibold">{grouping.name}</h2>
                  <p className="mt-1 text-sm text-ink-600">
                    {grouping.months
                      .map((month) => months[month - 1])
                      .join(" + ")}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    aria-label={`Edit ${grouping.name}`}
                    onClick={() => {
                      if (!canReplaceForm(formHasUnsavedChanges)) return;
                      const editable = {
                        id: grouping.id,
                        name: grouping.name,
                        months: grouping.months,
                      };
                      setForm(editable);
                      setBaseline(editable);
                      setErrors({});
                      formRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                  >
                    <Pencil size={17} />
                  </Button>
                  <Button
                    variant="ghost"
                    aria-label={`Delete ${grouping.name}`}
                    onClick={() => remove(grouping.id)}
                  >
                    <Trash2 size={17} />
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </>
  );
}
