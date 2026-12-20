import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The Tapy mark without its old blue tile. The black/white bitmaps match the
 * footer AppMenu and keep the geometric T legible in either theme.
 */
export function TapyMark(props: {
  readonly className?: string;
}): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        props.className
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/tapy-icon-black.png"
        alt=""
        className="size-full object-contain dark:hidden"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/tapy-icon-white.png"
        alt=""
        className="hidden size-full object-contain dark:block"
      />
    </span>
  );
}
