"use client";

import * as React from "react";
import { GripVerticalIcon } from "lucide-react";
import * as ResizablePrimitive from "react-resizable-panels";
import { cn } from "@/lib/utils";

function normalizePanelSize(
  size: number | string | undefined
): number | string | undefined {
  if (typeof size === "number" && size >= 0 && size <= 100) {
    return `${size}%`;
  }
  return size;
}

export interface ResizablePanelGroupProps extends Omit<
  ResizablePrimitive.GroupProps,
  "defaultLayout"
> {
  readonly autoSaveId?: string;
  readonly defaultLayout?: ResizablePrimitive.Layout;
}

function ResizablePanelGroup({
  className,
  autoSaveId,
  defaultLayout: propDefaultLayout,
  onLayoutChanged,
  ...props
}: ResizablePanelGroupProps): React.JSX.Element {
  const [initialLayout] = React.useState<ResizablePrimitive.Layout | undefined>(
    () => {
      if (propDefaultLayout) return propDefaultLayout;
      if (!autoSaveId || typeof window === "undefined") return undefined;
      try {
        const stored = localStorage.getItem(autoSaveId);
        if (stored) {
          return JSON.parse(stored) as ResizablePrimitive.Layout;
        }
      } catch {
        // Fallback on parse error
      }
      return undefined;
    }
  );

  const handleLayoutChanged = React.useCallback(
    (
      layout: ResizablePrimitive.Layout,
      meta: ResizablePrimitive.LayoutChangedMeta
    ) => {
      if (autoSaveId && typeof window !== "undefined") {
        try {
          localStorage.setItem(autoSaveId, JSON.stringify(layout));
        } catch {
          // Ignore localStorage errors (e.g. storage full)
        }
      }
      onLayoutChanged?.(layout, meta);
    },
    [autoSaveId, onLayoutChanged]
  );

  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(
        "flex h-full min-h-0 w-full flex-1 overflow-hidden aria-[orientation=vertical]:flex-col",
        className
      )}
      defaultLayout={initialLayout}
      onLayoutChanged={handleLayoutChanged}
      {...props}
    />
  );
}

const ResizablePanel = React.forwardRef<
  ResizablePrimitive.PanelImperativeHandle,
  ResizablePrimitive.PanelProps & {
    ref?: React.Ref<ResizablePrimitive.PanelImperativeHandle>;
  }
>(function ResizablePanel(
  {
    className,
    style,
    defaultSize,
    minSize,
    maxSize,
    collapsedSize,
    collapsedThreshold,
    panelRef: panelRefProp,
    ...props
  },
  ref
): React.JSX.Element {
  const effectiveRef = (ref ||
    panelRefProp) as React.Ref<ResizablePrimitive.PanelImperativeHandle>;
  return (
    <ResizablePrimitive.Panel
      data-slot="resizable-panel"
      panelRef={effectiveRef}
      defaultSize={normalizePanelSize(defaultSize)}
      minSize={normalizePanelSize(minSize)}
      maxSize={normalizePanelSize(maxSize)}
      collapsedSize={normalizePanelSize(collapsedSize)}
      collapsedThreshold={normalizePanelSize(collapsedThreshold)}
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col overflow-hidden",
        className
      )}
      style={{ overflow: "hidden", ...style }}
      {...props}
    />
  );
});
ResizablePanel.displayName = "ResizablePanel";

function ResizableHandle({
  withHandle,
  className,
  ...props
}: ResizablePrimitive.SeparatorProps & {
  readonly withHandle?: boolean;
}): React.JSX.Element {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        "group/handle relative flex w-1 shrink-0 cursor-col-resize items-center justify-center bg-border/40 transition-colors hover:bg-border data-[separator=active]:bg-primary after:absolute after:inset-y-0 after:start-1/2 after:w-2 after:-translate-x-1/2 aria-[orientation=horizontal]:h-1 aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:cursor-row-resize aria-[orientation=horizontal]:after:start-0 aria-[orientation=horizontal]:after:h-2 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:translate-x-0 aria-[orientation=horizontal]:after:-translate-y-1/2 [&[aria-orientation=horizontal]>div]:rotate-90 rtl:after:translate-x-1/2 rtl:aria-[orientation=horizontal]:after:-translate-x-0",
        className
      )}
      {...props}
    >
      {withHandle && (
        <div className="z-10 flex h-6 w-3.5 shrink-0 items-center justify-center rounded-xs border border-border bg-muted/90 text-muted-foreground shadow-2xs transition-colors group-hover/handle:border-primary/40 group-hover/handle:bg-surface-selected group-hover/handle:text-foreground group-data-[separator=active]/handle:border-primary group-data-[separator=active]/handle:bg-primary group-data-[separator=active]/handle:text-primary-foreground">
          <GripVerticalIcon className="size-2.5" />
        </div>
      )}
    </ResizablePrimitive.Separator>
  );
}

export type ImperativePanelHandle = ResizablePrimitive.PanelImperativeHandle;
export type ResizablePanelHandle = ResizablePrimitive.PanelImperativeHandle;
export type ResizablePanelSize = ResizablePrimitive.PanelSize;

export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
