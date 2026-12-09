"use client";

import { useCanvasStore } from "@/lib/canvas-store";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { BringToFront, SendToBack, ArrowUp, ArrowDown } from "lucide-react";

export function LayerProperties({ elementId }: { elementId: string }) {
  const bringToFront = useCanvasStore((s) => s.bringToFront);
  const sendToBack = useCanvasStore((s) => s.sendToBack);
  const bringForward = useCanvasStore((s) => s.bringForward);
  const sendBackward = useCanvasStore((s) => s.sendBackward);

  return (
    <div className="space-y-2">
      <Label className="text-xs text-muted-foreground">Orden (capa)</Label>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start"
          onClick={() => bringToFront(elementId)}
        >
          <BringToFront className="mr-1.5 h-3.5 w-3.5" />
          Al frente
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start"
          onClick={() => sendToBack(elementId)}
        >
          <SendToBack className="mr-1.5 h-3.5 w-3.5" />
          Al fondo
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start"
          onClick={() => bringForward(elementId)}
        >
          <ArrowUp className="mr-1.5 h-3.5 w-3.5" />
          Subir
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start"
          onClick={() => sendBackward(elementId)}
        >
          <ArrowDown className="mr-1.5 h-3.5 w-3.5" />
          Bajar
        </Button>
      </div>
    </div>
  );
}
