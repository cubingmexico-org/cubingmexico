import Link from "next/link";
import type { Metadata } from "next";
import { AverageCalculator } from "./_components/average-calculator";

export const metadata: Metadata = {
  title: "BPA y WPA | Cubing México",
  description:
    "Calcula el mejor y el peor promedio posible (BPA y WPA) y el tiempo que necesitas en el último intento para un promedio objetivo.",
};

export default function Page(): React.JSX.Element {
  return (
    <main className="grow container mx-auto px-4 py-8">
      <p className="mb-4 text-sm text-muted-foreground">
        <Link
          href="/tools"
          className="underline underline-offset-2 hover:text-foreground"
        >
          ← Ver todas las herramientas
        </Link>
      </p>

      <h1 className="text-3xl font-bold mb-2">BPA y WPA</h1>
      <p className="mb-8 text-muted-foreground">
        Escribe tus intentos (deja el último vacío) para ver el mejor y el peor
        promedio posible, y cuánto necesitas para un promedio objetivo.
      </p>

      <AverageCalculator />
    </main>
  );
}
