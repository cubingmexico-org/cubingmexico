import { formatLiveResultValue } from "@/lib/format";

/** A formatted live result; DNF, DNS, and optional muted values (e.g. BPA/WPA). */
export function LiveResultValue({
  eventId,
  value,
  type = "single",
  muted = false,
}: {
  eventId: string;
  value: number | null | undefined;
  type?: "single" | "average";
  /** Always use muted styling (forecast BPA/WPA). */
  muted?: boolean;
}) {
  const text = formatLiveResultValue(eventId, value, type);
  if (muted || text === "DNF" || text === "DNS") {
    return <span className="text-muted-foreground">{text}</span>;
  }
  return <>{text}</>;
}
