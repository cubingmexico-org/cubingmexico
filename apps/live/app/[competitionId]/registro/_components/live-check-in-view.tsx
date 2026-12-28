"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  Check,
  Download,
  ExternalLink,
  Search,
  UserX,
  Undo2,
} from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import { Input } from "@workspace/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { StateFlag } from "@workspace/shared/components/state-flag";
import { assignmentCodeLabel } from "@workspace/shared/wcif-schedule";
import {
  onTheSpotRegistrationStatus,
  wcaOnTheSpotRegistrationUrl,
} from "@workspace/shared/live-urls";
import type { CheckInStatus } from "@/lib/check-in";
import type { LiveCheckInPayload } from "@/lib/build-check-in-payload";
import {
  CHECK_IN_STATUS_LABELS,
  downloadCheckInCsv,
  filterCheckInExportPersons,
  type CheckInExportFilter,
} from "@/lib/check-in-export";
import { reportError } from "@workspace/shared/report-error";
import { normalizeSearchText } from "@workspace/shared/search";
import { useVisiblePoll } from "../../../_components/use-visible-poll";
import {
  reassignStaffAssignment,
  refreshLiveCheckInRoster,
  setCheckInStatus,
  setCompetitorState,
} from "../_lib/actions";

type StatusFilter = "all" | CheckInStatus;

const STATUS_LABELS = CHECK_IN_STATUS_LABELS;

const EXPORT_FILTERS: { value: CheckInExportFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "present", label: "Presentes" },
  { value: "absent", label: "Ausentes" },
  { value: "pending", label: "Pendientes" },
];

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "pending", label: "Pendientes" },
  { value: "present", label: "Presentes" },
  { value: "absent", label: "Ausentes" },
];

function formatTime(iso: string): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("es-MX", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function StatusBadge({ status }: { status: CheckInStatus }) {
  if (status === "present") {
    return (
      <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
        {STATUS_LABELS.present}
      </Badge>
    );
  }
  if (status === "absent") {
    return <Badge variant="destructive">{STATUS_LABELS.absent}</Badge>;
  }
  return <Badge variant="outline">{STATUS_LABELS.pending}</Badge>;
}

export function LiveCheckInView({
  competitionId,
  initial,
}: {
  competitionId: string;
  initial: LiveCheckInPayload;
}) {
  const [data, setData] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [replacements, setReplacements] = useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [savingStateUserId, setSavingStateUserId] = useState<number | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();
  const [refreshingRoster, setRefreshingRoster] = useState(false);
  const refreshSeq = useRef(0);
  const awaitingWcaForm = useRef(false);

  useEffect(() => {
    setData(initial);
    setError(null);
  }, [initial]);

  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current;
    try {
      const response = await fetch(
        `/api/live/${encodeURIComponent(competitionId)}/check-in`,
        { cache: "no-store" },
      );
      if (seq !== refreshSeq.current) return false;
      if (!response.ok) {
        setError("No se pudo actualizar el registro.");
        return false;
      }
      const json = (await response.json()) as {
        success: boolean;
        data?: LiveCheckInPayload;
      };
      if (seq !== refreshSeq.current) return false;
      if (json.success && json.data) {
        setData(json.data);
        setError(null);
        return true;
      }
      return false;
    } catch {
      if (seq !== refreshSeq.current) return false;
      setError("No se pudo actualizar el registro.");
      return false;
    }
  }, [competitionId]);

  const refreshFromWca = useCallback(async () => {
    setRefreshingRoster(true);
    setError(null);
    try {
      const result = await refreshLiveCheckInRoster({ competitionId });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const refreshed = await refresh();
      if (refreshed) {
        setNotice(
          "Lista actualizada. Si no aparece el competidor nuevo, la WCA puede tardar unos minutos. Vuelve a actualizar.",
        );
      }
    } catch (err) {
      reportError(err);
      setError("No se pudo actualizar el registro.");
    } finally {
      setRefreshingRoster(false);
    }
  }, [competitionId, refresh]);

  useVisiblePoll(() => {
    void refresh();
  });

  useEffect(() => {
    if (!data.canManage) return;

    const onVisibility = () => {
      if (document.visibilityState !== "visible" || !awaitingWcaForm.current) {
        return;
      }
      awaitingWcaForm.current = false;
      void refreshFromWca();
    };

    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [data.canManage, refreshFromWca]);

  const filteredPersons = useMemo(() => {
    const query = normalizeSearchText(searchQuery.trim());
    const idQuery = query.replace(/^#/, "");
    return data.persons.filter((person) => {
      if (filter !== "all" && person.status !== filter) return false;
      if (!query) return true;
      return (
        normalizeSearchText(person.name).includes(query) ||
        normalizeSearchText(person.wcaId).includes(query) ||
        (idQuery !== "" && String(person.registrantId).includes(idQuery))
      );
    });
  }, [data.persons, searchQuery, filter]);

  async function assignState(wcaUserId: number, stateId: string) {
    const stateName = data.allStates.find((s) => s.id === stateId)?.name;
    if (!stateName) return;

    setSavingStateUserId(wcaUserId);
    setError(null);
    try {
      const result = await setCompetitorState({
        competitionId,
        wcaUserId,
        stateId,
      });
      if (result.error || !result.data) {
        setError(result.error ?? "No se pudo guardar el estado.");
        return;
      }
      setData((prev) => ({
        ...prev,
        persons: prev.persons.map((p) =>
          p.wcaUserId === wcaUserId ? { ...p, stateId, stateName } : p,
        ),
      }));
    } catch (err) {
      reportError(err);
      setError("No se pudo guardar el estado.");
    } finally {
      setSavingStateUserId(null);
    }
  }

  const pendingIds = useMemo(
    () =>
      data.persons
        .filter((p) => p.status === "pending")
        .map((p) => p.wcaUserId),
    [data.persons],
  );

  const updateStatus = (
    wcaUserIds: number[],
    status: "present" | "absent" | null,
  ) => {
    if (wcaUserIds.length === 0) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await setCheckInStatus({
        competitionId,
        wcaUserIds,
        status,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      if (status === "absent") {
        const assigned = result.autoAssigned ?? 0;
        const left = result.uncoveredLeft ?? 0;
        if (result.warning) {
          setError(result.warning);
        }
        if (assigned > 0 || left > 0) {
          const parts: string[] = [];
          if (assigned > 0) {
            parts.push(
              assigned === 1
                ? "1 rol de staff reasignado automáticamente"
                : `${assigned} roles de staff reasignados automáticamente`,
            );
          }
          if (left > 0) {
            parts.push(
              left === 1
                ? "1 asignación sigue sin cubrir (elige un reemplazo abajo)"
                : `${left} asignaciones siguen sin cubrir (elige un reemplazo abajo)`,
            );
          }
          setNotice(parts.join(". ") + ".");
        }
      }
      await refresh();
    });
  };

  const reassign = (item: LiveCheckInPayload["uncovered"][number]) => {
    const toWcaUserId = Number(replacements[item.key]);
    if (!Number.isInteger(toWcaUserId) || toWcaUserId <= 0) return;
    const candidate = item.candidates.find((c) => c.wcaUserId === toWcaUserId);
    const role = assignmentCodeLabel(item.assignmentCode);
    if (
      !window.confirm(
        `¿Reasignar ${role.toLowerCase()} de ${item.absentPerson.name} a ${candidate?.name ?? "la persona elegida"} en ${item.activityName}? Se guardará en la WCA.`,
      )
    ) {
      return;
    }

    setError(null);
    setNotice(null);
    setBusyKey(item.key);
    startTransition(async () => {
      const result = await reassignStaffAssignment({
        competitionId,
        activityId: item.activityId,
        assignmentCode: item.assignmentCode,
        fromWcaUserId: item.absentPerson.wcaUserId,
        toWcaUserId,
      });
      setBusyKey(null);
      if (!result.ok) {
        setError(result.error);
        await refresh();
        return;
      }
      setNotice(
        `Asignación reasignada a ${candidate?.name ?? "la persona elegida"}.`,
      );
      await refresh();
    });
  };

  const { counts } = data;
  const otsStatus = onTheSpotRegistrationStatus({
    registrationOpen: data.competition.registrationOpen,
    registrationClose: data.competition.registrationClose,
    onTheSpotRegistration: data.competition.onTheSpotRegistration,
    registrationFull: data.competition.registrationFull,
    cancelledAt: data.competition.cancelledAt,
    useWcaRegistration: data.competition.useWcaRegistration,
    endDate: data.competition.endDate,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Registro</h2>
          <p className="text-sm text-muted-foreground">
            {data.canManage
              ? "Al marcar ausente, se reasignan los roles de staff."
              : "Solo organizadores y delegados pueden cambiar el registro."}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="sm">
              <Download />
              Exportar
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {EXPORT_FILTERS.map((item) => {
              const count = filterCheckInExportPersons(
                data.persons,
                item.value,
              ).length;
              return (
                <DropdownMenuItem
                  key={item.value}
                  disabled={count === 0}
                  onSelect={() =>
                    downloadCheckInCsv(competitionId, data.persons, item.value)
                  }
                >
                  {item.label}
                  <span className="ml-auto tabular-nums text-muted-foreground">
                    {count}
                  </span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {data.canManage ? (
        <section className="space-y-3 rounded-xl border px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {otsStatus.allowed ? (
              <Button asChild size="sm">
                <a
                  href={wcaOnTheSpotRegistrationUrl(competitionId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    awaitingWcaForm.current = true;
                  }}
                >
                  <ExternalLink className="size-3.5" />
                  Agregar en el lugar (WCA)
                </a>
              </Button>
            ) : (
              <Button type="button" size="sm" disabled>
                <ExternalLink className="size-3.5" />
                Agregar en el lugar (WCA)
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={refreshingRoster}
              onClick={() => void refreshFromWca()}
            >
              {refreshingRoster ? "Actualizando…" : "Actualizar lista"}
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">{otsStatus.message}</p>
          <p className="text-sm text-muted-foreground">
            El competidor se guarda en la WCA. Después actualiza esta lista.
          </p>
        </section>
      ) : null}

      {error ? (
        <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p>
      ) : null}
      {notice ? (
        <p className="text-sm text-emerald-700 dark:text-emerald-400">
          {notice}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Registrados", value: counts.total },
          { label: "Presentes", value: counts.present },
          { label: "Ausentes", value: counts.absent },
          { label: "Pendientes", value: counts.pending },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border px-4 py-3">
            <div className="text-2xl font-semibold tabular-nums">
              {item.value}
            </div>
            <div className="text-sm text-muted-foreground">{item.label}</div>
          </div>
        ))}
      </div>

      {data.uncovered.length > 0 ? (
        <section className="space-y-3">
          <div>
            <h3 className="text-base font-semibold">
              Asignaciones sin cubrir ({data.uncovered.length})
            </h3>
            <p className="text-sm text-muted-foreground">
              Elige un reemplazo para cada rol que no se pudo cubrir.
            </p>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Inicio</TableHead>
                  <TableHead>Actividad</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Ausente</TableHead>
                  {data.canManage ? <TableHead>Reemplazo</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.uncovered.map((item) => (
                  <TableRow key={item.key}>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatTime(item.startTime)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{item.activityName}</div>
                      <div className="font-mono text-xs text-muted-foreground">
                        {item.roomName}
                        {item.stationNumber != null
                          ? ` · Estación ${item.stationNumber}`
                          : ""}
                      </div>
                    </TableCell>
                    <TableCell>
                      {assignmentCodeLabel(item.assignmentCode)}
                    </TableCell>
                    <TableCell>{item.absentPerson.name}</TableCell>
                    {data.canManage ? (
                      <TableCell>
                        {item.candidates.length === 0 ? (
                          <span className="text-sm text-muted-foreground">
                            Sin candidatos disponibles
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Select
                              value={replacements[item.key] ?? ""}
                              onValueChange={(value) =>
                                setReplacements((prev) => ({
                                  ...prev,
                                  [item.key]: value,
                                }))
                              }
                            >
                              <SelectTrigger
                                size="sm"
                                className="w-56"
                                aria-label={`Reemplazo para ${item.absentPerson.name}`}
                              >
                                <SelectValue placeholder="Elegir reemplazo" />
                              </SelectTrigger>
                              <SelectContent>
                                {item.candidates.map((candidate) => (
                                  <SelectItem
                                    key={candidate.wcaUserId}
                                    value={String(candidate.wcaUserId)}
                                  >
                                    {candidate.name}
                                    {candidate.isOts ? " · OTS" : ""}
                                    {candidate.status === "pending"
                                      ? " (pendiente)"
                                      : ""}
                                    {candidate.hasSameRole
                                      ? " · ya hace este rol"
                                      : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Button
                              type="button"
                              size="sm"
                              disabled={
                                !replacements[item.key] ||
                                isPending ||
                                busyKey === item.key
                              }
                              onClick={() => reassign(item)}
                            >
                              {busyKey === item.key
                                ? "Guardando…"
                                : "Reasignar"}
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : counts.absent > 0 ? (
        <p className="text-sm text-muted-foreground">
          Las personas ausentes no tienen roles de staff pendientes.
        </p>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Buscar por nombre, ID o WCA ID…"
              aria-label="Buscar competidor"
              className="pl-9"
            />
          </div>
          {data.canManage && pendingIds.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => updateStatus(pendingIds, "present")}
              >
                Marcar pendientes como presentes
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `¿Marcar a ${pendingIds.length} competidores pendientes como ausentes?`,
                    )
                  ) {
                    updateStatus(pendingIds, "absent");
                  }
                }}
              >
                Marcar pendientes como ausentes
              </Button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="sm"
              variant="outline"
              aria-pressed={filter === item.value}
              className={cn(
                filter === item.value &&
                  "border-primary bg-accent text-primary",
              )}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {data.persons.length === 0 ? (
          <p className="text-muted-foreground">
            Aún no hay competidores registrados en esta competencia.
          </p>
        ) : filteredPersons.length === 0 ? (
          <p className="text-muted-foreground">
            No hay competidores que coincidan.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border" aria-label="Registro">
            {filteredPersons.map((person) => (
              <li
                key={person.wcaUserId}
                className="flex flex-col gap-1.5 px-3 py-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {person.name}
                  </span>
                  {person.staffAssignmentCount > 0 ? (
                    <span className="text-xs text-muted-foreground">
                      {person.staffAssignmentCount} rol
                      {person.staffAssignmentCount === 1 ? "" : "es"} de staff
                    </span>
                  ) : null}
                  <span className="font-mono text-xs text-muted-foreground">
                    #{person.registrantId}
                  </span>
                  {person.wcaId ? (
                    <span className="font-mono text-xs text-muted-foreground">
                      {person.wcaId}
                    </span>
                  ) : null}
                  {person.stateName ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                      <StateFlag stateId={person.stateId} />
                      {person.stateName}
                    </span>
                  ) : null}
                  <StatusBadge status={person.status} />
                  {data.canManage ? (
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        title="Marcar presente"
                        aria-label={`Marcar presente a ${person.name}`}
                        disabled={isPending || person.status === "present"}
                        onClick={() =>
                          updateStatus([person.wcaUserId], "present")
                        }
                      >
                        <Check className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        title="Marcar ausente"
                        aria-label={`Marcar ausente a ${person.name}`}
                        disabled={isPending || person.status === "absent"}
                        onClick={() =>
                          updateStatus([person.wcaUserId], "absent")
                        }
                      >
                        <UserX className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        title="Volver a pendiente"
                        aria-label={`Restablecer a ${person.name}`}
                        disabled={isPending || person.status === "pending"}
                        onClick={() => updateStatus([person.wcaUserId], null)}
                      >
                        <Undo2 className="size-4" />
                      </Button>
                    </div>
                  ) : null}
                </div>
                {data.canEditStates &&
                !person.stateId &&
                person.countryIso2 === "MX" ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      Sin estado
                    </span>
                    <Select
                      value=""
                      disabled={savingStateUserId === person.wcaUserId}
                      onValueChange={(value) =>
                        void assignState(person.wcaUserId, value)
                      }
                    >
                      <SelectTrigger
                        size="sm"
                        className="w-48"
                        aria-label={`Asignar estado a ${person.name}`}
                      >
                        <SelectValue placeholder="Asignar estado" />
                      </SelectTrigger>
                      <SelectContent>
                        {data.allStates.map((state) => (
                          <SelectItem key={state.id} value={state.id}>
                            <span className="inline-flex items-center gap-1.5">
                              <StateFlag stateId={state.id} />
                              {state.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
