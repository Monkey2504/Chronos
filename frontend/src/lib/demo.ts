/**
 * Demo data — lets anyone click through the full product (dashboard,
 * flux, charts) with NO wallet, NO faucet, NO gas. Same screens as
 * the real app, fed with believable mock values. Clearly a demo.
 */
import type { Stream } from "@/src/hooks/use-streams";

const T = "0x0000000000000000000000000000000000000000" as `0x${string}`;
const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);
const eur = (n: number) => BigInt(Math.round(n * 1e6)); // 6-decimals USDC ≈ €

function streams(): Stream[] {
  const t = now();
  return [
    { id: 0, token: T, recipient: T, creator: T, totalAmount: eur(900), withdrawnAmount: eur(300), startTime: t - 10 * DAY, period: DAY, totalPeriods: 30, createdAt: t - 10 * DAY, label: "Salaire de juin", closed: false, role: "funder" },
    { id: 1, token: T, recipient: T, creator: T, totalAmount: eur(560), withdrawnAmount: eur(0), startTime: t - 2 * DAY, period: 7 * DAY, totalPeriods: 8, createdAt: t - 2 * DAY, label: "Budget courses", closed: false, role: "funder" },
  ];
}

export function demoStr(): {
  streams: Stream[]; active: Stream[]; loading: boolean; error: string | null; refetch: () => Promise<void>;
} {
  const list = streams();
  return { streams: list, active: list.filter((s) => !s.closed), loading: false, error: null, refetch: async () => {} };
}
