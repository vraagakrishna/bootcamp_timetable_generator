import { useRef, useState, type FormEvent } from "react";
import { Pencil, Trash2, UsersRound } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  ToggleChip,
} from "../../components/ui";
import { isReferencedByTimetables } from "../../data/storage";
import { createId, formatMonth, normalizeName } from "../../lib/utils";
import type { Group, Weekday } from "../../types";
import { useUnsavedChanges, type MasterPageProps } from "./shared";

const weekdayTeachingDays: Weekday[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
];
const weekendTeachingDays: Weekday[] = ["Saturday", "Sunday"];
const monthOptions = [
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
  number: "",
  startMonthNumber: "",
  startYear: "",
  days: ["Monday", "Wednesday"] as Weekday[],
});

export function GroupsPage({
  data,
  updateData,
  notify,
  setUnsavedChanges,
}: MasterPageProps) {
  const [form, setForm] = useState(emptyForm);
  const [baseline, setBaseline] = useState(emptyForm);
  const [error, setError] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const weekendTimetablesEnabled =
    data.settings.weekendTimetablesEnabled === true;

  useUnsavedChanges(
    JSON.stringify(form) !== JSON.stringify(baseline),
    setUnsavedChanges,
  );

  const reset = () => {
    const empty = emptyForm();
    setForm(empty);
    setBaseline(empty);
    setError("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!normalizeName(form.number))
      return setError("Enter a group number or identifier.");
    if (
      data.groups.some(
        (group) =>
          group.id !== form.id &&
          normalizeName(group.number) === normalizeName(form.number),
      )
    )
      return setError("A group with this identifier already exists.");
    if (!form.startMonthNumber)
      return setError("Choose the group start month.");
    if (!/^\d{4}$/.test(form.startYear))
      return setError("Enter a four-digit start year.");
    if (form.days.length === 0)
      return setError("Choose at least one preferred teaching day.");

    const group: Group = {
      id: form.id ?? createId("group"),
      number: form.number.trim(),
      startMonth: `${form.startYear}-${form.startMonthNumber}`,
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
    const editable = {
      id: group.id,
      number: group.number,
      startMonthNumber: group.startMonth.slice(5, 7),
      startYear: group.startMonth.slice(0, 4),
      days: group.preferredTeachingDays,
    };
    setForm(editable);
    setBaseline(editable);
    setError("");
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
            <Field label="Group number" error={error || undefined}>
              <Input
                value={form.number}
                onChange={(event) =>
                  setForm({ ...form, number: event.target.value })
                }
                placeholder="e.g. Group 5"
              />
            </Field>
            <Field label="Start month">
              <div className="grid grid-cols-[1.35fr_1fr] gap-2">
                <Select
                  aria-label="Start month"
                  value={form.startMonthNumber}
                  onChange={(event) =>
                    setForm({ ...form, startMonthNumber: event.target.value })
                  }
                >
                  <option value="">Month</option>
                  {monthOptions.map((month, index) => (
                    <option
                      key={month}
                      value={String(index + 1).padStart(2, "0")}
                    >
                      {month}
                    </option>
                  ))}
                </Select>
                <Input
                  aria-label="Start year"
                  type="number"
                  inputMode="numeric"
                  min="2000"
                  max="2100"
                  placeholder="Year"
                  value={form.startYear}
                  onChange={(event) =>
                    setForm({ ...form, startYear: event.target.value })
                  }
                />
              </div>
            </Field>
          </div>
          <Field
            label="Preferred teaching days"
            hint={
              weekendTimetablesEnabled
                ? "Friday is reserved for help sessions."
                : "Friday is reserved for help sessions; weekend timetables are off."
            }
          >
            <div className="flex flex-wrap gap-2 rounded-xl border border-ink-950/10 bg-paper p-3">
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
                {data.groups.map((group) => (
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
