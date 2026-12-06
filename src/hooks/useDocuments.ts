"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import type { AuditDocument, UploadDocumentInput } from "@/types/document";
import { apiClient } from "@/lib/api";
import { useUploads } from "@/contexts/UploadsContext";

interface PaginatedResponse<T> {
  data: T[];
}

/** How often to re-check documents that are still being indexed. */
export const INDEXING_POLL_MS = 4000;

const isIndexing = (doc: AuditDocument) =>
  doc.ingestionStatus === "pending" || doc.ingestionStatus === "processing";

/** Build the multipart body POST /documents/upload expects. */
export function buildUploadForm(file: File, input: UploadDocumentInput): FormData {
  const form = new FormData();
  form.append("file", file);
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      form.append(key, String(value));
    }
  }
  return form;
}

export function useDocuments(engagementId?: string) {
  const [documents, setDocuments] = useState<AuditDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { upload } = useUploads();
  const documentsRef = useRef<AuditDocument[]>([]);
  documentsRef.current = documents;

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (engagementId) {
        params.set("engagementId", engagementId);
      }
      params.set("limit", "200");
      const response = await apiClient.get<PaginatedResponse<AuditDocument>>(
        `/documents?${params.toString()}`
      );
      setDocuments(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch documents");
    } finally {
      setLoading(false);
    }
  }, [engagementId]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  // Poll indexing status while any document is still pending/processing.
  const hasIndexing = documents.some(isIndexing);
  useEffect(() => {
    if (!hasIndexing) return;
    const timer = setInterval(async () => {
      const pending = documentsRef.current.filter(isIndexing);
      if (pending.length === 0) return;
      // One request per poll, whatever the number of files: a request per
      // document hit the API's 60 req/min throttle during bulk uploads.
      const updated = await apiClient
        .post<AuditDocument[]>("/documents/refresh-status", {
          ids: pending.map((d) => d.id),
        })
        .catch(() => [] as AuditDocument[]);
      const byId = new Map(updated.map((d) => [d.id, d]));
      setDocuments((prev) => prev.map((d) => byId.get(d.id) ?? d));
    }, INDEXING_POLL_MS);
    return () => clearInterval(timer);
  }, [hasIndexing]);

  /** Upload a file to this engagement and add it to the list as "processing". */
  const uploadDocument = useCallback(
    async (file: File, input: Omit<UploadDocumentInput, "engagementId">) => {
      // Tracked app-wide too, so the sidebar keeps showing it on other pages.
      const created = await upload(file, { ...input, engagementId });
      setDocuments((prev) => [created, ...prev]);
      return created;
    },
    [engagementId, upload]
  );

  const deleteDocument = useCallback(async (id: string) => {
    await apiClient.delete(`/documents/${id}`);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  }, []);

  return {
    documents,
    loading,
    error,
    refetch: fetchDocuments,
    uploadDocument,
    deleteDocument,
  };
}
