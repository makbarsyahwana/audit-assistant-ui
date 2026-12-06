"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AuditDocument, UploadDocumentInput } from "@/types/document";
import { apiClient } from "@/lib/api";
import { buildUploadForm, INDEXING_POLL_MS } from "@/hooks/useDocuments";

export type UploadStatus = "uploading" | "indexing" | "ready" | "failed";

export interface TrackedUpload {
  key: string;
  name: string;
  status: UploadStatus;
  engagementId?: string;
  engagementName?: string;
  documentId?: string;
  error?: string;
}

type UploadInput = UploadDocumentInput;

interface UploadsContextValue {
  uploads: TrackedUpload[];
  /** Upload a file and track it until it is indexed. Throws when the upload fails. */
  upload: (file: File, input: UploadInput) => Promise<AuditDocument>;
  /** Pick up uploads started elsewhere (e.g. the engagement documents page). */
  refresh: () => void;
  dismiss: (key: string) => void;
  clearFinished: () => void;
}

const UploadsContext = createContext<UploadsContextValue>({
  uploads: [],
  upload: (file, input) =>
    apiClient.upload<AuditDocument>("/documents/upload", buildUploadForm(file, input)),
  refresh: () => {},
  dismiss: () => {},
  clearFinished: () => {},
});

const DISMISSED_KEY = "audit-assistant-dismissed-uploads";
/** A just-uploaded file is kept even if a list fetched mid-upload misses it. */
const JUST_UPLOADED_MS = 60_000;

type ServerDoc = AuditDocument & { engagement?: { id: string; name: string } };

const isIndexing = (d: ServerDoc) =>
  d.ingestionStatus === "pending" || d.ingestionStatus === "processing";

function toTracked(doc: ServerDoc): TrackedUpload {
  const status: UploadStatus =
    doc.ingestionStatus === "completed" ? "ready" : doc.ingestionStatus === "failed" ? "failed" : "indexing";
  return {
    key: doc.id,
    documentId: doc.id,
    name: doc.title,
    status,
    engagementId: doc.engagementId,
    engagementName: doc.engagement?.name,
    error: status === "failed" ? doc.ingestionError : undefined,
  };
}

function readDismissed(): string[] {
  try {
    const raw = window.localStorage.getItem(DISMISSED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function writeDismissed(keys: string[]) {
  try {
    window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(keys.slice(-200)));
  } catch {
    // Private window or blocked storage: dismissals last for this page only.
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : "Upload failed";
}

/**
 * Tracks the signed-in user's uploads across the whole app. It lives in the
 * dashboard layout, so moving to another page does not lose an upload, and
 * it reloads the list from the API (GET /documents/my-uploads), so a reload
 * or another tab does not either.
 */
export function UploadsProvider({ children }: { children: React.ReactNode }) {
  const [server, setServer] = useState<ServerDoc[]>([]);
  const [local, setLocal] = useState<TrackedUpload[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const uploadedAt = useRef(new Map<string, number>());

  useEffect(() => setDismissed(readDismissed()), []);

  const refresh = useCallback(async () => {
    let docs: ServerDoc[];
    try {
      docs = await apiClient.get<ServerDoc[]>("/documents/my-uploads");
    } catch {
      return;
    }
    const listed = new Set(docs.map((d) => d.id));
    const now = Date.now();
    setServer((prev) => [
      ...prev.filter(
        (d) => !listed.has(d.id) && now - (uploadedAt.current.get(d.id) ?? 0) < JUST_UPLOADED_MS
      ),
      ...docs,
    ]);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const indexing = server.some(isIndexing);
  useEffect(() => {
    if (!indexing) return;
    const timer = setInterval(refresh, INDEXING_POLL_MS);
    return () => clearInterval(timer);
  }, [indexing, refresh]);

  const upload = useCallback(async (file: File, input: UploadInput) => {
    const key = `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setLocal((prev) => [...prev, { key, name: file.name, status: "uploading", engagementId: input.engagementId }]);
    try {
      const doc = await apiClient.upload<ServerDoc>("/documents/upload", buildUploadForm(file, input));
      uploadedAt.current.set(doc.id, Date.now());
      setLocal((prev) => prev.filter((u) => u.key !== key));
      setServer((prev) => [doc, ...prev.filter((d) => d.id !== doc.id)]);
      return doc;
    } catch (err) {
      setLocal((prev) =>
        prev.map((u) => (u.key === key ? { ...u, status: "failed", error: errorMessage(err) } : u))
      );
      throw err;
    }
  }, []);

  const dismiss = useCallback((key: string) => {
    setLocal((prev) => prev.filter((u) => u.key !== key));
    setDismissed((prev) => {
      const next = prev.includes(key) ? prev : [...prev, key];
      writeDismissed(next);
      return next;
    });
  }, []);

  const uploads = useMemo(() => {
    const hidden = new Set(dismissed);
    return [...local, ...server.map(toTracked)].filter((u) => !hidden.has(u.key));
  }, [local, server, dismissed]);

  const clearFinished = useCallback(() => {
    uploads.filter((u) => u.status === "ready" || u.status === "failed").forEach((u) => dismiss(u.key));
  }, [uploads, dismiss]);

  const value = useMemo(
    () => ({ uploads, upload, refresh, dismiss, clearFinished }),
    [uploads, upload, refresh, dismiss, clearFinished]
  );
  return <UploadsContext.Provider value={value}>{children}</UploadsContext.Provider>;
}

export function useUploads() {
  return useContext(UploadsContext);
}
