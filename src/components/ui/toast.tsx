"use client";

import * as React from "react";
import { CheckIcon } from "lucide-react";

interface ToastItem {
  readonly id: string;
  readonly message: string;
}

const toastListeners = new Set<(toasts: ReadonlyArray<ToastItem>) => void>();
let activeToasts: ReadonlyArray<ToastItem> = [];

export function showToast(message: string): void {
  const id = Math.random().toString(36).slice(2, 9);
  activeToasts = [...activeToasts, { id, message }];
  toastListeners.forEach((listener) => listener(activeToasts));

  setTimeout(() => {
    activeToasts = activeToasts.filter((t) => t.id !== id);
    toastListeners.forEach((listener) => listener(activeToasts));
  }, 2500);
}

export function ToastContainer(): React.JSX.Element {
  const [toasts, setToasts] = React.useState<ReadonlyArray<ToastItem>>([]);

  React.useEffect(() => {
    toastListeners.add(setToasts);
    return () => {
      toastListeners.delete(setToasts);
    };
  }, []);

  if (toasts.length === 0) return <></>;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-center gap-2 rounded-lg border border-hairline-overlay bg-popover px-3 py-2 text-ui font-medium text-popover-foreground transition-all"
        >
          <CheckIcon className="size-4 text-emerald-500 shrink-0" />
          <span>{toast.message}</span>
        </div>
      ))}
    </div>
  );
}
