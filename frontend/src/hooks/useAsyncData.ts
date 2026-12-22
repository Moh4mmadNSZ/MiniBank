import { useCallback, useEffect, useRef, useState } from "react";
import { isApiError } from "../api/errors";

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: unknown | null;
  /** Re-runs the loader; safe to call from retry buttons. */
  refetch: () => void;
}

type FetchState<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; error: unknown };

/**
 * Minimal data-fetching hook with cancellation on unmount and retry.
 * No caching layer: the dataset here is small and explicit refetches
 * after mutations keep the UI honest.
 */
export function useAsyncData<T>(loader: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const [state, setState] = useState<FetchState<T>>({ status: "loading" });
  const [tick, setTick] = useState(0);
  const runId = useRef(0);

  const refetch = useCallback(() => {
    // Called from event handlers (retry buttons): show loading while refetching.
    setState({ status: "loading" });
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const id = ++runId.current;
    const controller = new AbortController();

    loader(controller.signal)
      .then((data) => {
        if (runId.current !== id) return; // a newer request superseded this one
        setState({ status: "ready", data });
      })
      .catch((err: unknown) => {
        if (runId.current !== id) return;
        if (isApiError(err) && err.kind === "aborted") return; // intentional cancellation
        setState({ status: "error", error: err });
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  return {
    data: state.status === "ready" ? state.data : null,
    loading: state.status === "loading",
    error: state.status === "error" ? state.error : null,
    refetch,
  };
}