import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarClock,
  CalendarRange,
  ChevronDown,
  Database,
  FileJson2,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Settings2,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";
import { Button, Toast } from "./components/ui";
import { createDefaultMasterData } from "./data/defaults";
import {
  loadMasterData,
  MASTER_DATA_KEY,
  parseMasterData,
  saveMasterData,
} from "./data/storage";
import { getErrorMessage } from "./lib/utils";
import { DataPage } from "./pages/master/DataPage";
import { GroupsPage } from "./pages/master/GroupsPage";
import { HolidaysPage } from "./pages/master/HolidaysPage";
import { InstructorsPage } from "./pages/master/InstructorsPage";
import { MonthGroupingsPage } from "./pages/master/MonthGroupingsPage";
import { OverviewPage } from "./pages/master/OverviewPage";
import { SettingsPage } from "./pages/master/SettingsPage";
import { TopicsPage } from "./pages/master/TopicsPage";
import { PlanningPage } from "./pages/planning/PlanningPage";
import type { MasterData, MasterSection } from "./types";

const overviewNavigation = {
  id: "overview",
  label: "Overview",
  icon: LayoutDashboard,
} as const;

const planningNavigation = {
  id: "planning",
  label: "Planning",
  icon: CalendarClock,
} as const;

const masterDataNavigation = [
  { id: "topics", label: "Topics", icon: GraduationCap },
  { id: "instructors", label: "Instructors", icon: UserRound },
  { id: "groups", label: "Groups", icon: UsersRound },
  { id: "holidays", label: "Holidays", icon: CalendarDays },
  { id: "month-groupings", label: "Month Groupings", icon: CalendarRange },
  { id: "settings", label: "System Settings", icon: Settings2 },
] satisfies Array<{
  id: MasterSection;
  label: string;
  icon: typeof LayoutDashboard;
}>;

const dataNavigation = {
  id: "data",
  label: "Data Files",
  icon: FileJson2,
} as const;

const navigation = [
  overviewNavigation,
  planningNavigation,
  ...masterDataNavigation,
  dataNavigation,
] satisfies Array<{
  id: MasterSection;
  label: string;
  icon: typeof LayoutDashboard;
}>;

function readSection(): MasterSection {
  const section = window.location.hash.replace("#/", "") as MasterSection;
  return navigation.some((item) => item.id === section) ? section : "overview";
}

function App() {
  const [loadError, setLoadError] = useState("");
  const [data, setData] = useState<MasterData>(() => {
    try {
      return loadMasterData();
    } catch (error) {
      setTimeout(() => setLoadError(getErrorMessage(error)), 0);
      return createDefaultMasterData();
    }
  });
  const lastMasterDataUpdateRef = useRef(data.metadata.updatedAt);
  const masterDataChannelRef = useRef<BroadcastChannel | null>(null);
  const [section, setSection] = useState<MasterSection>(readSection);
  const [masterDataOpen, setMasterDataOpen] = useState(() =>
    masterDataNavigation.some((item) => item.id === readSection()),
  );
  const sectionRef = useRef(section);
  const unsavedChangesRef = useRef(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    tone: "success" | "error";
  } | null>(null);

  const markUnsavedChanges = useCallback((hasChanges: boolean) => {
    unsavedChangesRef.current = hasChanges;
    setHasUnsavedChanges(hasChanges);
  }, []);

  useEffect(() => {
    const syncLocation = () => {
      const next = readSection();
      if (next === sectionRef.current) return;
      if (
        unsavedChangesRef.current &&
        !window.confirm(
          "You have unsaved changes. Leave this page and discard them?",
        )
      ) {
        window.history.replaceState(null, "", `#/${sectionRef.current}`);
        return;
      }
      markUnsavedChanges(false);
      sectionRef.current = next;
      setSection(next);
      setMobileOpen(false);
    };
    window.addEventListener("hashchange", syncLocation);
    window.addEventListener("popstate", syncLocation);
    return () => {
      window.removeEventListener("hashchange", syncLocation);
      window.removeEventListener("popstate", syncLocation);
    };
  }, [markUnsavedChanges]);

  useEffect(() => {
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!unsavedChangesRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    lastMasterDataUpdateRef.current = data.metadata.updatedAt;
  }, [data.metadata.updatedAt]);

  useEffect(() => {
    const syncMasterData = (event: StorageEvent) => {
      if (event.key !== MASTER_DATA_KEY || !event.newValue) return;
      applyExternalMasterData(event.newValue);
    };
    const applyExternalMasterData = (raw: string) => {
      try {
        const externalData = parseMasterData(raw);
        if (
          externalData.metadata.updatedAt === lastMasterDataUpdateRef.current
        ) {
          return;
        }
        lastMasterDataUpdateRef.current = externalData.metadata.updatedAt;
        setData(externalData);
        setToast({
          message: "Master data updated from another tab.",
          tone: "success",
        });
      } catch (error) {
        setToast({
          message: `Another tab saved invalid master data: ${getErrorMessage(error)}`,
          tone: "error",
        });
      }
    };
    const channel =
      "BroadcastChannel" in window
        ? new BroadcastChannel("bootcamp-master-data")
        : null;
    masterDataChannelRef.current = channel;
    if (channel) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        applyExternalMasterData(JSON.stringify(event.data));
      };
    }
    window.addEventListener("storage", syncMasterData);
    return () => {
      window.removeEventListener("storage", syncMasterData);
      channel?.close();
      if (masterDataChannelRef.current === channel) {
        masterDataChannelRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [section]);

  useEffect(() => {
    if (masterDataNavigation.some((item) => item.id === section)) {
      setMasterDataOpen(true);
    }
  }, [section]);

  const notify = (message: string, tone: "success" | "error" = "success") => {
    setToast({ message, tone });
  };

  const updateData = (mutate: (draft: MasterData) => void) => {
    try {
      const draft = structuredClone(data);
      mutate(draft);
      const saved = saveMasterData(draft);
      lastMasterDataUpdateRef.current = saved.metadata.updatedAt;
      setData(saved);
      masterDataChannelRef.current?.postMessage(saved);
    } catch (error) {
      notify(getErrorMessage(error), "error");
    }
  };

  const navigate = (next: MasterSection) => {
    if (next === sectionRef.current) {
      setMobileOpen(false);
      return;
    }
    if (
      unsavedChangesRef.current &&
      !window.confirm(
        "You have unsaved changes. Leave this page and discard them?",
      )
    ) {
      return;
    }
    markUnsavedChanges(false);
    window.history.pushState(null, "", `#/${next}`);
    sectionRef.current = next;
    setSection(next);
    setMobileOpen(false);
  };

  if (loadError) {
    return (
      <RecoveryScreen
        error={loadError}
        onRecovered={(recovered) => {
          setData(saveMasterData(recovered));
          setLoadError("");
        }}
      />
    );
  }

  const pageProps = {
    data,
    updateData,
    notify,
    setUnsavedChanges: markUnsavedChanges,
  };
  const pages: Record<MasterSection, React.ReactNode> = {
    overview: <OverviewPage {...pageProps} onNavigate={navigate} />,
    planning: (
      <PlanningPage
        data={data}
        updateData={updateData}
        notify={notify}
        setUnsavedChanges={markUnsavedChanges}
      />
    ),
    topics: <TopicsPage {...pageProps} />,
    instructors: <InstructorsPage {...pageProps} />,
    groups: <GroupsPage {...pageProps} />,
    holidays: <HolidaysPage {...pageProps} />,
    "month-groupings": <MonthGroupingsPage {...pageProps} />,
    settings: <SettingsPage {...pageProps} />,
    data: <DataPage {...pageProps} />,
  };

  return (
    <div className="min-h-screen bg-paper">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 transform bg-ink-950 text-white transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-white/10 px-6 py-6">
            <button
              onClick={() => navigate("overview")}
              className="flex items-center gap-3 text-left"
            >
              <img
                src={`${import.meta.env.BASE_URL}bootcamp-timetable-logo.png`}
                alt=""
                className="h-11 w-11 shrink-0 object-contain"
              />
              <span>
                <span className="block text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">
                  Bootcamp
                </span>
                <span className="mt-1 block text-lg font-semibold">
                  Timetable Studio
                </span>
              </span>
            </button>
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded p-2 hover:bg-white/10 lg:hidden"
              aria-label="Close navigation"
            >
              <X size={20} />
            </button>
          </div>
          <nav
            className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
            aria-label="Primary navigation"
          >
            <button
              onClick={() => navigate(overviewNavigation.id)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition ${section === overviewNavigation.id ? "bg-white text-ink-950" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              <LayoutDashboard size={19} /> {overviewNavigation.label}
            </button>

            <button
              onClick={() => navigate(planningNavigation.id)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition ${section === planningNavigation.id ? "bg-white text-ink-950" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              <CalendarClock size={19} /> {planningNavigation.label}
            </button>

            <button
              type="button"
              aria-expanded={masterDataOpen}
              aria-controls="master-data-navigation"
              onClick={() => setMasterDataOpen((open) => !open)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <Database size={19} />
              <span className="flex-1">Master Data</span>
              <ChevronDown
                size={17}
                className={`transition-transform ${masterDataOpen ? "rotate-180" : ""}`}
              />
            </button>

            {masterDataOpen && (
              <div
                id="master-data-navigation"
                className="ml-5 space-y-1 border-l border-white/15 pl-3"
              >
                {masterDataNavigation.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition ${active ? "bg-white text-ink-950" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
                    >
                      <Icon size={18} /> {item.label}
                    </button>
                  );
                })}
              </div>
            )}

            <button
              onClick={() => navigate(dataNavigation.id)}
              className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold transition ${section === dataNavigation.id ? "bg-white text-ink-950" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              <FileJson2 size={19} /> {dataNavigation.label}
            </button>
          </nav>
          <div className="border-t border-white/10 p-4">
            <div className="rounded-xl bg-white/5 p-3 text-xs leading-5 text-white/60">
              <strong className="block text-white">Saved locally</strong>
              master_data · schema v{data.schemaVersion}
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button
          className="fixed inset-0 z-30 bg-ink-950/50 lg:hidden"
          aria-label="Close navigation overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ink-950/10 bg-paper/90 px-4 backdrop-blur sm:px-7 lg:px-10">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 hover:bg-ink-950/5 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu size={22} />
          </button>
          <div className="ml-auto flex items-center gap-2 text-sm text-ink-600">
            <span
              className={`h-2 w-2 rounded-full ${
                hasUnsavedChanges ? "bg-amber-500" : "bg-emerald-500"
              }`}
            />
            <span>
              {hasUnsavedChanges ? "Unsaved changes" : "Saved locally"}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 lg:px-10 lg:py-10">
          {pages[section]}
        </main>
      </div>

      {toast && (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}

function RecoveryScreen({
  error,
  onRecovered,
}: {
  error: string;
  onRecovered: (data: MasterData) => void;
}) {
  const [uploadError, setUploadError] = useState("");

  const downloadRaw = () => {
    const raw = localStorage.getItem(MASTER_DATA_KEY) ?? "";
    const blob = new Blob([raw], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "master_data_recovery.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper p-5">
      <div className="w-full max-w-xl rounded-2xl border border-red-200 bg-white p-7 shadow-xl">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-red-700">
          Recovery required
        </p>
        <h1 className="mt-2 text-3xl font-semibold">
          master_data could not be loaded
        </h1>
        <p className="mt-3 leading-7 text-ink-600">{error}</p>
        {uploadError && (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {uploadError}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={downloadRaw}>
            Download raw recovery file
          </Button>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-xl bg-ink-950 px-4 text-sm font-semibold text-white hover:bg-leaf-700">
            Upload valid master_data.json
            <input
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                try {
                  onRecovered(parseMasterData(await file.text()));
                } catch (uploadFailure) {
                  setUploadError(getErrorMessage(uploadFailure));
                }
              }}
            />
          </label>
        </div>
      </div>
    </main>
  );
}

export default App;
