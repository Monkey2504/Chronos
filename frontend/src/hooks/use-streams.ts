/** Reads Chronos streams from the chain. Polls every 12 s; vesting is computed client-side. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { CHRONOS_ABI, isNetworkConfigured } from "@/src/lib/contracts";
import { useWallet } from "@/src/lib/wallet";

export type Stream = {
  id: number;
  token: `0x${string}`;
  recipient: `0x${string}`;
  creator?: `0x${string}`;
  totalAmount: bigint;
  withdrawnAmount: bigint;
  startTime: number;
  period: number;
  totalPeriods: number;
  createdAt: number;
  label: string;
  closed: boolean;
  role?: "funder" | "beneficiary";
};

/** Vested amount at a given unix time — mirrors the on-chain formula exactly. */
export function streamVested(s: Stream, nowSec: number): bigint {
  if (nowSec <= s.startTime) return 0n;
  const elapsed = Math.floor((nowSec - s.startTime) / s.period);
  if (elapsed >= s.totalPeriods) return s.totalAmount;
  return (s.totalAmount * BigInt(elapsed)) / BigInt(s.totalPeriods);
}

/** Vested-but-unclaimed amount at a given unix time. */
export function streamClaimable(s: Stream, nowSec: number): bigint {
  const vested = streamVested(s, nowSec);
  return vested > s.withdrawnAmount ? vested - s.withdrawnAmount : 0n;
}

export function useStreams() {
  const { account, publicClient, network } = useWallet();
  const [streams, setStreams] = useState<Stream[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    if (!account || !isNetworkConfigured(network)) {
      setStreams([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // 1. Fetch streams created by the user (sent streams)
      const rawSent = await publicClient.readContract({
        address: network.chronos,
        abi: CHRONOS_ABI,
        functionName: "getStreams",
        args: [account],
      });
      const sentList: Stream[] = (rawSent as readonly any[]).map((s, i) => ({
        id: i,
        token: s.token as `0x${string}`,
        recipient: s.recipient as `0x${string}`,
        creator: account as `0x${string}`,
        totalAmount: s.totalAmount as bigint,
        withdrawnAmount: s.withdrawnAmount as bigint,
        startTime: Number(s.startTime),
        period: Number(s.period),
        totalPeriods: Number(s.totalPeriods),
        createdAt: Number(s.createdAt),
        label: s.label as string,
        closed: s.closed as boolean,
        role: "funder",
      }));

      // 2. Fetch streams received by the user (as recipient)
      const refs = (await publicClient.readContract({
        address: network.chronos,
        abi: CHRONOS_ABI,
        functionName: "getStreamsForRecipient",
        args: [account],
      })) as readonly { creator: `0x${string}`; streamId: bigint }[];

      const receivedList: Stream[] = [];
      if (refs && refs.length > 0) {
        const details = await Promise.all(
          refs.map(async (ref) => {
            try {
              // Avoid duplicate display for self-streams (already in sentList)
              if (ref.creator.toLowerCase() === account.toLowerCase()) {
                return null;
              }
              const s = (await publicClient.readContract({
                address: network.chronos,
                abi: CHRONOS_ABI,
                functionName: "getStream",
                args: [ref.creator, ref.streamId],
              })) as any;
              return {
                id: Number(ref.streamId),
                token: s.token as `0x${string}`,
                recipient: account as `0x${string}`,
                creator: ref.creator as `0x${string}`,
                totalAmount: s.totalAmount as bigint,
                withdrawnAmount: s.withdrawnAmount as bigint,
                startTime: Number(s.startTime),
                period: Number(s.period),
                totalPeriods: Number(s.totalPeriods),
                createdAt: Number(s.createdAt),
                label: s.label as string,
                closed: s.closed as boolean,
                role: "beneficiary" as const,
              };
            } catch (err) {
              console.error("[use-streams] error fetching received stream detail", err);
              return null;
            }
          })
        );
        for (const item of details) {
          if (item) receivedList.push(item);
        }
      }

      const list = [...sentList, ...receivedList];
      setStreams(list);
    } catch (e: any) {
      setError(e?.shortMessage || e?.message || "Erreur de lecture");
    } finally {
      setLoading(false);
    }
  }, [account, network, publicClient]);

  useEffect(() => {
    refetch();
    if (!account) return;
    const id = setInterval(refetch, 12000);
    return () => clearInterval(id);
  }, [refetch, account]);

  const active = useMemo(() => streams.filter((s) => !s.closed), [streams]);

  return { streams, active, loading, error, refetch };
}

export function aggregateStreams(streams: Stream[], nowSec: number) {
  let locked = 0n;
  let claimableNow = 0n;
  let withdrawn = 0n;
  for (const s of streams) {
    // Only aggregate if the user is the recipient of the funds
    const isSelfStream = s.role === "funder" && s.recipient.toLowerCase() === s.creator?.toLowerCase();
    const isReceivedStream = s.role === "beneficiary";
    if (isSelfStream || isReceivedStream) {
      withdrawn += s.withdrawnAmount;
      if (s.closed) continue;
      const vested = streamVested(s, nowSec);
      const claimable = vested > s.withdrawnAmount ? vested - s.withdrawnAmount : 0n;
      claimableNow += claimable;
      locked += s.totalAmount > vested ? s.totalAmount - vested : 0n;
    }
  }
  return { locked, claimableNow, withdrawn };
}
