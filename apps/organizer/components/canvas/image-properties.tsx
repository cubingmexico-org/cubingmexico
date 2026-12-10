"use client";

import { useCanvasStore } from "@/lib/canvas-store";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Slider } from "@workspace/ui/components/slider";
import { Switch } from "@workspace/ui/components/switch";
import {
  RadioGroup,
  RadioGroupItem,
} from "@workspace/ui/components/radio-group";
import type { CanvasElement } from "@/types/canvas";
import type { EventId, ExtendedPerson } from "@/types/wcif";
import { NumberInput } from "@/components/number-input";
import { ColorField } from "./color-field";
import {
  allowedCommunityIds,
  uniqueCommunitiesFromPersons,
  uniqueSponsorsFromPersons,
} from "@/lib/badges/communities";
import { GroupLogoPicker } from "./group-logo-picker";

const IMAGE_SOURCES = [
  { value: "avatar", url: "/avatar.png", label: "Avatar del competidor" },
  { value: "team-logo", url: "/team-logo.svg", label: "Logo del Team" },
  {
    value: "community-logo",
    url: "/community-logo.svg",
    label: "Logo de la comunidad",
  },
  {
    value: "sponsor-logo",
    url: "/sponsor-logo.svg",
    label: "Logo del patrocinador",
  },
  {
    value: "competition-logo",
    url: "/competition-logo.svg",
    label: "Logo de la competencia",
  },
  { value: "country", url: "/country.svg", label: "Bandera del país" },
  { value: "state-flag", url: "/state-flag.svg", label: "Bandera del estado" },
  { value: "events", url: "/events.svg", label: "Íconos de los eventos" },
] as const;

const CUSTOM_IMAGE_URL = "/placeholder.svg";

/** Sources that can come up empty for a person, with what the default draws. */
const FALLBACK_LABELS: Record<string, string> = {
  "/avatar.png": "Silueta genérica",
  "/team-logo.svg": "Logo de Cubing México",
  "/community-logo.svg": "Logo de Cubing México",
  "/sponsor-logo.svg": "Logo de Cubing México",
  "/competition-logo.svg": "Logo de Cubing México",
  "/state-flag.svg": "Logo de Cubing México",
};

interface ImagePropertiesProps {
  element: CanvasElement;
  eventIds: EventId[];
  persons: ExtendedPerson[];
}

export function ImageProperties({
  element,
  eventIds,
  persons,
}: ImagePropertiesProps) {
  const updateElement = useCanvasStore((state) => state.updateElement);

  const source = IMAGE_SOURCES.find((s) => s.url === element.imageUrl);

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="borderRadius" className="text-xs">
          Radio de borde: {element.borderRadius || 0}%
        </Label>
        <Slider
          id="borderRadius"
          min={0}
          max={50}
          step={1}
          value={[element.borderRadius || 0]}
          onValueChange={([value]) =>
            updateElement(element.id, { borderRadius: value })
          }
        />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="keepAspectRatio" className="text-xs">
            Mantener relación 1:1
          </Label>
          <Switch
            id="keepAspectRatio"
            checked={element.keepAspectRatio ?? false}
            onCheckedChange={(checked) =>
              updateElement(element.id, {
                keepAspectRatio: checked,
                isFlag: element.isFlag ? false : element.isFlag,
                ...(checked && { height: element.width }),
              })
            }
            disabled={
              element.imageUrl === "/country.svg" ||
              element.imageUrl === "/state-flag.svg" ||
              element.imageUrl === "/events.svg"
            }
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label className="text-xs">Fuente de imagen</Label>
        <RadioGroup
          value={source?.value ?? "custom"}
          onValueChange={(value) => {
            updateElement(element.id, {
              imageUrl:
                value === "custom"
                  ? CUSTOM_IMAGE_URL
                  : IMAGE_SOURCES.find((s) => s.value === value)?.url ||
                    element.imageUrl,
              isFlag: value === "country" || value === "state-flag",
            });

            if (value === "country" || value === "state-flag") {
              updateElement(element.id, {
                keepAspectRatio: false,
                height: element.width * (4 / 7),
              });
            }

            if (value === "events") {
              const iconSize = element.height || 40;
              const spacing = element.iconSpacing ?? 5;
              const totalWidth =
                iconSize * eventIds.length + spacing * (eventIds.length - 1);
              updateElement(element.id, {
                keepAspectRatio: false,
                height: iconSize,
                width: totalWidth,
                iconSpacing: spacing,
              });
            }
          }}
        >
          {IMAGE_SOURCES.map(({ value, label }) => (
            <div key={value} className="flex items-center space-x-2">
              <RadioGroupItem value={value} id={value} />
              <Label
                htmlFor={value}
                className="text-xs font-normal cursor-pointer"
              >
                {label}
              </Label>
            </div>
          ))}
          <div className="flex items-center space-x-2">
            <RadioGroupItem value="custom" id="custom-image" />
            <Label
              htmlFor="custom-image"
              className="text-xs font-normal cursor-pointer"
            >
              Personalizado
            </Label>
          </div>
        </RadioGroup>
      </div>
      {!source && (
        <div className="space-y-2">
          <Label htmlFor="imageUrl" className="text-xs">
            URL de la imagen
          </Label>
          <Input
            id="imageUrl"
            value={element.imageUrl || ""}
            onChange={(e) =>
              updateElement(element.id, {
                imageUrl: e.target.value,
              })
            }
            className="h-8"
            placeholder="Ingrese la URL de la imagen"
          />
        </div>
      )}
      {element.imageUrl === "/community-logo.svg" && (
        <GroupLogoPicker
          label="Comunidades"
          groups={uniqueCommunitiesFromPersons(persons)}
          selectedIds={allowedCommunityIds(element)}
          onChange={(ids) =>
            updateElement(element.id, {
              communityIds: ids,
              communityId: undefined,
            })
          }
          emptyHint="Ningún competidor de esta competencia pertenece a una comunidad."
          anyHint="Sin selección: cada persona usa el logo de su primera comunidad."
          selectedHint="Solo se usan las comunidades marcadas; quien no pertenezca a ninguna usa la imagen de respaldo."
        />
      )}
      {element.imageUrl === "/sponsor-logo.svg" && (
        <GroupLogoPicker
          label="Patrocinadores"
          groups={uniqueSponsorsFromPersons(persons)}
          selectedIds={element.sponsorIds ?? []}
          onChange={(ids) => updateElement(element.id, { sponsorIds: ids })}
          emptyHint="Ningún competidor de esta competencia tiene patrocinador."
          anyHint="Sin selección: cada persona usa el logo de su primer patrocinador."
          selectedHint="Solo se usan los patrocinadores marcados; quien no tenga ninguno usa la imagen de respaldo."
        />
      )}
      {source && FALLBACK_LABELS[source.url] && (
        <div className="space-y-2">
          <Label className="text-xs">Si no hay imagen</Label>
          <RadioGroup
            value={element.imageFallback ?? "default"}
            onValueChange={(value) =>
              updateElement(element.id, {
                imageFallback: value as "default" | "none",
              })
            }
          >
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="default" id="fallback-default" />
              <Label
                htmlFor="fallback-default"
                className="text-xs font-normal cursor-pointer"
              >
                {FALLBACK_LABELS[source.url]}
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="none" id="fallback-none" />
              <Label
                htmlFor="fallback-none"
                className="text-xs font-normal cursor-pointer"
              >
                Dejar vacío
              </Label>
            </div>
          </RadioGroup>
        </div>
      )}
      {element.imageUrl === "/events.svg" && (
        <>
          <ColorField
            id="iconsColor"
            label="Color de los íconos"
            value={element.color}
            fallback="#000000"
            onValueChange={(color) => updateElement(element.id, { color })}
          />
          <div className="space-y-2">
            <Label htmlFor="iconSpacing" className="text-xs">
              Espacio entre íconos
            </Label>
            <NumberInput
              id="iconSpacing"
              value={element.iconSpacing ?? 5}
              onValueChange={(spacing) => {
                const iconSize = element.height || 40;
                const totalWidth =
                  iconSize * eventIds.length +
                  spacing * Math.max(eventIds.length - 1, 0);
                updateElement(element.id, {
                  iconSpacing: spacing,
                  width: totalWidth,
                });
              }}
              className="h-8"
              min={0}
            />
          </div>
        </>
      )}
    </>
  );
}
