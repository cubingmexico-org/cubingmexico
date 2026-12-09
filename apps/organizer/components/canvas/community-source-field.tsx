"use client";

import { useCanvasStore } from "@/lib/canvas-store";
import { uniqueCommunitiesFromPersons } from "@/lib/badges/communities";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import type { CanvasElement } from "@/types/canvas";
import type { ExtendedPerson } from "@/types/wcif";

export function CommunitySourceField({
  element,
  persons,
  allowAll = true,
}: {
  element: CanvasElement;
  persons: ExtendedPerson[];
  allowAll?: boolean;
}) {
  const updateElement = useCanvasStore((state) => state.updateElement);
  const communities = uniqueCommunitiesFromPersons(persons);
  const value = element.communityId ?? "first";

  return (
    <div className="space-y-2">
      <Label className="text-xs">Comunidad</Label>
      <Select
        value={value}
        onValueChange={(next) =>
          updateElement(element.id, {
            communityId: next as CanvasElement["communityId"],
          })
        }
      >
        <SelectTrigger className="h-8">
          <SelectValue placeholder="Seleccionar comunidad" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="first">Primera</SelectItem>
          {allowAll && <SelectItem value="all">Todas</SelectItem>}
          {communities.map((community) => (
            <SelectItem key={community.id} value={community.id}>
              {community.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
