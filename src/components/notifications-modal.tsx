"use client";

import * as React from "react";
import { BellIcon, CheckIcon, UsersIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useNotifications } from "@/lib/auth/notifications-store";
import { accountsEnabled } from "@/lib/features";
import { useSettings } from "@/lib/settings-store";

export interface NotificationsModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

export function NotificationsModal(
  props: NotificationsModalProps
): React.JSX.Element | null {
  const { notifications, markAllAsRead, accept, dismiss } = useNotifications();
  const settings = useSettings();
  const isEnglish = settings.language === "en";

  React.useEffect(() => {
    if (props.open) {
      markAllAsRead();
    }
  }, [props.open, markAllAsRead]);

  // 1.0 is local-only: collaboration notifications do not exist.
  if (!accountsEnabled) return null;

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <BellIcon className="size-4 text-primary" />
            <DialogTitle>
              {isEnglish ? "Notifications" : "Mitteilungen"}
            </DialogTitle>
          </div>
          <DialogDescription>
            {isEnglish
              ? "Sheet invitations and team collaboration alerts."
              : "Einladungen zu Sheets und Team-Aktivitäten."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center text-ui text-muted-foreground">
              <BellIcon className="size-8 stroke-1 text-muted-foreground/40 mb-2" />
              <span>
                {isEnglish
                  ? "You have no notifications."
                  : "Keine neuen Mitteilungen vorhanden."}
              </span>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-2 rounded-md border border-border bg-chip-surface p-3"
              >
                <div className="flex items-start gap-2.5">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <UsersIcon className="size-4" />
                  </div>
                  <div className="flex flex-1 flex-col">
                    <span className="text-ui font-medium text-foreground">
                      {item.title}
                    </span>
                    <span className="text-ui text-muted-foreground">
                      {item.message}
                    </span>
                  </div>
                </div>
                {item.type === "sheet_invite" && (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => dismiss(item.id)}
                    >
                      <XIcon data-icon="inline-start" />
                      {isEnglish ? "Decline" : "Ablehnen"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => accept(item.id)}
                    >
                      <CheckIcon data-icon="inline-start" />
                      {isEnglish ? "Accept" : "Annehmen"}
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
