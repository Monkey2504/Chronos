/** Ticks every second. Use sparingly. */
import { useEffect, useState } from "react";

export function useTick(intervalMs: number = 1000): number {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return Math.floor(Date.now() / 1000);
}
