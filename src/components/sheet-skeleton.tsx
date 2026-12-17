"use client";

import * as React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface SheetSkeletonProps {
  readonly className?: string;
  readonly isRightOpen?: boolean;
}

export function SheetSkeleton({
  className,
  isRightOpen = true,
}: SheetSkeletonProps): React.JSX.Element {
  const skeletonRows = React.useMemo(
    () => [
      { textWidth: "w-2/5", hasResult: false },
      { textWidth: "w-0", hasResult: false }, // blank line
      { textWidth: "w-3/5", hasResult: true, resultWidth: "w-20" },
      { textWidth: "w-1/2", hasResult: true, resultWidth: "w-16" },
      { textWidth: "w-4/5", hasResult: true, resultWidth: "w-24" },
      { textWidth: "w-0", hasResult: false },
      { textWidth: "w-2/3", hasResult: true, resultWidth: "w-20" },
      { textWidth: "w-3/4", hasResult: true, resultWidth: "w-24" },
      { textWidth: "w-0", hasResult: false },
      { textWidth: "w-1/3", hasResult: true, resultWidth: "w-16" },
      { textWidth: "w-3/5", hasResult: true, resultWidth: "w-28" },
      { textWidth: "w-0", hasResult: false },
      { textWidth: "w-1/4", hasResult: true, resultWidth: "w-20" },
      { textWidth: "w-2/5", hasResult: true, resultWidth: "w-24" },
    ],
    []
  );

  return (
    <div
      role="status"
      aria-label="Loading sheet..."
      className={cn(
        "flex h-full min-h-0 flex-1 overflow-hidden select-none animate-in fade-in duration-200 bg-background",
        className
      )}
    >
      {/* Editor Skeleton Area */}
      <div className="flex h-full min-h-0 flex-1 flex-col bg-background overflow-hidden">
        {/* Subheader Skeleton */}
        <div className="w-full h-(--height-bar) flex items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-12 rounded-sm opacity-40" />
            <Skeleton className="h-4 w-28 rounded-sm opacity-50" />
          </div>
          <Skeleton className="h-5 w-16 rounded-md opacity-40" />
        </div>

        <div className="flex h-full min-h-0 flex-1 overflow-hidden">
          {/* Line Numbers Gutter */}
          <div className="flex flex-col items-end gap-3 px-3 pt-4 w-12 shrink-0 border-r border-border/20">
            {skeletonRows.map((_, i) => (
              <Skeleton key={i} className="h-4 w-4 rounded-xs opacity-40" />
            ))}
          </div>

          {/* Editor Lines */}
          <div className="flex flex-col gap-3 flex-1 px-4 pt-4 overflow-hidden">
            {skeletonRows.map((row, i) =>
              row.textWidth === "w-0" ? (
                <div key={i} className="h-4" />
              ) : (
                <Skeleton
                  key={i}
                  className={cn("h-4 rounded-md opacity-60", row.textWidth)}
                />
              )
            )}
          </div>
        </div>
      </div>

      {/* Results Column Skeleton Area */}
      {isRightOpen && (
        <div className="flex flex-col justify-between w-[25%] min-w-[180px] max-w-[320px] shrink-0 border-l border-hairline bg-muted/5 px-4 pb-4">
          <div className="h-9 shrink-0" />
          <div className="flex flex-col items-end gap-3 w-full pt-4">
            {skeletonRows.map((row, i) =>
              row.hasResult ? (
                <Skeleton
                  key={i}
                  className={cn(
                    "h-4 rounded-md opacity-75",
                    row.resultWidth ?? "w-16"
                  )}
                />
              ) : (
                <div key={i} className="h-4" />
              )
            )}
          </div>

          {/* Floating Total Skeleton */}
          <div className="flex justify-end pt-4">
            <Skeleton className="h-8 w-32 rounded-md opacity-80" />
          </div>
        </div>
      )}
    </div>
  );
}
