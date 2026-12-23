"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import type { DesignModule } from "@workspace/db/schema";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { ScrollArea } from "@workspace/ui/components/scroll-area";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { revalidateCompetitionDesigns } from "@/lib/design-cloud";
import type { DesignListItem } from "@/lib/design-schemas";

type DesignsResponse = {
  designs: DesignListItem[];
};

const fetcher = async <T,>(url: string): Promise<T> => {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error || "Request failed");
  }
  return res.json() as Promise<T>;
};

function formatUpdatedAt(iso: string): string {
  try {
    return new Intl.DateTimeFormat("es-MX", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export type DesignLibraryDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Only the shared template library uses a dialog now. */
  mode?: "templates";
  competitionId: string;
  module: DesignModule;
  /** Apply a cloned template to the editor. */
  onApply: (json: unknown, meta: { id: string; name: string }) => void;
  /** @deprecated Save/load no longer use this dialog. */
  getJson?: () => unknown;
};

export function DesignLibraryDialog({
  open,
  onOpenChange,
  competitionId,
  module,
  onApply,
}: DesignLibraryDialogProps): React.JSX.Element {
  const [busyId, setBusyId] = useState<string | null>(null);

  const listKey = open ? `/api/designs/templates?module=${module}` : null;

  const { data, error, isLoading } = useSWR<DesignsResponse>(listKey, fetcher);

  async function handleClone(id: string, templateName: string): Promise<void> {
    setBusyId(id);
    try {
      const res = await fetch(`/api/designs/${id}/clone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          competitionId,
          name: templateName,
        }),
      });

      const body = (await res.json().catch(() => null)) as {
        error?: string;
        design?: DesignListItem & { json: unknown };
      } | null;

      if (!res.ok || !body?.design) {
        throw new Error(body?.error || "No se pudo clonar la plantilla");
      }

      onApply(body.design.json, {
        id: body.design.id,
        name: body.design.name,
      });
      toast.success(`Plantilla aplicada: ${body.design.name}`);
      await revalidateCompetitionDesigns(competitionId);
      onOpenChange(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Error al clonar la plantilla",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Plantillas</DialogTitle>
          <DialogDescription>
            Clona una plantilla compartida a esta competencia y ábrela en el
            editor.
          </DialogDescription>
        </DialogHeader>

        <div className="min-w-0 py-2">
          {isLoading ? (
            <ul className="flex h-72 flex-col gap-2">
              {Array.from({ length: 4 }, (_, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-8 w-14 shrink-0 rounded-md" />
                </li>
              ))}
            </ul>
          ) : error ? (
            <p className="py-6 text-center text-sm text-destructive">
              {error.message}
            </p>
          ) : !data?.designs.length ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No hay plantillas disponibles para este módulo.
            </p>
          ) : (
            <ScrollArea className="h-72 pr-3 [&_[data-radix-scroll-area-viewport]>div]:block!">
              <ul className="flex flex-col gap-2">
                {data.designs.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {item.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatUpdatedAt(item.updatedAt)} · {item.ownerScope}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleClone(item.id, item.name)}
                    >
                      {busyId === item.id ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        "Usar"
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
