import { STATUSES } from "@/lib/config";
const COLORS: Record<string, string> = {
  requested: "bg-[#fff6d6] text-[#5c4510]", confirmed: "bg-[#e6eefc] text-[#13285a]", parked: "bg-[#e9e4f7] text-[#3b2a6b]",
  out_for_delivery: "bg-[#fdebd5] text-[#7a4210]", completed: "bg-[#eef7ee] text-[#1f4d1f]", cancelled: "bg-[#ece7dc] text-[#5a6272]",
};
export default function StatusBadge({ s }: { s: string }) {
  const label = STATUSES.find((x) => x.id === s)?.label ?? s;
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${COLORS[s] ?? ""}`} data-status={s}>{label}</span>;
}
