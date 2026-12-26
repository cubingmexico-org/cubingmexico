import { PageHeading } from "@workspace/shared/components/page-heading";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="flex flex-col gap-4 mb-6">
        <PageHeading>Competencias oficiales de la WCA en México</PageHeading>
      </div>
      {children}
    </>
  );
}
