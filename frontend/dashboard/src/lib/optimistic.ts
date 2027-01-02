export interface OptimisticUpdateOptions {
  /** Apply the optimistic UI change synchronously. */
  apply: () => void;
  /** Roll back the optimistic change if the commit fails. */
  revert: () => void;
  /** Persist the change; may reject for transient/validation failures. */
  commit: () => Promise<void> | void;
  onError?: (error: unknown) => void;
  onSuccess?: () => void;
}

/**
 * Optimistic UI helper: show the new state immediately, roll back if the
 * write fails, and always surface the failure through onError.
 */
export async function runOptimisticUpdate({
  apply,
  revert,
  commit,
  onError,
  onSuccess,
}: OptimisticUpdateOptions): Promise<boolean> {
  apply();
  try {
    await commit();
    onSuccess?.();
    return true;
  } catch (error) {
    revert();
    onError?.(error);
    return false;
  }
}

export function describeError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}
