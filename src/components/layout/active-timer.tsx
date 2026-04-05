"use client";

import { useState, useEffect } from "react";
import { Clock, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getActiveTimer, clockOut } from "@/lib/actions/time";
import { useRouter } from "next/navigation";

interface ActiveTimerProps {
  userId: string;
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, "0")}:${minutes
    .toString()
    .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export function ActiveTimer({ userId }: ActiveTimerProps) {
  const router = useRouter();
  const [timer, setTimer] = useState<{
    id: string;
    clockIn: Date;
    projectId: string;
  } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [stopping, setStopping] = useState(false);

  // Fetch active timer on mount and periodically
  useEffect(() => {
    let mounted = true;

    async function fetchTimer() {
      const active = await getActiveTimer(userId);
      if (!mounted) return;
      if (active) {
        setTimer({
          id: active.id,
          clockIn: active.clockIn,
          projectId: active.projectId,
        });
      } else {
        setTimer(null);
      }
    }

    fetchTimer();
    const interval = setInterval(fetchTimer, 30000); // refresh every 30s
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [userId]);

  // Tick every second when timer is active
  useEffect(() => {
    if (!timer) {
      setElapsed(0);
      return;
    }

    function tick() {
      setElapsed(Date.now() - timer!.clockIn.getTime());
    }

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [timer]);

  async function handleStop() {
    if (!timer) return;
    setStopping(true);
    await clockOut(timer.id);
    setTimer(null);
    setStopping(false);
    router.refresh();
  }

  if (!timer) return null;

  return (
    <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-1.5">
      <Clock className="h-3.5 w-3.5 text-green-400 animate-pulse" />
      <span className="text-sm font-mono font-medium text-green-400">
        {formatElapsed(elapsed)}
      </span>
      <Button
        variant="ghost"
        size="icon"
        className="h-6 w-6 text-red-400 hover:text-red-300 hover:bg-red-500/10"
        onClick={handleStop}
        disabled={stopping}
      >
        <Square className="h-3 w-3 fill-current" />
      </Button>
    </div>
  );
}
