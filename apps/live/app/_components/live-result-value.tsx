import { formatLiveResultValue } from "@/lib/format";

/** A formatted live result; DNF and DNS are muted. */
export function LiveResultValue({
  eventId,
  value,
  type = "single",
}: {
  eventId: string;
  value: number | null | undefined;
  type?: "single" | "average";
}) {
  const text = formatLiveResultValue(eventId, value, type);
  if (text === "DNF" || text === "DNS") {
    return <span className="text-muted-foreground">{text}</span>;
  }
  return <>{text}</>;
}
