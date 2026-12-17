"use client";

import * as React from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  TapySettings,
  addGlobalVariable,
  removeGlobalVariable,
  updateGlobalVariable,
  useT,
} from "@/lib/settings-store";

export function VariablesSettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const targetRemoveId =
    selectedId ??
    settings.globalVariables[settings.globalVariables.length - 1]?.id ??
    null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ui text-muted-foreground">
        {t("settings.variables.variablesIntro")}{" "}
        <code className="font-mono text-foreground">mwst</code>
      </p>
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                {t("settings.variables.variableNameColumn")}
              </TableHead>
              <TableHead>
                {t("settings.variables.variableValueColumn")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {settings.globalVariables.map((variable) => (
              <TableRow
                key={variable.id}
                data-state={selectedId === variable.id ? "selected" : undefined}
                onClick={() => setSelectedId(variable.id)}
              >
                <TableCell>
                  <Input
                    value={variable.name}
                    onChange={(event) =>
                      updateGlobalVariable(
                        variable.id,
                        "name",
                        event.target.value
                      )
                    }
                    aria-label={t("settings.variables.variableNameColumn")}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    value={variable.value}
                    onChange={(event) =>
                      updateGlobalVariable(
                        variable.id,
                        "value",
                        event.target.value
                      )
                    }
                    aria-label={t("settings.variables.variableValueColumn")}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={() => addGlobalVariable()}
              aria-label={
                settings.language === "en"
                  ? "Add variable"
                  : "Variable hinzufügen"
              }
            >
              <PlusIcon />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={targetRemoveId === null}
              onClick={() => {
                if (targetRemoveId) removeGlobalVariable(targetRemoveId);
                setSelectedId(null);
              }}
              aria-label={
                settings.language === "en"
                  ? "Remove variable"
                  : "Variable entfernen"
              }
            >
              <MinusIcon />
            </Button>
          </div>
          <span className="text-ui text-muted-foreground">
            {settings.globalVariables.length}{" "}
            {t("settings.variables.globalVariablesCount")}
          </span>
        </div>
      </div>
    </div>
  );
}
