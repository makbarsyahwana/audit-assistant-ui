"use client";

import { useCallback, useEffect, useState } from "react";
import { apiClient } from "@/lib/api";

export interface ChatThreadSummary {
  threadId: string;
  title: string;
  questions: number;
  startedAt: string;
  lastAt: string;
}

/** The signed-in user's conversations in one engagement, newest first. */
export function useChatThreads(engagementId?: string) {
  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!engagementId) {
      setThreads([]);
      return;
    }
    setLoading(true);
    try {
      setThreads(
        await apiClient.get<ChatThreadSummary[]>(
          `/chat/threads?engagementId=${encodeURIComponent(engagementId)}`
        )
      );
    } catch {
      setThreads([]);
    } finally {
      setLoading(false);
    }
  }, [engagementId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { threads, loading, refresh };
}
