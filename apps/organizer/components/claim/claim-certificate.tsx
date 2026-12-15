"use client";

import { useState } from "react";
import { Button } from "@workspace/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";
import { Download, Eye, Loader2 } from "lucide-react";
import { CubingMexico } from "@workspace/icons";
import { SignIn } from "@/components/auth-components";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";

async function fetchClaimPdf(
  token: string,
  disposition: "attachment" | "inline",
): Promise<{ blob: Blob; filename: string }> {
  const params = disposition === "inline" ? "?disposition=inline" : "";
  const res = await fetch(
    `/api/claim/${encodeURIComponent(token)}/pdf${params}`,
  );
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(json?.error ?? "No se pudo obtener el certificado");
  }
  const blob = await res.blob();
  const header = res.headers.get("Content-Disposition");
  const match = header?.match(/filename="([^"]+)"/);
  return { blob, filename: match?.[1] ?? "certificado.pdf" };
}

export function ClaimCertificate({
  token,
  competitionName,
}: {
  token: string;
  competitionName: string;
}) {
  const session = authClient.useSession();
  const [busy, setBusy] = useState<"view" | "download" | null>(null);
  const user = session.data?.user;
  const loading = session.isPending;

  const download = async () => {
    setBusy("download");
    try {
      const { blob, filename } = await fetchClaimPdf(token, "attachment");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Certificado descargado");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo descargar el certificado",
      );
    } finally {
      setBusy(null);
    }
  };

  const view = async () => {
    setBusy("view");
    try {
      const { blob } = await fetchClaimPdf(token, "inline");
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (!opened) {
        URL.revokeObjectURL(url);
        throw new Error(
          "No se pudo abrir el visor. Permite ventanas emergentes e inténtalo de nuevo.",
        );
      }
      // Revoke after the new tab has a chance to load the blob.
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo mostrar el certificado",
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mb-2 flex justify-center">
            <CubingMexico className="size-20" />
          </div>
          <CardTitle>Certificado de participación</CardTitle>
          <CardDescription>{competitionName}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-center text-sm text-muted-foreground">
          <p>
            Inicia sesión con tu cuenta de la World Cube Association para ver o
            descargar únicamente tu certificado.
          </p>
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          {loading ? (
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
          ) : user ? (
            <>
              <p className="text-sm text-muted-foreground">
                Sesión: {user.name ?? "competidor WCA"}
              </p>
              <Button
                className="w-full"
                disabled={busy !== null}
                onClick={() => void view()}
              >
                {busy === "view" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Eye />
                )}
                Ver certificado
              </Button>
              <Button
                variant="outline"
                className="w-full"
                disabled={busy !== null}
                onClick={() => void download()}
              >
                {busy === "download" ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <Download />
                )}
                Descargar
              </Button>
            </>
          ) : (
            <SignIn callbackURL={`/claim/${token}`} />
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
