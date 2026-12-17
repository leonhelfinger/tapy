"use client";

import * as React from "react";
import {
  AlertTriangleIcon,
  CopyIcon,
  RotateCcwIcon,
  CheckIcon,
} from "lucide-react";

interface EditorErrorBoundaryProps {
  readonly children: React.ReactNode;
  readonly fallbackContent?: string;
  readonly onReset?: () => void;
}

interface EditorErrorBoundaryState {
  readonly hasError: boolean;
  readonly error: Error | null;
  readonly recoveredContent: string;
  readonly isCopied: boolean;
}

export class EditorErrorBoundary extends React.Component<
  EditorErrorBoundaryProps,
  EditorErrorBoundaryState
> {
  public constructor(props: EditorErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      recoveredContent: "",
      isCopied: false,
    };
  }

  public static getDerivedStateFromError(
    error: Error
  ): Partial<EditorErrorBoundaryState> {
    return { hasError: true, error };
  }

  public override componentDidCatch(
    error: Error,
    errorInfo: React.ErrorInfo
  ): void {
    console.error(
      "[Tapy ErrorBoundary] Caught editor crash:",
      error,
      errorInfo
    );

    let recovered = this.props.fallbackContent ?? "";
    if (!recovered && typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("tapy_sheets_storage");
        if (raw) {
          const parsed = JSON.parse(raw);
          const activeId = parsed.activeSheetId;
          const active = parsed.sheets?.find(
            (s: { id: string }) => s.id === activeId
          );
          if (active?.content) {
            recovered = active.content;
          }
        }
      } catch (e) {
        console.warn(
          "[Tapy ErrorBoundary] Could not read localStorage snapshot:",
          e
        );
      }
    }

    this.setState({ recoveredContent: recovered });
  }

  private handleCopy = (): void => {
    if (this.state.recoveredContent && typeof navigator !== "undefined") {
      void navigator.clipboard
        .writeText(this.state.recoveredContent)
        .then(() => {
          this.setState({ isCopied: true });
          setTimeout(() => this.setState({ isCopied: false }), 2000);
        });
    }
  };

  private handleReset = (): void => {
    this.setState({ hasError: false, error: null, recoveredContent: "" });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-background p-6 text-foreground select-none">
          <div className="flex w-full max-w-xl flex-col gap-4 rounded-md border border-hairline bg-card p-6">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-md bg-amber-500/10 text-amber-400">
                <AlertTriangleIcon className="size-5" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-title font-medium tracking-[-0.015em] text-foreground">
                  Unerwarteter Editor-Fehler abgefangen
                </h2>
                <p className="text-ui text-muted-foreground">
                  Deine Notizen wurden sichergestellt. Du kannst den Text
                  kopieren oder den Editor im Safe-Mode neustarten.
                </p>
              </div>
            </div>

            {this.state.recoveredContent && (
              <div className="flex flex-col gap-1.5">
                <span className="text-meta font-mono text-muted-foreground uppercase tracking-[0.04em]">
                  Gesicherter Inhalt
                </span>
                <textarea
                  readOnly
                  value={this.state.recoveredContent}
                  className="h-32 w-full resize-none select-text rounded-md border border-hairline-strong bg-background p-2.5 font-mono text-ui text-foreground"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-hairline pt-2">
              {this.state.recoveredContent && (
                <button
                  type="button"
                  onClick={this.handleCopy}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-chip-border bg-chip-surface px-3 py-1.5 text-ui font-medium text-foreground transition-colors hover:bg-surface-hover"
                >
                  {this.state.isCopied ? (
                    <>
                      <CheckIcon className="size-3.5 text-emerald-400" />
                      Kopiert!
                    </>
                  ) : (
                    <>
                      <CopyIcon className="size-3.5" />
                      In Zwischenablage sichern
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-ui font-medium text-black hover:bg-white/90 transition-colors cursor-pointer"
              >
                <RotateCcwIcon className="size-3.5" />
                Editor zurücksetzen
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
