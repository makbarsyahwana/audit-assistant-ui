"use client";

import { useState, useEffect, useCallback } from "react";
import type { AuditTrailEntry, QueryLogEntry, AuditEventType } from "@/types/admin";
import { apiClient } from "@/lib/api";
import {
  normalizeAuditEvent,
  normalizeQueryLog,
  type ApiAuditEvent,
  type ApiQueryLog,
  type Paginated,
} from "@/lib/normalize-audit";

/** How many recent rows the page shows per list. */
const EVENTS_LIMIT = 200;
const QUERY_LOGS_LIMIT = 100;

export function useAuditTrail() {
  const [entries, setEntries] = useState<AuditTrailEntry[]>([]);
  const [queryLogs, setQueryLogs] = useState<QueryLogEntry[]>([]);
  const [unansweredTotal, setUnansweredTotal] = useState(0);
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const abstainedParam = unansweredOnly ? "&abstained=true" : "";
      const [events, logs, unanswered] = await Promise.all([
        apiClient.get<Paginated<ApiAuditEvent>>(`/audit-trail/events?limit=${EVENTS_LIMIT}`),
        apiClient.get<Paginated<ApiQueryLog>>(
          `/audit-trail/queries?limit=${QUERY_LOGS_LIMIT}${abstainedParam}`,
        ),
        apiClient.get<Paginated<ApiQueryLog>>("/audit-trail/queries?limit=1&abstained=true"),
      ]);
      setEntries((events.data ?? []).map(normalizeAuditEvent));
      setQueryLogs((logs.data ?? []).map(normalizeQueryLog));
      setUnansweredTotal(unanswered.meta?.total ?? 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch audit trail");
    } finally {
      setLoading(false);
    }
  }, [unansweredOnly]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filterByType = useCallback(
    (type: AuditEventType | "all") => {
      if (type === "all") return entries;
      return entries.filter((e) => e.eventType === type);
    },
    [entries]
  );

  const exportCsv = useCallback(() => {
    const header = "ID,Event Type,User,Engagement,Description,Timestamp\n";
    const rows = entries
      .map(
        (e) =>
          `"${e.id}","${e.eventType}","${e.userName}","${e.engagementName ?? ""}","${e.description}","${e.timestamp}"`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [entries]);

  return {
    entries,
    queryLogs,
    unansweredTotal,
    unansweredOnly,
    setUnansweredOnly,
    loading,
    error,
    refetch: fetchData,
    filterByType,
    exportCsv,
  };
}
