import { useRef, useState, type FormEvent } from "react";
import { CalendarDays, Pencil, Trash2 } from "lucide-react";
import {
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  Select,
} from "../../components/ui";
import { isReferencedByTimetables } from "../../data/storage";
import {
  createId,
  displayName,
  formatDate,
  normalizeName,
} from "../../lib/utils";
import {
  HOLIDAY_CATEGORIES,
  type Holiday,
  type HolidayCategory,
} from "../../types";
import {
  canReplaceForm,
  focusFirstInvalidField,
  useUnsavedChanges,
  type MasterPageProps,
} from "./shared";

const emptyForm = () => ({
  id: null as string | null,
  name: "",
  category: "" as HolidayCategory | "",
  startDate: "",
  endDate: "",
  repeatsAnnually: false,
  annualEasterOffsetDays: undefined as number | undefined,
});

type HolidayErrors = Partial<
  Record<"name" | "category" | "startDate" | "endDate", string>
>;

export function HolidaysPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [errors, setErrors] = useState<HolidayErrors>({});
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
    const nextErrors: HolidayErrors = {};
    if (!normalizeName(form.name)) {
      nextErrors.name = "Enter a holiday name.";
    } else if (
      data.holidays.some(
        (holiday) =>
          holiday.id !== form.id &&
          normalizeName(holiday.name) === normalizeName(form.name),
      )
    ) {
      nextErrors.name = "A holiday with this name already exists.";
    }
    if (!form.category) nextErrors.category = "Choose a holiday category.";
    if (!form.startDate) nextErrors.startDate = "Choose a start date.";
    if (!form.endDate) {
      nextErrors.endDate = "Choose an end date.";
    } else if (form.startDate && form.endDate < form.startDate) {
      nextErrors.endDate = "End date must be on or after the start date.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstInvalidField(formRef);
      return;
    }

    const holiday: Holiday = {
      id: form.id ?? createId("holiday"),
      name: displayName(form.name),
      category: form.category as HolidayCategory,
      startDate: form.startDate,
      endDate: form.endDate,
      repeatsAnnually: form.repeatsAnnually,
      ...(form.annualEasterOffsetDays === undefined
        ? {}
        : { annualEasterOffsetDays: form.annualEasterOffsetDays }),
    };
    updateData((draft) => {
      const index = draft.holidays.findIndex((item) => item.id === holiday.id);
      if (index >= 0) draft.holidays[index] = holiday;
      else draft.holidays.push(holiday);
      draft.holidays.sort((a, b) => a.startDate.localeCompare(b.startDate));
    });
    notify(form.id ? "Holiday updated." : "Holiday added.");
    reset();
  };

  const edit = (holiday: Holiday) => {
    if (!canReplaceForm(formHasUnsavedChanges)) return;
    const editable = {
      id: holiday.id,
      name: holiday.name,
      category: holiday.category,
      startDate: holiday.startDate,
      endDate: holiday.endDate,
      repeatsAnnually: holiday.repeatsAnnually ?? false,
      annualEasterOffsetDays: holiday.annualEasterOffsetDays,
    };
    setForm(editable);
    setBaseline(editable);
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const remove = (id: string) => {
    if (isReferencedByTimetables(id)) {
      return notify(
        "This holiday is referenced by a timetable and cannot be deleted.",
        "error",
      );
    }
    if (!window.confirm("Delete this holiday permanently?")) return;
    updateData((draft) => {
      draft.holidays = draft.holidays.filter((holiday) => holiday.id !== id);
    });
    notify("Holiday deleted.");
  };

  return (
    <>
      <PageHeader
        title="Holidays"
        description="No teaching or help session can run during these dates. Categories and unique names are required."
      />

      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
            <CalendarDays size={22} />
          </div>
          <div>
            <h2 className="text-xl font-semibold">
              {form.id ? "Edit holiday" : "Add holiday"}
            </h2>
            <p className="text-sm text-ink-600">
              Common public holidays repeat annually; one-off holidays remain
              editable.
            </p>
          </div>
        </div>
        <form
          ref={formRef}
          onSubmit={submit}
          className="mt-5 grid scroll-mt-24 gap-4 md:grid-cols-2 2xl:grid-cols-[minmax(220px,1.4fr)_minmax(200px,1fr)_minmax(165px,1fr)_minmax(165px,1fr)_auto] 2xl:items-end"
        >
          <Field label="Holiday name" error={errors.name}>
            <Input
              aria-invalid={Boolean(errors.name)}
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              placeholder="e.g. Festive Holidays 2026"
            />
          </Field>
          <Field label="Category" error={errors.category}>
            <Select
              aria-invalid={Boolean(errors.category)}
              value={form.category}
              onChange={(event) =>
                setForm({
                  ...form,
                  category: event.target.value as HolidayCategory | "",
                })
              }
            >
              <option value="">Choose category</option>
              {HOLIDAY_CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </Select>
          </Field>
          <Field label="Start date" error={errors.startDate}>
            <Input
              aria-invalid={Boolean(errors.startDate)}
              type="date"
              value={form.startDate}
              onChange={(event) =>
                setForm({
                  ...form,
                  startDate: event.target.value,
                  endDate: form.endDate || event.target.value,
                })
              }
            />
          </Field>
          <Field label="End date" error={errors.endDate}>
            <Input
              aria-invalid={Boolean(errors.endDate)}
              type="date"
              min={form.startDate}
              value={form.endDate}
              onChange={(event) =>
                setForm({ ...form, endDate: event.target.value })
              }
            />
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={form.repeatsAnnually}
              onChange={(event) =>
                setForm({ ...form, repeatsAnnually: event.target.checked })
              }
              className="h-4 w-4 accent-leaf-700"
            />
            Repeat this holiday every year
          </label>
          <div className="flex justify-end gap-2 md:col-span-2 2xl:col-span-1 2xl:justify-start">
            <Button type="submit">{form.id ? "Save" : "Add holiday"}</Button>
            {form.id && (
              <Button variant="secondary" onClick={reset}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left">
            <thead className="bg-ink-950 text-sm text-white">
              <tr>
                <th className="px-5 py-3">Holiday</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Dates</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-950/10">
              {data.holidays.map((holiday) => (
                <tr key={holiday.id} className="hover:bg-paper">
                  <td className="px-5 py-4 font-semibold">{holiday.name}</td>
                  <td className="px-5 py-4">
                    <span className="rounded-full bg-leaf-100 px-3 py-1 text-sm font-medium text-leaf-700">
                      {holiday.category}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-ink-600">
                    {formatDate(holiday.startDate)}
                    {holiday.endDate !== holiday.startDate
                      ? ` – ${formatDate(holiday.endDate)}`
                      : ""}
                    {holiday.repeatsAnnually && (
                      <span className="ml-2 rounded-full bg-leaf-100 px-2 py-1 text-xs font-medium text-leaf-700">
                        Every year
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        aria-label={`Edit ${holiday.name}`}
                        onClick={() => edit(holiday)}
                      >
                        <Pencil size={17} />
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Delete ${holiday.name}`}
                        onClick={() => remove(holiday.id)}
                      >
                        <Trash2 size={17} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
