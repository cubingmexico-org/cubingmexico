"use client";

import type { Dispatch, SetStateAction } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { FileUploader } from "@/components/file-uploader";
import { useCanvasStore } from "@/lib/canvas-store";

export function BadgeBackgroundsCard({
  enableBackSide,
  files,
  setFiles,
  backFiles,
  setBackFiles,
}: {
  enableBackSide: boolean;
  files: File[];
  setFiles: Dispatch<SetStateAction<File[]>>;
  backFiles: File[];
  setBackFiles: Dispatch<SetStateAction<File[]>>;
}) {
  const syncBackgrounds = useCanvasStore((s) => s.syncBackgrounds);
  const setSyncBackgrounds = useCanvasStore((s) => s.setSyncBackgrounds);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {enableBackSide ? "Fondos del Gafete" : "Fondo del Gafete"}
        </CardTitle>
        <CardDescription>
          {enableBackSide
            ? "Sube las imágenes de fondo para el anverso y reverso del gafete."
            : "Sube una imagen de fondo para el gafete."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {enableBackSide && (
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="sync-backgrounds" className="text-sm">
              Mismo fondo en anverso y reverso
            </Label>
            <Switch
              id="sync-backgrounds"
              checked={syncBackgrounds}
              onCheckedChange={(checked) => {
                setSyncBackgrounds(Boolean(checked));
                if (checked) {
                  setBackFiles(files);
                }
              }}
            />
          </div>
        )}
        {enableBackSide && !syncBackgrounds && <Label>Fondo Anverso</Label>}
        <FileUploader
          files={files}
          setFiles={(next) => {
            setFiles((prev) => {
              const value = typeof next === "function" ? next(prev) : next;
              if (enableBackSide && syncBackgrounds) {
                setBackFiles(value);
              }
              return value;
            });
          }}
        />
        {enableBackSide && !syncBackgrounds && (
          <>
            <Label>Fondo Reverso</Label>
            <FileUploader files={backFiles} setFiles={setBackFiles} />
          </>
        )}
      </CardContent>
    </Card>
  );
}
