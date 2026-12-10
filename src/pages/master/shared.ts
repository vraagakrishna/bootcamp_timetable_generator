import { useEffect, type RefObject } from "react";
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

export function canReplaceForm(hasUnsavedChanges: boolean): boolean {
  if (!hasUnsavedChanges) return true;
  window.alert(
    "This form has unsaved changes. Save or cancel them before editing another record.",
  );
  return false;
}

export function focusFirstInvalidField(
  formRef: RefObject<HTMLFormElement | null>,
) {
  window.requestAnimationFrame(() => {
    const firstInvalid = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    if (!firstInvalid) return;
    firstInvalid.scrollIntoView({ behavior: "smooth", block: "center" });
    firstInvalid.focus({ preventScroll: true });
  });
}
