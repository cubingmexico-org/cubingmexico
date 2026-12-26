import Link from "next/link";
import { Home, Settings } from "lucide-react";
import { buttonVariants } from "@workspace/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";

export function MobileUnavailableCard({
  competitionName,
}: {
  competitionName: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="h-5 w-5" />
          Función no disponible en móvil
        </CardTitle>
        <CardDescription>
          El gestor de certificados de {competitionName} requiere una pantalla
          más grande.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Link
          href="/"
          className={buttonVariants({
            variant: "default",
            className: "w-full",
          })}
        >
          <Home />
          Volver al inicio
        </Link>
      </CardContent>
    </Card>
  );
}
