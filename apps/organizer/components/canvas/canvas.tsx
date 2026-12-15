"use client";

import { CanvasEditor } from "@/components/canvas/canvas-editor";
import { CanvasMenubar } from "@/components/canvas/canvas-menubar";
import { Toolbar } from "@/components/canvas/toolbar";
import { PropertiesPanel } from "@/components/canvas/properties-panel";
import { CanvasSettings } from "@/components/canvas/canvas-settings";
import { ResetCanvasDialog } from "@/components/canvas/reset-canvas-dialog";
import { useBadgeDesignIO } from "@/components/canvas/use-badge-design-io";
import { usePreviewPerson } from "@/components/canvas/use-preview-person";
import { useCanvasStore } from "@/lib/canvas-store";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { EventId, ExtendedPerson, WCIF } from "@/types/wcif";
import { State, Team } from "@/db/queries";
import { DesignLibraryDialog } from "@/components/design-library-dialog";
import {
  loadCompetitionDesign,
  saveCompetitionDesign,
} from "@/lib/design-cloud";
import { canvasToBlob } from "@/lib/badges/download";
import { createCanvasForSide } from "@/lib/badges/preview-canvas";
import { registerBundledFonts } from "@/lib/load-fonts";
import { toast } from "sonner";

interface CanvasProps {
  states: State[];
  teams: Team[];
  eventIds: EventId[];
  persons?: ExtendedPerson[];
  wcif?: WCIF;
  competitionLogoUrl?: string | null;
  onBackgroundFiles?: (files: { front: File[]; back: File[] }) => void;
}

async function openCanvas(canvas: HTMLCanvasElement) {
  try {
    const blob = await canvasToBlob(canvas);
    const url = URL.createObjectURL(blob);
    const newWindow = window.open(url, "_blank");

    // Clean up the URL after the window loads
    if (newWindow) {
      newWindow.onload = () => {
        URL.revokeObjectURL(url);
      };
    }
  } catch (error) {
    toast.error(
      error instanceof Error
        ? error.message
        : "No se pudo abrir la vista previa del gafete",
    );
  }
}

export function Canvas({
  states,
  teams,
  eventIds,
  persons = [],
  wcif,
  competitionLogoUrl,
  onBackgroundFiles,
}: CanvasProps): React.JSX.Element {
  const {
    elements,
    canvasWidth,
    canvasHeight,
    backgroundImage,
    backgroundImageBack,
    activeSide,
  } = useCanvasStore();

  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);

  useEffect(() => {
    registerBundledFonts();
  }, []);

  const params = useParams();

  const competitionId = String(params.competitionId ?? "");

  const currentPerson = usePreviewPerson(persons, eventIds);

  const {
    getBadgeDesignJson,
    applyBadgeDesignJson,
    exportToJSON,
    importFromJSON,
    resetCanvas,
  } = useBadgeDesignIO(competitionId, { onBackgroundFiles });

  async function handleSaveCloud(): Promise<void> {
    if (!competitionId || cloudBusy) return;
    setCloudBusy(true);
    try {
      const { created } = await saveCompetitionDesign({
        competitionId,
        module: "badges",
        json: getBadgeDesignJson(),
      });
      toast.success(
        created
          ? "Diseño guardado en la nube"
          : "Diseño actualizado en la nube",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Error al guardar el diseño",
      );
    } finally {
      setCloudBusy(false);
    }
  }

  async function handleLoadCloud(): Promise<void> {
    if (!competitionId || cloudBusy) return;
    setCloudBusy(true);
    try {
      const loaded = await loadCompetitionDesign({
        competitionId,
        module: "badges",
      });
      applyBadgeDesignJson(loaded.json);
      toast.success("Diseño cargado desde la nube");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Error al cargar el diseño",
      );
    } finally {
      setCloudBusy(false);
    }
  }

  const previewCanvas = async () => {
    const canvas = await createCanvasForSide({
      elements: elements[activeSide] || [],
      backgroundImage:
        activeSide === "front" ? backgroundImage : backgroundImageBack,
      canvasWidth,
      canvasHeight,
      person: currentPerson,
      states,
      teams,
      wcif,
      competitionId,
      competitionLogoUrl,
      competitionEventIds: eventIds,
    });

    if (!canvas) return;

    void openCanvas(canvas);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-background border">
      {templatesOpen && competitionId ? (
        <DesignLibraryDialog
          open
          onOpenChange={setTemplatesOpen}
          competitionId={competitionId}
          module="badges"
          onApply={(json) => applyBadgeDesignJson(json)}
        />
      ) : null}
      <CanvasSettings open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />
      <ResetCanvasDialog
        open={isResetDialogOpen}
        onOpenChange={setIsResetDialogOpen}
        onReset={() => {
          resetCanvas();
          setIsResetDialogOpen(false);
        }}
      />
      <CanvasMenubar
        competitionId={competitionId}
        onReset={() => setIsResetDialogOpen(true)}
        onSaveCloud={() => void handleSaveCloud()}
        onLoadCloud={() => void handleLoadCloud()}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onExport={exportToJSON}
        onImport={importFromJSON}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onPreview={previewCanvas}
        cloudBusy={cloudBusy}
      />

      <div className="flex-1 flex overflow-hidden">
        <Toolbar />
        <CanvasEditor eventIds={eventIds} />
        <PropertiesPanel eventIds={eventIds} persons={persons} />
      </div>
    </div>
  );
}
