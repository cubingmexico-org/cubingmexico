"use client";

import { useCanvasStore } from "@/lib/canvas-store";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { Slider } from "@workspace/ui/components/slider";
import type { CanvasElement } from "@/types/canvas";
import type { EventId } from "@/types/wcif";
import { NumberInput } from "@/components/number-input";
import { LayerProperties } from "./layer-properties";

interface TransformPropertiesProps {
  element: CanvasElement;
  eventIds: EventId[];
}

export function TransformProperties({
  element,
  eventIds,
}: TransformPropertiesProps) {
  const updateElement = useCanvasStore((state) => state.updateElement);
  const canvasWidth = useCanvasStore((state) => state.canvasWidth);
  const canvasHeight = useCanvasStore((state) => state.canvasHeight);

  const ratioLocked =
    (element.type === "image" || element.type === "qrcode") &&
    element.keepAspectRatio;

  const align = (
    edge: "left" | "center" | "right" | "top" | "middle" | "bottom",
  ) => {
    const updates: Partial<CanvasElement> = {};
    if (edge === "left") updates.x = 0;
    if (edge === "center") updates.x = (canvasWidth - element.width) / 2;
    if (edge === "right") updates.x = canvasWidth - element.width;
    if (edge === "top") updates.y = 0;
    if (edge === "middle") updates.y = (canvasHeight - element.height) / 2;
    if (edge === "bottom") updates.y = canvasHeight - element.height;
    updateElement(element.id, updates);
  };

  return (
    <>
      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Posición</Label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="x" className="text-xs">
              X
            </Label>
            <NumberInput
              id="x"
              value={Math.round(element.x)}
              onValueChange={(x) => updateElement(element.id, { x })}
              className="h-8"
            />
          </div>
          <div>
            <Label htmlFor="y" className="text-xs">
              Y
            </Label>
            <NumberInput
              id="y"
              value={Math.round(element.y)}
              onValueChange={(y) => updateElement(element.id, { y })}
              className="h-8"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">
          Alinear al lienzo
        </Label>
        <div className="grid grid-cols-3 gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => align("left")}
          >
            Izq.
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => align("center")}
          >
            Centro
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => align("right")}
          >
            Der.
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => align("top")}
          >
            Arriba
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => align("middle")}
          >
            Medio
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => align("bottom")}
          >
            Abajo
          </Button>
        </div>
      </div>

      <LayerProperties elementId={element.id} />

      <div className="space-y-2">
        <Label className="text-xs text-muted-foreground">Tamaño</Label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="width" className="text-xs">
              Ancho
            </Label>
            <NumberInput
              id="width"
              value={Math.round(element.width)}
              onValueChange={(newWidth) => {
                const updates: Partial<CanvasElement> = { width: newWidth };

                if (ratioLocked) {
                  updates.height = newWidth;
                }

                if (
                  element.imageUrl === "/country.svg" ||
                  element.imageUrl === "/state-flag.svg"
                ) {
                  updates.height = (newWidth * 4) / 7;
                }

                if (element.imageUrl === "/events.svg") {
                  const spacing = element.iconSpacing ?? 5;
                  const iconSize =
                    (newWidth + spacing) / eventIds.length - spacing;
                  updates.height = iconSize;
                }

                updateElement(element.id, updates);
              }}
              className="h-8"
            />
          </div>
          <div>
            <Label htmlFor="height" className="text-xs">
              Altura
            </Label>
            <NumberInput
              id="height"
              value={Math.round(element.height)}
              onValueChange={(newHeight) => {
                const updates: Partial<CanvasElement> = { height: newHeight };

                if (ratioLocked) {
                  updates.width = newHeight;
                }

                if (
                  element.imageUrl === "/country.svg" ||
                  element.imageUrl === "/state-flag.svg"
                ) {
                  updates.width = (newHeight * 7) / 4;
                }

                if (element.imageUrl === "/events.svg") {
                  const iconSize = newHeight;
                  const spacing = element.iconSpacing ?? 5;
                  const totalWidth =
                    iconSize * eventIds.length +
                    spacing * (eventIds.length - 1);
                  updates.width = totalWidth;
                }

                updateElement(element.id, updates);
              }}
              className="h-8"
              disabled={ratioLocked}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="rotation" className="text-xs">
          Rotación: {element.rotation}°
        </Label>
        <Slider
          id="rotation"
          min={0}
          max={360}
          step={1}
          value={[element.rotation]}
          onValueChange={([value]) =>
            updateElement(element.id, { rotation: value })
          }
        />
      </div>

      <div>
        <Label htmlFor="opacity" className="text-xs">
          Opacidad: {element.opacity ?? 1}
        </Label>
        <Slider
          id="opacity"
          min={0}
          max={1}
          step={0.01}
          value={[element.opacity ?? 1]}
          onValueChange={([value]) =>
            updateElement(element.id, { opacity: value })
          }
        />
      </div>
    </>
  );
}
