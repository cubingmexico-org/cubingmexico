import { Suspense } from "react";
import type { Metadata } from "next";
import { SimuladorClient } from "./simulador-client";

export const metadata: Metadata = {
  title: "Simulador de probabilidades | Cubing México",
  description:
    "Simula una final o enfrentamiento personalizado entre competidores WCA usando Monte Carlo y distribuciones log-skew-normal.",
};

type SearchParamsInput = Promise<{ event?: string; ids?: string }>;

async function SimuladorLoader({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  const sp = await searchParams;
  const initialEventId = sp.event?.trim() || "333";
  const initialIds = (sp.ids ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[0-9]{4}[A-Z]{4}[0-9]{2}$/.test(s))
    .slice(0, 32);

  return (
    <SimuladorClient initialEventId={initialEventId} initialIds={initialIds} />
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  return (
    <main className="grow container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold mb-2">Simulador de probabilidades</h1>
      <p className="text-muted-foreground mb-6">
        Compara competidores en una ronda simulada (Monte Carlo con distribución
        log-skew-normal ponderada por fecha) e ingresa intentos parciales para
        ver cómo cambian las probabilidades en vivo.
      </p>

      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Cargando simulador...</p>
        }
      >
        <SimuladorLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
