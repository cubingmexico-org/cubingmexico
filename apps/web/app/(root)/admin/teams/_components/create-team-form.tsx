"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import { createTeamAction } from "@/app/(root)/admin/_lib/actions";

export function CreateTeamForm({
  states,
}: {
  states: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [stateId, setStateId] = useState(states[0]?.id ?? "");
  const selectedStateId = states.some((item) => item.id === stateId)
    ? stateId
    : (states[0]?.id ?? "");

  if (states.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Todos los estados ya tienen team.
      </p>
    );
  }

  return (
    <form
      className="grid max-w-lg gap-4 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formElement = event.currentTarget;
        const form = new FormData(formElement);
        startTransition(async () => {
          const result = await createTeamAction({
            stateId: selectedStateId,
            name: String(form.get("name") ?? ""),
            description: String(form.get("description") ?? "") || null,
          });
          if (result.error) {
            toast.error(result.error);
            return;
          }
          toast.success(`Team ${result.data?.stateId} creado`);
          formElement.reset();
          router.refresh();
        });
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="stateId">Estado</Label>
        <Select
          name="stateId"
          required
          value={selectedStateId}
          onValueChange={setStateId}
        >
          <SelectTrigger id="stateId" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {states.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                {item.name} ({item.id})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" required placeholder="Team Jalisco" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <Input id="description" name="description" />
      </div>
      <Button type="submit" disabled={pending}>
        Crear team
      </Button>
    </form>
  );
}
