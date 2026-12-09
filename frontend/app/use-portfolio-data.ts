"use client";

import { useEffect, useState } from "react";

type Result<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "missing" | "error" };

export function usePortfolioData<T>(url: string, initialData?: T) {
  const [result, setResult] = useState<Result<T>>(() => initialData === undefined
    ? { status: "loading" }
    : { status: "ready", data: initialData });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (initialData !== undefined) return;

    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    void fetch(url, { signal, cache: "no-store" })
      .then(async (response) => {
        const next: Result<T> = response.ok
          ? { status: "ready", data: await response.json() as T }
          : { status: response.status === 404 ? "missing" : "error" };
        if (!controller.signal.aborted) setResult(next);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ status: "error" });
      });

    return () => controller.abort();
  }, [attempt, initialData, url]);

  function retry() {
    setResult({ status: "loading" });
    setAttempt((current) => current + 1);
  }

  return { result, retry };
}
