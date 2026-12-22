"use client";

import { useState } from "react";
import useSWR from "swr";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { Checkbox } from "@workspace/ui/components/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu";
import {
  Settings,
  Eye,
  Check,
  X,
  Download,
  Search,
  XCircle,
  Mail,
  Loader2,
  Share2,
  Link2,
  ChevronDown,
} from "lucide-react";
import { Competition } from "@/types/wca";
import type { ParticipantData, RegisteredPerson } from "@/types/wcif";
import Tiptap from "../editor/tiptap";
import { JSONContent } from "@tiptap/react";
import { Margins, PageOrientation, PageSize } from "pdfmake/interfaces";
import { Input } from "@workspace/ui/components/input";
import { FileUploader } from "../file-uploader";
import { ScrollArea } from "@workspace/ui/components/scroll-area";
import { toast } from "sonner";
import type * as React from "react";
import { buildClaimMailto } from "@/lib/certificates/mailto";
import { publishParticipationShare } from "@/lib/certificates/publish-share";
import { dataUrlToFile } from "@/lib/data-url-file";
import type { DesignListItem } from "@/lib/design-schemas";

type DesignsResponse = { designs: DesignListItem[] };

const designsFetcher = async (url: string): Promise<DesignsResponse> => {
  const res = await fetch(url);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(body?.error || "No se pudieron cargar los diseños");
  }
  return res.json() as Promise<DesignsResponse>;
};

export function ParticipationCertificatesTab({
  backgroundParticipants,
  competition,
  filesParticipants,
  filteredPersons,
  generateParticipantPDF,
  pageMarginsParticipants,
  pageOrientationParticipants,
  pageSizeParticipants,
  participantsContent,
  participantsData,
  searchParticipant,
  selectedParticipants,
  setFilesParticipants,
  setPageMarginsParticipants,
  setPageOrientationParticipants,
  setPageSizeParticipants,
  setParticipantsContent,
  setSearchParticipant,
  setSelctedParticipants,
}: {
  backgroundParticipants: string | undefined;
  competition: Competition;
  filesParticipants: File[];
  filteredPersons: RegisteredPerson[];
  generateParticipantPDF: (action: "open" | "download") => void;
  pageMarginsParticipants: Margins;
  pageOrientationParticipants: PageOrientation;
  pageSizeParticipants: PageSize;
  participantsContent: JSONContent;
  participantsData: ParticipantData[] | undefined;
  searchParticipant: string;
  selectedParticipants: ParticipantData[];
  setFilesParticipants: React.Dispatch<React.SetStateAction<File[]>>;
  setPageMarginsParticipants: React.Dispatch<React.SetStateAction<Margins>>;
  setPageOrientationParticipants: React.Dispatch<
    React.SetStateAction<PageOrientation>
  >;
  setPageSizeParticipants: React.Dispatch<React.SetStateAction<PageSize>>;
  setParticipantsContent: React.Dispatch<React.SetStateAction<JSONContent>>;
  setSearchParticipant: React.Dispatch<React.SetStateAction<string>>;
  setSelctedParticipants: React.Dispatch<
    React.SetStateAction<ParticipantData[]>
  >;
}) {
  const [isSharing, setIsSharing] = useState(false);

  const designsKey = `/api/designs?competitionId=${encodeURIComponent(competition.id)}&module=certificate_participation`;
  const { data: designsData, isLoading: designsLoading } =
    useSWR<DesignsResponse>(designsKey, designsFetcher);
  const hasCloudDesign = (designsData?.designs.length ?? 0) > 0;

  const publishShare = async (registrantIds: number[]) => {
    return publishParticipationShare({
      competitionId: competition.id,
      registrantIds,
      background: backgroundParticipants,
    });
  };

  const copyClaimLink = async () => {
    if (!hasCloudDesign) {
      toast.error("Guarda el certificado en la nube antes de compartir");
      return;
    }

    setIsSharing(true);
    const toastId = toast.loading("Publicando enlace…");

    try {
      const result = await publishShare([]);
      await navigator.clipboard.writeText(result.claimUrl);
      toast.success("Enlace copiado", {
        id: toastId,
        description: result.claimUrl,
      });
    } catch (error) {
      toast.error("No se pudo copiar el enlace", {
        id: toastId,
        description:
          error instanceof Error ? error.message : "Error desconocido",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const shareSelectedByEmail = async () => {
    if (!hasCloudDesign) {
      toast.error("Guarda el certificado en la nube antes de compartir");
      return;
    }

    const registrantIds = selectedParticipants
      .map((p) => p.registrantId)
      .filter((id): id is number => id !== null);

    if (registrantIds.length === 0) {
      toast.error("Selecciona al menos un participante para enviar el correo");
      return;
    }

    setIsSharing(true);
    const toastId = toast.loading("Publicando enlace de certificados…");

    try {
      const result = await publishShare(registrantIds);

      const mailto = buildClaimMailto({
        emails: result.emails,
        competitionName: result.competitionName,
        claimUrl: result.claimUrl,
      });

      if (mailto.copyEmailsToClipboard && result.emails.length > 0) {
        await navigator.clipboard.writeText(result.emails.join(", "));
      }

      const anchor = document.createElement("a");
      anchor.href = mailto.href;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      const parts: string[] = [
        "Enlace publicado",
        `${result.emails.length} correo${result.emails.length !== 1 ? "s" : ""}`,
      ];
      if (result.skippedNoEmail.length > 0) {
        parts.push(`${result.skippedNoEmail.length} sin correo en el WCIF`);
      }
      if (mailto.copyEmailsToClipboard && result.emails.length > 0) {
        parts.push("lista de correos copiada (pega en CCO)");
      }

      toast.success("Listo para enviar desde tu correo", {
        id: toastId,
        description: parts.join(". "),
      });
    } catch (error) {
      toast.error("No se pudo preparar el correo", {
        id: toastId,
        description:
          error instanceof Error ? error.message : "Error desconocido",
      });
    } finally {
      setIsSharing(false);
    }
  };

  const shareDisabled = isSharing || designsLoading || !hasCloudDesign;

  return (
    <div className="grid gap-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Settings className="mr-2 h-5 w-5" />
              Configuración
            </CardTitle>
            <CardDescription>
              Selecciona los participantes para los que se generarán los
              certificados
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar participante"
                value={searchParticipant}
                onChange={(e) => {
                  setSearchParticipant(e.target.value);
                }}
                className="pl-9 pr-9"
              />
              {searchParticipant && (
                <Button
                  onClick={() => setSearchParticipant("")}
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 size-7 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  type="button"
                  aria-label="Limpiar búsqueda"
                >
                  <XCircle />
                </Button>
              )}
            </div>
            <div className="space-y-4">
              <h4 className="text-sm font-medium">Participantes</h4>
              <ScrollArea
                className="h-80 rounded-md border bg-muted/20 p-4"
                type="always"
              >
                <div className="grid sm:grid-cols-2 gap-3 pr-3">
                  {filteredPersons.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No se encontraron participantes
                    </p>
                  ) : (
                    <>
                      {filteredPersons.map((person) => (
                        <div
                          key={person.registrantId}
                          className="flex items-center space-x-2 rounded-md p-2 hover:bg-background/80 transition-colors cursor-pointer"
                          role="presentation"
                          onClick={(e) => {
                            // Only trigger if clicking the container, not the checkbox or label
                            if (e.target === e.currentTarget) {
                              const checkbox = document.getElementById(
                                String(person.registrantId),
                              );
                              checkbox?.click();
                            }
                          }}
                        >
                          <Checkbox
                            id={String(person.registrantId)}
                            checked={
                              selectedParticipants.filter(
                                (participant) =>
                                  participant.registrantId ===
                                  person.registrantId,
                              ).length > 0
                            }
                            onCheckedChange={(checked) => {
                              if (checked) {
                                const participant = participantsData?.filter(
                                  (participant) =>
                                    participant.registrantId ===
                                    person.registrantId,
                                );
                                if (participant) {
                                  setSelctedParticipants((prev) => [
                                    ...prev,
                                    ...participant,
                                  ]);
                                }
                              } else {
                                setSelctedParticipants((prev) =>
                                  prev.filter(
                                    (participant) =>
                                      participant.registrantId !==
                                      person.registrantId,
                                  ),
                                );
                              }
                            }}
                            disabled={
                              participantsData?.filter(
                                (participant) =>
                                  participant.registrantId ===
                                  person.registrantId,
                              ).length === 0
                            }
                          />
                          <Label
                            htmlFor={String(person.registrantId)}
                            className="cursor-pointer flex-1"
                          >
                            <p className="text-xs leading-relaxed">
                              {person.name}
                            </p>
                          </Label>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </ScrollArea>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <div className="flex flex-wrap justify-start gap-2 w-full">
              <Button
                aria-label="Seleccionar todos"
                onClick={() => {
                  if (
                    selectedParticipants.length === participantsData?.length
                  ) {
                    setSelctedParticipants([]);
                  } else {
                    setSelctedParticipants(participantsData || []);
                  }
                }}
                variant="outline"
                size="sm"
              >
                {selectedParticipants.length === participantsData?.length ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                {selectedParticipants.length === participantsData?.length
                  ? "Desmarcar todos"
                  : "Seleccionar todos"}
              </Button>
              {selectedParticipants.length > 0 && (
                <Button
                  aria-label="Borrar selección"
                  onClick={() => {
                    setSelctedParticipants([]);
                  }}
                  variant="ghost"
                  size="sm"
                >
                  <X className="h-4 w-4" />
                  Borrar selección
                </Button>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2 w-full">
              <Button
                disabled={selectedParticipants.length === 0 || isSharing}
                variant="outline"
                onClick={() => generateParticipantPDF("open")}
              >
                <Eye />
                Vista previa ({selectedParticipants.length})
              </Button>
              <Button
                disabled={selectedParticipants.length === 0 || isSharing}
                variant="outline"
                onClick={() => generateParticipantPDF("download")}
              >
                <Download />
                Descargar ({selectedParticipants.length})
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button disabled={shareDisabled}>
                    {isSharing ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Share2 />
                    )}
                    Compartir
                    <ChevronDown />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    disabled={isSharing}
                    onClick={() => void copyClaimLink()}
                  >
                    <Link2 />
                    Copiar enlace
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={isSharing || selectedParticipants.length === 0}
                    onClick={() => void shareSelectedByEmail()}
                  >
                    <Mail />
                    Enviar por correo
                    {selectedParticipants.length > 0
                      ? ` (${selectedParticipants.length})`
                      : ""}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <p className="w-full text-xs text-muted-foreground">
              {hasCloudDesign
                ? "Publica un enlace único a partir del diseño guardado en la nube. Cada competidor inicia sesión con su cuenta WCA para descargar solo su certificado."
                : "Guarda el certificado en la nube (Archivo → Guardar en la nube) antes de compartir el enlace."}
            </p>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fondo</CardTitle>
            <CardDescription>
              Personaliza el fondo del certificado de participación
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <FileUploader
              files={filesParticipants}
              setFiles={setFilesParticipants}
            />
          </CardContent>
        </Card>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <Tiptap
          competitionId={competition.id}
          content={participantsContent}
          key={`${pageSizeParticipants}-${pageOrientationParticipants}-${pageMarginsParticipants}-${competition.id}-${backgroundParticipants?.length ?? 0}-${backgroundParticipants?.slice(0, 32) ?? ""}`}
          onChange={(newContent: JSONContent) => {
            setParticipantsContent(newContent);
          }}
          pageMargins={pageMarginsParticipants}
          pageOrientation={pageOrientationParticipants}
          pageSize={pageSizeParticipants}
          pdfDisabled={selectedParticipants.length === 0}
          pdfOnClick={() => generateParticipantPDF("download")}
          setPageMargins={(value: Margins) => {
            setPageMarginsParticipants(value);
          }}
          setPageOrientation={(value: PageOrientation) => {
            setPageOrientationParticipants(value);
          }}
          setPageSize={(value: PageSize) => {
            setPageSizeParticipants(value);
          }}
          background={backgroundParticipants}
          onBackgroundChange={(next) => {
            if (!next) {
              setFilesParticipants([]);
              return;
            }
            const file = dataUrlToFile(next, "fondo.png");
            setFilesParticipants(file ? [file] : []);
          }}
          variant="participation"
          delegates={competition.delegates}
          organizers={competition.organizers}
        />
      </form>
    </div>
  );
}
