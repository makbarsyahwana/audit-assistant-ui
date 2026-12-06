"use client";

import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, X } from "lucide-react";
import { useUploads, type TrackedUpload } from "@/contexts/UploadsContext";
import { cn } from "@/lib/utils";

const STATUS_TEXT: Record<TrackedUpload["status"], string> = {
  uploading: "Uploading…",
  indexing: "Indexing…",
  ready: "Ready",
  failed: "Failed",
};

function UploadRow({ upload, onDismiss }: { upload: TrackedUpload; onDismiss: (key: string) => void }) {
  const busy = upload.status === "uploading" || upload.status === "indexing";
  return (
    <li className="group flex items-start gap-2 rounded-md px-1.5 py-1 hover:bg-sidebar-accent/50" title={upload.error}>
      {busy ? (
        <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-sidebar-foreground/60" aria-hidden="true" />
      ) : upload.status === "ready" ? (
        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
      ) : (
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-sidebar-foreground">{upload.name}</p>
        <p className="truncate text-[11px] text-sidebar-foreground/55">
          <span className={cn(upload.status === "failed" && "text-destructive")}>
            {STATUS_TEXT[upload.status]}
            {upload.status === "failed" && upload.error ? `: ${upload.error}` : ""}
          </span>
          {upload.engagementName && ` · ${upload.engagementName}`}
        </p>
        {upload.status === "ready" && upload.engagementId && (
          <Link
            href={`/chat?engagement=${upload.engagementId}`}
            className="text-[11px] font-medium text-accent hover:underline"
          >
            Ask Counsel about it
          </Link>
        )}
      </div>
      {!busy && (
        <button
          type="button"
          onClick={() => onDismiss(upload.key)}
          aria-label={`Dismiss ${upload.name}`}
          className="shrink-0 rounded p-0.5 text-sidebar-foreground/40 hover:text-sidebar-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </li>
  );
}

/** The user's uploads and their indexing state, visible on every page. */
export function UploadsPanel() {
  const { uploads, dismiss, clearFinished } = useUploads();
  if (uploads.length === 0) return null;
  const busy = uploads.filter((u) => u.status === "uploading" || u.status === "indexing").length;
  const finished = uploads.length - busy;

  return (
    <section aria-label="Uploads" className="border-t border-sidebar-border px-3 py-2">
      <div className="flex items-center justify-between px-1.5 pb-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/50">
          {busy > 0 ? `Indexing ${busy} file${busy === 1 ? "" : "s"}` : "Uploads"}
        </p>
        {finished > 0 && (
          <button
            type="button"
            onClick={clearFinished}
            className="text-[10px] text-sidebar-foreground/50 hover:text-sidebar-foreground"
          >
            Clear
          </button>
        )}
      </div>
      <ul className="max-h-48 space-y-0.5 overflow-y-auto scrollbar-thin">
        {uploads.map((u) => (
          <UploadRow key={u.key} upload={u} onDismiss={dismiss} />
        ))}
      </ul>
    </section>
  );
}
