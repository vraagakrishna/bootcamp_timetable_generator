import { createDefaultMasterData } from "./defaults";
import { masterDataSchema } from "./schema";
import type { MasterData } from "../types";

export const MASTER_DATA_KEY = "master_data";

export function loadMasterData(): MasterData {
  const raw = localStorage.getItem(MASTER_DATA_KEY);
  if (!raw) {
    const defaults = createDefaultMasterData();
    saveMasterData(defaults);
    return defaults;
  }

  try {
    return masterDataSchema.parse(JSON.parse(raw)) as MasterData;
  } catch (error) {
    console.error("Could not load master data.", error);
    throw new Error(
      "The saved master_data is invalid. Download it from browser storage before clearing it, then upload a valid master_data.json file.",
    );
  }
}

export function saveMasterData(data: MasterData): MasterData {
  const withTimestamp: MasterData = {
    ...data,
    metadata: { ...data.metadata, updatedAt: new Date().toISOString() },
  };
  const validated = masterDataSchema.parse(withTimestamp) as MasterData;
  localStorage.setItem(MASTER_DATA_KEY, JSON.stringify(validated));
  return validated;
}

export function parseMasterData(raw: string): MasterData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }

  const result = masterDataSchema.safeParse(parsed);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new Error(
      `This is not a valid master_data file: ${first?.message ?? "Invalid structure."}`,
    );
  }
  return result.data as MasterData;
}

export function downloadMasterData(data: MasterData): void {
  const exported = {
    ...data,
    metadata: {
      ...data.metadata,
      exportedAt: new Date().toISOString(),
    },
  };
  const blob = new Blob([JSON.stringify(exported, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "master_data.json";
  link.click();
  URL.revokeObjectURL(url);
}

export function isReferencedByTimetables(id: string): boolean {
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith("timetable_")) continue;
    const value = localStorage.getItem(key);
    if (value?.includes(id)) return true;
  }
  return false;
}
