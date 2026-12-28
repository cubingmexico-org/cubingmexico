"use client";

import { useEffect, useState } from "react";
import { Download, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import {
  competitionQrUrl,
  downloadCompetitionQrBlob,
  generateCompetitionQrPngBlob,
} from "@/lib/competition-qr";

export function LiveCompetitionQrButton({
  competitionId,
  competitionName,
}: {
  competitionId: string;
  competitionName: string;
}) {
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [failed, setFailed] = useState(false);
  const qrUrl = competitionQrUrl(competitionId);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let objectUrl: string | null = null;
    setFailed(false);
    setPreviewUrl(null);
    setBlob(null);

    generateCompetitionQrPngBlob(competitionId)
      .then((png) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(png);
        setBlob(png);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (cancelled) return;
        setFailed(true);
        toast.error("No se pudo generar el código QR.");
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, competitionId]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <QrCode />
          QR
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Código QR de la competencia</DialogTitle>
          <DialogDescription className="sr-only">
            Código QR para abrir esta competencia.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- local canvas blob preview
            <img
              src={previewUrl}
              alt={`Código QR de ${competitionName}`}
              width={256}
              height={256}
              className="size-64 rounded-md border bg-white"
            />
          ) : (
            <div className="flex size-64 items-center justify-center rounded-md border bg-muted text-sm text-muted-foreground">
              {failed ? "No se pudo generar el código QR." : "Generando…"}
            </div>
          )}
          <p className="break-all text-center text-sm text-muted-foreground">
            {qrUrl}
          </p>
        </div>
        <DialogFooter>
          <Button
            type="button"
            disabled={!blob}
            onClick={() => {
              if (!blob) return;
              downloadCompetitionQrBlob(competitionId, blob);
            }}
          >
            <Download />
            Descargar PNG
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
