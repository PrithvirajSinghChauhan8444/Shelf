import { useEffect } from "react";

/**
 * Warns before a browser unload when local edits have not been committed.
 * Also mirrors dirty state onto <body data-unsaved="true"> for styling/observability.
 */
export function useUnsavedChangesGuard(dirty: boolean, message = "You have unsaved changes. Leave anyway?"): void {
  useEffect(() => {
    if (!dirty) {
      document.body.removeAttribute("data-unsaved");
      return;
    }
    document.body.setAttribute("data-unsaved", "true");
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;
      return message;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.body.removeAttribute("data-unsaved");
    };
  }, [dirty, message]);
}
