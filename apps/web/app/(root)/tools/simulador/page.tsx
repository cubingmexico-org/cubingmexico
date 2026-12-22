import type { Metadata } from "next";
import { SimuladorClient } from "./simulador-client";

export const metadata: Metadata = {
  title: "Simulador de probabilidades | Cubing México",
  description:
    "Simula una final o enfrentamiento personalizado entre competidores WCA usando Monte Carlo y distribuciones log-skew-normal.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ event?: string; ids?: string }>;
}) {
  const sp = await searchParams;
  const initialEventId = sp.event?.trim() || "333";
  const initialIds = (sp.ids ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(s))
    .slice(0, 32);

  return (
    <main className="grow container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">Simulador de probabilidades</h1>
      <p className="text-muted-foreground mb-6">
        Compara competidores en una ronda simulada (Monte Carlo con distribución
        log-skew-normal ponderada por fecha) e ingresa intentos parciales para
        ver cómo cambian las probabilidades en vivo.
      </p>

      <SimuladorClient
        initialEventId={initialEventId}
        initialIds={initialIds}
      />
    </main>
  );
}
