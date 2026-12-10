import {
  CalendarDays,
  CalendarRange,
  Database,
  GraduationCap,
  Settings2,
  UsersRound,
} from "lucide-react";
import { Card, Notice, PageHeader } from "../../components/ui";
import type { MasterSection } from "../../types";
import type { MasterPageProps } from "./shared";

export function OverviewPage({
  data,
  notify: _notify,
  updateData: _updateData,
  onNavigate,
}: MasterPageProps & { onNavigate: (section: MasterSection) => void }) {
  const cards = [
    {
      label: "Main topics",
      value: data.mainTopics.length,
      detail: `${data.mainTopics.flatMap((topic) => topic.subTopics).length} sub topics`,
      icon: GraduationCap,
      section: "topics" as const,
    },
    {
      label: "Instructors",
      value: data.instructors.length,
      detail: `${data.instructors.filter((item) => item.roles.teaching).length} can teach`,
      icon: UsersRound,
      section: "instructors" as const,
    },
    {
      label: "Groups",
      value: data.groups.length,
      detail: "Cohorts in master data",
      icon: UsersRound,
      section: "groups" as const,
    },
    {
      label: "Holidays",
      value: data.holidays.length,
      detail: "Dates and date ranges",
      icon: CalendarDays,
      section: "holidays" as const,
    },
    {
      label: "Month groupings",
      value: data.monthGroupings.length,
      detail: "Combined planning periods",
      icon: CalendarRange,
      section: "month-groupings" as const,
    },
    {
      label: "Settings",
      value: `${data.settings.sessionStart}–${data.settings.sessionEnd}`,
      detail: "Standard session time",
      icon: Settings2,
      section: "settings" as const,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Master data"
        description="Set up the people, cohorts, subjects and rules that every timetable will depend on."
        action={
          <button
            onClick={() => onNavigate("data")}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-ink-950/15 bg-white px-4 text-sm font-semibold hover:border-leaf-600 hover:text-leaf-700"
          >
            <Database size={17} /> Download or upload data
          </button>
        }
      />
      <Notice tone="info">
        Your data is saved automatically in this browser under{" "}
        <code className="rounded bg-blue-100 px-1.5 py-0.5 font-mono">
          master_data
        </code>
        . It is not synced to another device.
      </Notice>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((item) => (
          <button
            key={item.label}
            onClick={() => onNavigate(item.section)}
            className="text-left"
          >
            <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:border-leaf-600 hover:shadow-lg">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink-600">
                    {item.label}
                  </p>
                  <p className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
                    {item.value}
                  </p>
                  <p className="mt-1 text-sm text-ink-600">{item.detail}</p>
                </div>
                <div className="rounded-xl bg-leaf-100 p-3 text-leaf-700">
                  <item.icon size={22} />
                </div>
              </div>
            </Card>
          </button>
        ))}
      </div>
      <Card className="mt-6 overflow-hidden bg-ink-950 text-white">
        <div className="grid md:grid-cols-[1fr_320px]">
          <div className="p-6 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-300">
              Setup progress
            </p>
            <h2 className="mt-2 text-2xl font-semibold">
              Ready for timetable planning
            </h2>
            <p className="mt-2 max-w-xl leading-7 text-white/70">
              Add at least one topic, instructor and group before building a
              monthly timetable. Planning supports past and future months,
              holiday resolutions, clash detection and automatic instructor
              assignment.
            </p>
            <button
              onClick={() => onNavigate("planning")}
              className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-ink-950 transition hover:bg-emerald-300"
            >
              Open Planning
            </button>
          </div>
          <div className="border-t border-white/10 bg-white/5 p-6 md:border-l md:border-t-0">
            <ul className="space-y-3 text-sm">
              {[
                ["Topics added", data.mainTopics.length > 0],
                ["Instructors added", data.instructors.length > 0],
                ["Groups added", data.groups.length > 0],
                ["Holidays reviewed", data.holidays.length > 0],
              ].map(([label, done]) => (
                <li
                  key={String(label)}
                  className="flex items-center justify-between gap-3"
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${done ? "bg-emerald-300 text-ink-950" : "bg-white/10 text-white/70"}`}
                  >
                    {done ? "Ready" : "Needed"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>
    </>
  );
}
