import { useRef, useState, type FormEvent } from "react";
import { Pencil, Trash2, UsersRound } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  ToggleChip,
} from "../../components/ui";
import { MonthPicker } from "../../components/MonthPicker";
import { isReferencedByTimetables } from "../../data/storage";
import { createId, formatMonth, normalizeName } from "../../lib/utils";
import type { Group, Weekday } from "../../types";
import {
  canReplaceForm,
  focusFirstInvalidField,
  useUnsavedChanges,
  type MasterPageProps,
} from "./shared";

const weekdayTeachingDays: Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
];
const weekendTeachingDays: Weekday[] = ["Saturday", "Sunday"];
const emptyForm = () => ({
  id: null as string | null,
  number: "",
  startMonth: "",
  days: ["Monday", "Wednesday"] as Weekday[],
});

interface GroupErrors {
  number?: string;
  startMonth?: string[];
  days?: string;
}

export function GroupsPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [errors, setErrors] = useState<GroupErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const weekendTimetablesEnabled =
    data.settings.weekendTimetablesEnabled === true;
  const groupsByStartMonth = [...data.groups].sort(
    (first, second) =>
      first.startMonth.localeCompare(second.startMonth) ||
      first.number.localeCompare(second.number, "en-ZA", { numeric: true }),
  );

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
    const nextErrors: GroupErrors = {};
    if (!normalizeName(form.number)) {
      nextErrors.number = "Enter a group number or identifier.";
    } else if (
      data.groups.some(
        (group) =>
          group.id !== form.id &&
          normalizeName(group.number) === normalizeName(form.number),
      )
    ) {
      nextErrors.number = "A group with this identifier already exists.";
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(form.startMonth))
      nextErrors.startMonth = ["Choose the group start month and year."];
    if (form.days.length === 0)
      nextErrors.days = "Choose at least one preferred teaching day.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstInvalidField(formRef);
      return;
    }

    const group: Group = {
      id: form.id ?? createId("group"),
      number: form.number.trim(),
      startMonth: form.startMonth,
      preferredTeachingDays: form.days,
    };
    updateData((draft) => {
      const index = draft.groups.findIndex((item) => item.id === group.id);
      if (index >= 0) draft.groups[index] = group;
      else draft.groups.push(group);
    });
    notify(form.id ? "Group updated." : "Group added.");
    reset();
  };

  const edit = (group: Group) => {
    if (!canReplaceForm(formHasUnsavedChanges)) return;
    const editable = {
      id: group.id,
      number: group.number,
      startMonth: group.startMonth,
      days: group.preferredTeachingDays,
    };
    setForm(editable);
    setBaseline(editable);
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const remove = (id: string) => {
    if (isReferencedByTimetables(id)) {
      return notify(
        "This group is referenced by a timetable and cannot be deleted.",
        "error",
      );
    }
    if (!window.confirm("Delete this group permanently?")) return;
    updateData((draft) => {
      draft.groups = draft.groups.filter((group) => group.id !== id);
    });
    notify("Group deleted.");
  };

  return (
    <>
      <PageHeader
        title="Groups"
        description="Keep each cohort’s start month and normal teaching-day pattern. Monthly plans can override these days later."
      />

      <Card className="mb-6 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
            <UsersRound size={22} />
          </div>
          <h2 className="text-xl font-semibold">
            {form.id ? "Edit group" : "Add group"}
          </h2>
        </div>
        <form
          ref={formRef}
          onSubmit={submit}
          className="mt-5 scroll-mt-24 space-y-5"
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Group number" error={errors.number}>
              <Input
                aria-invalid={Boolean(errors.number)}
                value={form.number}
                onChange={(event) =>
                  setForm({ ...form, number: event.target.value })
                }
                placeholder="e.g. Group 5"
              />
            </Field>
            <Field label="Start month" error={errors.startMonth}>
              <MonthPicker
                ariaLabel="Start month and year"
                value={form.startMonth}
                onChange={(startMonth) => setForm({ ...form, startMonth })}
                ariaInvalid={Boolean(errors.startMonth)}
              />
            </Field>
          </div>
          <Field
            label="Preferred teaching days"
            error={errors.days}
            hint={
              weekendTimetablesEnabled
                ? "Friday is reserved for help sessions."
                : "Friday is reserved for help sessions; weekend timetables are off."
            }
          >
            <div
              role="group"
              tabIndex={errors.days ? -1 : undefined}
              aria-invalid={Boolean(errors.days)}
              className="flex flex-wrap gap-2 rounded-xl border border-ink-950/10 bg-paper p-3"
            >
              {weekdayTeachingDays.map((day) => (
                <ToggleChip
                  key={day}
                  checked={form.days.includes(day)}
                  onChange={() =>
                    setForm({
                      ...form,
                      days: form.days.includes(day)
                        ? form.days.filter((item) => item !== day)
                        : [...form.days, day],
                    })
                  }
                >
                  {day}
                </ToggleChip>
              ))}
              {weekendTimetablesEnabled &&
                weekendTeachingDays.map((day) => (
                  <ToggleChip
                    key={day}
                    checked={form.days.includes(day)}
                    onChange={() =>
                      setForm({
                        ...form,
                        days: form.days.includes(day)
                          ? form.days.filter((item) => item !== day)
                          : [...form.days, day],
                      })
                    }
                  >
                    {day}
                  </ToggleChip>
                ))}
            </div>
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="submit">{form.id ? "Save" : "Add group"}</Button>
            {form.id && (
              <Button variant="secondary" onClick={reset}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      {data.groups.length === 0 ? (
        <EmptyState title="No groups yet">
          Add a cohort when it joins the programme.
        </EmptyState>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-ink-950 text-sm text-white">
                <tr>
                  <th className="px-5 py-3 font-semibold">Group</th>
                  <th className="px-5 py-3 font-semibold">Start month</th>
                  <th className="px-5 py-3 font-semibold">Preferred days</th>
                  <th className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-950/10">
                {groupsByStartMonth.map((group) => (
                  <tr key={group.id} className="hover:bg-paper">
                    <td className="px-5 py-4 font-semibold">{group.number}</td>
                    <td className="px-5 py-4 text-ink-600">
                      {formatMonth(group.startMonth)}
                    </td>
                    <td className="px-5 py-4 text-ink-600">
                      {group.preferredTeachingDays.join(" & ")}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          aria-label={`Edit ${group.number}`}
                          onClick={() => edit(group)}
                        >
                          <Pencil size={17} />
                        </Button>
                        <Button
                          variant="ghost"
                          aria-label={`Delete ${group.number}`}
                          onClick={() => remove(group.id)}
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
      )}
    </>
  );
}
