"use client";

import { useEffect, useMemo, useState } from "react";
import { GalleryVertical, Search } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { cn } from "@workspace/ui/lib/utils";
import { StateFlag } from "@workspace/shared/components/state-flag";
import { normalizeSearchText } from "@workspace/shared/search";
import { CHECK_IN_STATUS_LABELS } from "@/lib/check-in-export";
import {
  giveawayAudiencePersons,
  giveawayPoolPersons,
  presetGiveawayIds,
  selectedGiveawayPersons,
  type GiveawayAudience,
  type GiveawayPerson,
  type GiveawayPool,
} from "@/lib/giveaway";
import { LiveGiveawayProjector } from "./live-giveaway-projector";

const AUDIENCES: { value: GiveawayAudience; label: string }[] = [
  { value: "competitors", label: "Competidores" },
  { value: "staff", label: "Staff" },
];

const POOLS: { value: GiveawayPool; label: string }[] = [
  { value: "present", label: "Solo presentes" },
  { value: "all", label: "Todos" },
];

function matchesGiveawaySearch(person: GiveawayPerson, query: string): boolean {
  if (!query) return true;
  const idQuery = query.replace(/^#/, "");
  return (
    normalizeSearchText(person.name).includes(query) ||
    normalizeSearchText(person.wcaId).includes(query) ||
    (idQuery !== "" &&
      person.registrantId != null &&
      String(person.registrantId).includes(idQuery))
  );
}

export function LiveGiveaway({
  competitionName,
  persons,
}: {
  competitionName: string;
  persons: GiveawayPerson[];
}) {
  const [audience, setAudience] = useState<GiveawayAudience>("competitors");
  const [pool, setPool] = useState<GiveawayPool>("present");
  const [excludeOrganizers, setExcludeOrganizers] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [winners, setWinners] = useState<GiveawayPerson[]>([]);
  const [projectorOpen, setProjectorOpen] = useState(false);
  const [spinToken, setSpinToken] = useState(0);

  const audiencePersons = useMemo(
    () => giveawayAudiencePersons(persons, audience),
    [persons, audience],
  );
  const poolPersons = useMemo(
    () => giveawayPoolPersons(audiencePersons, excludeOrganizers),
    [audiencePersons, excludeOrganizers],
  );
  const excludedOrganizerCount = audiencePersons.length - poolPersons.length;

  const applyPresets = () => {
    setSelectedIds(
      new Set(presetGiveawayIds(poolPersons, { pool, excludeOrganizers })),
    );
    setWinners([]);
  };

  useEffect(() => {
    applyPresets();
    // Rebuild when a preset changes; polling updates should keep manual edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- preset-driven rebuild
  }, [audience, pool, excludeOrganizers]);

  useEffect(() => {
    const ids = new Set(poolPersons.map((person) => person.wcaUserId));
    setSelectedIds((prev) => {
      const next = new Set([...prev].filter((id) => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
    setWinners((prev) => prev.filter((person) => ids.has(person.wcaUserId)));
  }, [poolPersons]);

  const query = normalizeSearchText(searchQuery.trim());
  const visiblePersons = useMemo(
    () => poolPersons.filter((person) => matchesGiveawaySearch(person, query)),
    [poolPersons, query],
  );

  const eligible = useMemo(
    () => selectedGiveawayPersons(poolPersons, selectedIds),
    [poolPersons, selectedIds],
  );

  const visibleSelectedCount = visiblePersons.filter((person) =>
    selectedIds.has(person.wcaUserId),
  ).length;
  const allVisibleSelected =
    visiblePersons.length > 0 && visibleSelectedCount === visiblePersons.length;

  const togglePerson = (wcaUserId: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(wcaUserId);
      else next.delete(wcaUserId);
      return next;
    });
  };

  const setVisibleSelected = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const person of visiblePersons) {
        if (checked) next.add(person.wcaUserId);
        else next.delete(person.wcaUserId);
      }
      return next;
    });
  };

  const requestSpin = () => {
    if (eligible.length === 0) return;
    setProjectorOpen(true);
    setSpinToken((token) => token + 1);
  };

  const handleWinner = (person: GiveawayPerson) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(person.wcaUserId);
      return next;
    });
    setWinners((prev) =>
      prev.some((winner) => winner.wcaUserId === person.wcaUserId)
        ? prev
        : [...prev, person],
    );
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {AUDIENCES.map((item) => (
          <Button
            key={item.value}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={audience === item.value}
            className={cn(
              audience === item.value &&
                "border-primary bg-accent text-primary",
            )}
            onClick={() => setAudience(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {POOLS.map((item) => (
          <Button
            key={item.value}
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={pool === item.value}
            className={cn(
              pool === item.value && "border-primary bg-accent text-primary",
            )}
            onClick={() => setPool(item.value)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id="giveaway-exclude-organizers"
          checked={excludeOrganizers}
          onCheckedChange={setExcludeOrganizers}
        />
        <Label htmlFor="giveaway-exclude-organizers">
          Excluir organizadores y delegados
        </Label>
        {excludeOrganizers && excludedOrganizerCount > 0 ? (
          <span className="text-sm text-muted-foreground">
            {excludedOrganizerCount === 1
              ? "1 excluido"
              : `${excludedOrganizerCount} excluidos`}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Buscar en la lista del sorteo…"
            aria-label="Buscar participante del sorteo"
            className="pl-9"
          />
        </div>
        <p className="text-sm tabular-nums text-muted-foreground">
          {eligible.length} en el sorteo
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Checkbox
          id="giveaway-select-visible"
          checked={
            allVisibleSelected
              ? true
              : visibleSelectedCount > 0
                ? "indeterminate"
                : false
          }
          disabled={visiblePersons.length === 0}
          onCheckedChange={(value) => setVisibleSelected(value === true)}
        />
        <Label htmlFor="giveaway-select-visible">
          {allVisibleSelected ? "Quitar todos" : "Seleccionar todos"}
        </Label>
      </div>

      {audiencePersons.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {audience === "staff"
            ? "No hay staff, organizadores ni delegados en esta competencia."
            : "Aún no hay competidores para el sorteo."}
        </p>
      ) : poolPersons.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todas las personas de este grupo son organizadores o delegados.
        </p>
      ) : visiblePersons.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nadie coincide con esa búsqueda.
        </p>
      ) : (
        <ul
          className="max-h-80 divide-y overflow-y-auto rounded-xl border"
          aria-label="Participantes del sorteo"
        >
          {visiblePersons.map((person) => {
            const checked = selectedIds.has(person.wcaUserId);
            return (
              <li key={person.wcaUserId}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                      togglePerson(person.wcaUserId, value === true)
                    }
                    aria-label={`Incluir a ${person.name} en el sorteo`}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {person.name}
                  </span>
                  {person.registrantId != null ? (
                    <span className="font-mono text-xs text-muted-foreground">
                      #{person.registrantId}
                    </span>
                  ) : null}
                  {person.wcaId ? (
                    <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                      {person.wcaId}
                    </span>
                  ) : null}
                  {person.stateName ? (
                    <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
                      <StateFlag stateId={person.stateId} />
                      {person.stateName}
                    </span>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    {CHECK_IN_STATUS_LABELS[person.status]}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {winners.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Ganadores: {winners.map((person) => person.name).join(", ")}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={eligible.length === 0}
          onClick={requestSpin}
        >
          Girar
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setProjectorOpen(true)}
        >
          <GalleryVertical />
          Proyectar
        </Button>
        <Button type="button" variant="ghost" onClick={applyPresets}>
          Reiniciar sorteo
        </Button>
      </div>

      {projectorOpen ? (
        <LiveGiveawayProjector
          competitionName={competitionName}
          eligible={eligible}
          winners={winners}
          spinToken={spinToken}
          onSpin={requestSpin}
          onWinner={handleWinner}
          onClose={() => {
            setProjectorOpen(false);
            setSpinToken(0);
          }}
        />
      ) : null}
    </section>
  );
}
