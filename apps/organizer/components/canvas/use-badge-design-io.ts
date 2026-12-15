"use client";

import { toast } from "sonner";
import { useCanvasStore } from "@/lib/canvas-store";
import { dataUrlToFile } from "@/lib/data-url-file";
import { reportError } from "@workspace/shared/report-error";
import { DEFAULT_BADGE_DESIGN } from "@/data/badges";
import type { BadgeDesignFile } from "@/types/canvas";

const IMPORT_ERROR_MESSAGE =
  "Error al importar el diseño. Verifica que el archivo sea válido.";

export type BadgeBackgroundFiles = {
  front: File[];
  back: File[];
};

/** Reads, writes and resets the badge design held in the canvas store. */
export function useBadgeDesignIO(
  competitionId: string,
  options?: {
    onBackgroundFiles?: (files: BadgeBackgroundFiles) => void;
  },
) {
  const {
    elements,
    canvasWidth,
    canvasHeight,
    backgroundImage,
    backgroundImageBack,
    enableBackSide,
    setElements,
    setCanvasSize,
    setBackgroundImage,
    setBackgroundImageBack,
    setEnableBackSide,
  } = useCanvasStore();

  const getBadgeDesignJson = (): BadgeDesignFile => ({
    elements,
    canvasWidth,
    canvasHeight,
    backgroundImage,
    backgroundImageBack,
    enableBackSide,
  });

  const syncBackgroundFiles = (
    frontUrl: string | undefined,
    backUrl: string | undefined,
  ) => {
    const frontFile = frontUrl
      ? dataUrlToFile(frontUrl, "fondo-anverso.png")
      : null;
    const backFile = backUrl
      ? dataUrlToFile(backUrl, "fondo-reverso.png")
      : null;
    options?.onBackgroundFiles?.({
      front: frontFile ? [frontFile] : [],
      back: backFile ? [backFile] : [],
    });
  };

  const applyBadgeDesignJson = (data: unknown) => {
    if (!data || typeof data !== "object") {
      toast.error(IMPORT_ERROR_MESSAGE);
      return;
    }

    const design = data as Partial<BadgeDesignFile>;

    if (design.canvasWidth && design.canvasHeight)
      setCanvasSize(design.canvasWidth, design.canvasHeight);
    if (design.elements) setElements(design.elements);

    const nextFront =
      typeof design.backgroundImage === "string"
        ? design.backgroundImage
        : undefined;
    const nextBack =
      typeof design.backgroundImageBack === "string"
        ? design.backgroundImageBack
        : undefined;

    setBackgroundImage(nextFront);
    setBackgroundImageBack(nextBack);
    syncBackgroundFiles(nextFront, nextBack);

    if (design.enableBackSide !== undefined)
      setEnableBackSide(design.enableBackSide);
  };

  const exportToJSON = () => {
    const data = JSON.stringify(getBadgeDesignJson(), null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gafete-${competitionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFromJSON = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        applyBadgeDesignJson(JSON.parse(text));
      } catch (error) {
        reportError(error);
        toast.error(IMPORT_ERROR_MESSAGE);
      }
    };
    input.click();
  };

  const resetCanvas = () => {
    setCanvasSize(
      DEFAULT_BADGE_DESIGN.canvasWidth,
      DEFAULT_BADGE_DESIGN.canvasHeight,
    );
    setElements(DEFAULT_BADGE_DESIGN.elements);
    setBackgroundImage(undefined);
    setBackgroundImageBack(undefined);
    syncBackgroundFiles(undefined, undefined);
    setEnableBackSide(DEFAULT_BADGE_DESIGN.enableBackSide);
  };

  return {
    getBadgeDesignJson,
    applyBadgeDesignJson,
    exportToJSON,
    importFromJSON,
    resetCanvas,
  };
}
