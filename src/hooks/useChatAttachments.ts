"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useUploads, type TrackedUpload } from "@/contexts/UploadsContext";
import { validateUploadFile } from "@/components/documents/upload-document-dialog";

export type AttachmentStatus = TrackedUpload["status"];
export type ChatAttachment = Pick<TrackedUpload, "key" | "name" | "status" | "error">;

/**
 * Files attached in Counsel. Each one is uploaded to the open engagement as a
 * normal engagement document (indexed, access-controlled, listed on the
 * engagement's documents page). Tracking lives in the app-wide uploads
 * context, so the chips come back after visiting another page or reloading.
 */
export function useChatAttachments(engagementId?: string) {
  const { uploads, upload, dismiss } = useUploads();
  // Files refused before upload (wrong type, too large) only matter here.
  const [rejected, setRejected] = useState<ChatAttachment[]>([]);

  useEffect(() => {
    setRejected([]);
  }, [engagementId]);

  const attach = useCallback(
    async (files: File[]) => {
      if (!engagementId) return;
      await Promise.all(
        files.map(async (file) => {
          const invalid = validateUploadFile(file);
          if (invalid) {
            const key = `rejected-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            setRejected((prev) => [...prev, { key, name: file.name, status: "failed", error: invalid }]);
            return;
          }
          // A failed upload is recorded (with its reason) by the uploads context.
          await upload(file, { engagementId, docType: "evidence" }).catch(() => undefined);
        })
      );
    },
    [engagementId, upload]
  );

  const remove = useCallback(
    (key: string) => {
      if (key.startsWith("rejected-")) {
        setRejected((prev) => prev.filter((a) => a.key !== key));
      } else {
        dismiss(key);
      }
    },
    [dismiss]
  );

  const attachments = useMemo(
    () => [...uploads.filter((u) => u.engagementId === engagementId), ...rejected],
    [uploads, engagementId, rejected]
  );

  return { attachments, attach, dismiss: remove };
}
