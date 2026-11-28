import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resumen anual de patrocinador | Cubing México",
  description:
    "Resumen anual de actividad, podios, récords y más para patrocinadores de speedcubing en México.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="container mx-auto min-w-0 grow overflow-x-clip px-4 py-8">
      {children}
    </main>
  );
}
