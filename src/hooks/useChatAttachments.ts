"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AuditDocument } from "@/types/document";
import { apiClient } from "@/lib/api";
import { buildUploadForm, INDEXING_POLL_MS } from "@/hooks/useDocuments";
import { validateUploadFile } from "@/components/documents/upload-document-dialog";

export type AttachmentStatus = "uploading" | "indexing" | "ready" | "failed";

export interface ChatAttachment {
  key: string;
  name: string;
  status: AttachmentStatus;
  documentId?: string;
  error?: string;
}

function statusOf(doc: AuditDocument): AttachmentStatus {
  if (doc.ingestionStatus === "completed") return "ready";
  if (doc.ingestionStatus === "failed") return "failed";
  return "indexing";
}

function errorMessage(err: unknown): string {
  return err instanceof Error && err.message ? err.message : "Upload failed";
}

/**
 * Files attached in Counsel. Each one is uploaded to the open engagement as a
 * normal engagement document, so it is indexed, access-controlled and listed
 * on the engagement's documents page like any other upload. Counsel can cite
 * it once indexing finishes.
 */
export function useChatAttachments(engagementId?: string) {
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const ref = useRef<ChatAttachment[]>([]);
  ref.current = attachments;

  // Attachments belong to the engagement they were uploaded to.
  useEffect(() => {
    setAttachments([]);
  }, [engagementId]);

  const patch = (key: string, change: Partial<ChatAttachment>) =>
    setAttachments((prev) => prev.map((a) => (a.key === key ? { ...a, ...change } : a)));

  const attach = useCallback(
    async (files: File[]) => {
      if (!engagementId) return;
      for (const file of files) {
        const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const invalid = validateUploadFile(file);
        setAttachments((prev) => [
          ...prev,
          invalid
            ? { key, name: file.name, status: "failed", error: invalid }
            : { key, name: file.name, status: "uploading" },
        ]);
        if (invalid) continue;
        try {
          const doc = await apiClient.upload<AuditDocument>(
            "/documents/upload",
            buildUploadForm(file, { engagementId, docType: "evidence" })
          );
          patch(key, {
            documentId: doc.id,
            status: statusOf(doc),
            error: doc.ingestionError,
          });
        } catch (err) {
          patch(key, { status: "failed", error: errorMessage(err) });
        }
      }
    },
    [engagementId]
  );

  const dismiss = useCallback((key: string) => {
    setAttachments((prev) => prev.filter((a) => a.key !== key));
  }, []);

  // One status request per poll for every file still being indexed.
  const indexing = attachments.some((a) => a.status === "indexing");
  useEffect(() => {
    if (!indexing) return;
    const timer = setInterval(async () => {
      const ids = ref.current
        .filter((a) => a.status === "indexing" && a.documentId)
        .map((a) => a.documentId as string);
      if (ids.length === 0) return;
      const updated = await apiClient
        .post<AuditDocument[]>("/documents/refresh-status", { ids })
        .catch(() => [] as AuditDocument[]);
      const byId = new Map(updated.map((d) => [d.id, d]));
      setAttachments((prev) =>
        prev.map((a) => {
          const doc = a.documentId ? byId.get(a.documentId) : undefined;
          return doc ? { ...a, status: statusOf(doc), error: doc.ingestionError } : a;
        })
      );
    }, INDEXING_POLL_MS);
    return () => clearInterval(timer);
  }, [indexing]);

  return { attachments, attach, dismiss };
}
