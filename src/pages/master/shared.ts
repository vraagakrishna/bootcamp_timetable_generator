import { useEffect } from "react";
import type { MasterData } from "../../types";

export interface MasterPageProps {
  data: MasterData;
  updateData: (mutate: (draft: MasterData) => void) => void;
  notify: (message: string, tone?: "success" | "error") => void;
  setUnsavedChanges: (hasUnsavedChanges: boolean) => void;
}

export function useUnsavedChanges(
  hasUnsavedChanges: boolean,
  setUnsavedChanges: (hasUnsavedChanges: boolean) => void,
) {
  useEffect(() => {
    setUnsavedChanges(hasUnsavedChanges);
  }, [hasUnsavedChanges, setUnsavedChanges]);

  useEffect(
    () => () => {
      setUnsavedChanges(false);
    },
    [setUnsavedChanges],
  );
}
