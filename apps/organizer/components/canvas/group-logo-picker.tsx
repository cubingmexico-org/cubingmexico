"use client";

import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Label } from "@workspace/ui/components/label";
import type { PersonCommunity } from "@/types/wcif";

interface GroupLogoPickerProps {
  label: string;
  emptyHint: string;
  anyHint: string;
  selectedHint: string;
  groups: PersonCommunity[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

/**
 * Pick which groups (communities or sponsors) may supply a badge's logo.
 * Nothing selected = any: each person gets the logo of their first group.
 */
export function GroupLogoPicker({
  label,
  emptyHint,
  anyHint,
  selectedHint,
  groups,
  selectedIds,
  onChange,
}: GroupLogoPickerProps) {
  const toggle = (id: string, checked: boolean) =>
    onChange(
      checked
        ? [...selectedIds, id]
        : selectedIds.filter((selected) => selected !== id),
    );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs">{label}</Label>
        {selectedIds.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => onChange([])}
          >
            Limpiar
          </Button>
        )}
      </div>
      {groups.length === 0 ? (
        <p className="text-xs text-muted-foreground">{emptyHint}</p>
      ) : (
        <>
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-1">
            {groups.map((group) => {
              const logo = group.icon || group.image;
              const id = `group-logo-${group.id}`;
              return (
                <div
                  key={group.id}
                  className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-muted"
                >
                  <Checkbox
                    id={id}
                    checked={selectedIds.includes(group.id)}
                    onCheckedChange={(checked) =>
                      toggle(group.id, checked === true)
                    }
                  />
                  {logo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote logos of unknown size
                    <img
                      src={logo}
                      alt=""
                      className="size-6 shrink-0 rounded object-contain"
                    />
                  ) : (
                    <span className="size-6 shrink-0 rounded bg-muted" />
                  )}
                  <Label
                    htmlFor={id}
                    className="min-w-0 flex-1 cursor-pointer truncate text-xs font-normal"
                  >
                    {group.name}
                  </Label>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {selectedIds.length === 0 ? anyHint : selectedHint}
          </p>
        </>
      )}
    </div>
  );
}
