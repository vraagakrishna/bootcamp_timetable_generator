import { useRef, useState, type ChangeEvent } from "react";
import { Database, Download, FileJson, Upload } from "lucide-react";
import { Button, Card, Notice, PageHeader } from "../../components/ui";
import { downloadMasterData, parseMasterData } from "../../data/storage";
import { getErrorMessage } from "../../lib/utils";
import type { MasterData } from "../../types";
import type { MasterPageProps } from "./shared";

export function DataPage({ data, updateData, notify }: MasterPageProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<MasterData | null>(null);
  const [pendingFile, setPendingFile] = useState("");
  const [error, setError] = useState("");

  const selectFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setPending(null);
    if (file.size > 5 * 1024 * 1024)
      return setError("The selected file is larger than the 5 MB limit.");
    try {
      const parsed = parseMasterData(await file.text());
      setPending(parsed);
      setPendingFile(file.name);
    } catch (uploadError) {
      setError(getErrorMessage(uploadError));
    }
  };

  const replace = () => {
    if (!pending) return;
    updateData((draft) => {
      Object.assign(draft, pending);
    });
    setPending(null);
    setPendingFile("");
    notify("Master data imported successfully.");
  };

  return (
    <>
      <PageHeader
        title="Data files"
        description="Download or restore the complete master-data document stored under the exact browser key master_data."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
              <Download size={22} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Download master data</h2>
              <p className="text-sm text-ink-600">Creates master_data.json</p>
            </div>
          </div>
          <div className="my-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ["Topics", data.mainTopics.length],
              ["Instructors", data.instructors.length],
              ["Groups", data.groups.length],
              ["Holidays", data.holidays.length],
              ["Groupings", data.monthGroupings.length],
              ["Schema", `v${data.schemaVersion}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-paper p-3">
                <span className="block text-sm text-ink-600">{label}</span>
                <strong className="text-xl">{value}</strong>
              </div>
            ))}
          </div>
          <Notice tone="warning">
            This file contains instructor information and pay rates. Store it
            only in a location controlled by your organisation.
          </Notice>
          <Button
            className="mt-5 w-full"
            onClick={() => {
              downloadMasterData(data);
              notify("master_data.json downloaded.");
            }}
          >
            <Download size={18} /> Download master_data.json
          </Button>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-leaf-100 p-2.5 text-leaf-700">
              <Upload size={22} />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Upload master data</h2>
              <p className="text-sm text-ink-600">
                Validate before replacing current data
              </p>
            </div>
          </div>
          <div className="mt-6 rounded-xl border-2 border-dashed border-ink-950/15 bg-paper p-8 text-center">
            <FileJson className="mx-auto text-leaf-700" size={34} />
            <p className="mt-3 font-semibold">
              Choose a valid master_data JSON file
            </p>
            <p className="mt-1 text-sm text-ink-600">Maximum file size: 5 MB</p>
            <input
              ref={inputRef}
              type="file"
              accept="application/json,.json"
              onChange={selectFile}
              className="hidden"
            />
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => inputRef.current?.click()}
            >
              Choose file
            </Button>
          </div>
          {error && (
            <p className="mt-4 rounded-xl bg-red-50 p-4 text-sm font-medium text-red-700">
              {error}
            </p>
          )}
          {pending && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="font-semibold text-amber-950">
                Ready to import {pendingFile}
              </p>
              <p className="mt-1 text-sm leading-6 text-amber-900">
                This will replace all current master data with{" "}
                {pending.mainTopics.length} topics, {pending.instructors.length}{" "}
                instructors, {pending.groups.length} groups and{" "}
                {pending.holidays.length} holidays. Existing browser-local
                timetables are not changed, so they will only remain usable if
                they reference this matching master data.
              </p>
              <div className="mt-4 flex gap-2">
                <Button onClick={replace}>Confirm replacement</Button>
                <Button variant="secondary" onClick={() => setPending(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <div className="flex gap-3">
          <Database className="mt-0.5 shrink-0 text-leaf-700" size={20} />
          <div>
            <h2 className="font-semibold">Browser-local storage</h2>
            <p className="mt-1 text-sm leading-6 text-ink-600">
              This application has no server or shared database. The master_data
              record belongs only to this browser profile and device. Download
              it regularly so it can be restored elsewhere.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}
