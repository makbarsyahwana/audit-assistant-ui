"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  Lock,
  Paperclip,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useGlobalDocuments } from "@/hooks/useGlobalDocuments";
import { UAT_JURISDICTIONS, docJurisdiction, type JurisdictionCode } from "@/lib/jurisdictions";
import { ACCEPTED_EXTENSIONS } from "@/components/documents/upload-document-dialog";
import type { ChatAttachment } from "@/hooks/useChatAttachments";

const ATTACHMENT_LABEL: Record<ChatAttachment["status"], string> = {
  uploading: "Uploading…",
  indexing: "Indexing…",
  ready: "Ready to ask about",
  failed: "Failed",
};

function AttachmentChip({
  attachment,
  onDismiss,
}: {
  attachment: ChatAttachment;
  onDismiss?: (key: string) => void;
}) {
  const { status } = attachment;
  const busy = status === "uploading" || status === "indexing";
  return (
    <li
      className={cn(
        "flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
        status === "failed"
          ? "border-destructive/40 bg-destructive/10 text-destructive"
          : "border-border bg-muted/50 text-foreground"
      )}
      title={attachment.error ?? undefined}
    >
      {busy ? (
        <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden="true" />
      ) : status === "ready" ? (
        <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
      ) : (
        <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
      )}
      <span className="max-w-[220px] truncate font-medium">{attachment.name}</span>
      <span className={cn("shrink-0", status !== "failed" && "text-muted-foreground")}>
        · {ATTACHMENT_LABEL[status]}
        {status === "failed" && attachment.error ? `: ${attachment.error}` : ""}
      </span>
      {!busy && onDismiss && (
        <button
          type="button"
          onClick={() => onDismiss(attachment.key)}
          aria-label={`Remove ${attachment.name} from this list`}
          className="ml-0.5 shrink-0 rounded text-muted-foreground hover:text-foreground"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </li>
  );
}

interface ChatInputProps {
  onSend: (
    message: string,
    options?: {
      mode?: "audit" | "legal" | "compliance";
      forceDeepAnalysis?: boolean;
      knowledgeSourceIds?: string[];
      jurisdictions?: string[];
      includeGlobal?: boolean;
    }
  ) => void;
  loading?: boolean;
  /** Blocks typing and sending (e.g. no engagement chosen yet). */
  disabled?: boolean;
  placeholder?: string;
  /** Legal mode: pre-select engagement default jurisdiction when user has not picked chips */
  defaultJurisdiction?: string;
  appMode?: "audit" | "legal" | "compliance";
  /** Upload files to the open engagement. The Files button is hidden without it. */
  onAttachFiles?: (files: File[]) => void;
  /** Files attached in this conversation and their indexing state. */
  attachments?: ChatAttachment[];
  onDismissAttachment?: (key: string) => void;
}

export function ChatInput({
  onSend,
  loading = false,
  disabled = false,
  placeholder = "Ask a question about your audit documents…",
  defaultJurisdiction,
  appMode = "audit",
  onAttachFiles,
  attachments = [],
  onDismissAttachment,
}: ChatInputProps) {
  const [input, setInput] = useState("");
  const [deepAnalysis, setDeepAnalysis] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);
  const [selectedJurisdictions, setSelectedJurisdictions] = useState<JurisdictionCode[]>([]);
  const [engagementOnly, setEngagementOnly] = useState(false);
  const sourcesRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const canAttach = Boolean(onAttachFiles) && !disabled;
  const { documents: globalDocs } = useGlobalDocuments();

  // Jurisdiction chips are only meaningful in legal mode; reset selection when leaving
  // legal so audit/compliance queries don't carry stale filters.
  useEffect(() => {
    if (appMode !== "legal" && selectedJurisdictions.length > 0) {
      setSelectedJurisdictions([]);
    }
  }, [appMode, selectedJurisdictions.length]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (sourcesRef.current && !sourcesRef.current.contains(e.target as Node)) {
        setShowSources(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredGlobalDocs = useMemo(() => {
    if (selectedJurisdictions.length === 0) return globalDocs;
    return globalDocs.filter((doc) => {
      const j = docJurisdiction(doc);
      return j && selectedJurisdictions.includes(j as JurisdictionCode);
    });
  }, [globalDocs, selectedJurisdictions]);

  function toggleSource(id: string) {
    setSelectedSourceIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function toggleJurisdiction(code: JurisdictionCode) {
    setSelectedJurisdictions((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;

    const jurisdictions =
      selectedJurisdictions.length > 0
        ? selectedJurisdictions
        : undefined;

    onSend(input.trim(), {
      mode: appMode,
      forceDeepAnalysis: deepAnalysis,
      knowledgeSourceIds: selectedSourceIds.length > 0 ? selectedSourceIds : undefined,
      jurisdictions,
      includeGlobal: engagementOnly ? false : undefined,
    });
    setInput("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleFiles = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length > 0 && canAttach) onAttachFiles?.(files);
  };

  return (
    <form
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        if (!canAttach || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        if (!canAttach) return;
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <div
        className={cn(
          "rounded-xl border border-border bg-card shadow-sm focus-within:shadow-md focus-within:border-foreground/20 transition-all",
          dragging && "border-accent ring-2 ring-accent/30"
        )}
      >
        {attachments.length > 0 && (
          <ul aria-label="Attached files" className="flex flex-wrap gap-1.5 px-4 pt-3">
            {attachments.map((a) => (
              <AttachmentChip key={a.key} attachment={a} onDismiss={onDismissAttachment} />
            ))}
          </ul>
        )}
        <div className="px-4 pt-4 pb-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={3}
            disabled={loading || disabled}
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 scrollbar-thin"
          />
        </div>

        {appMode === "legal" && defaultJurisdiction && selectedJurisdictions.length === 0 && (
          <p className="px-4 pb-1 text-[10px] text-muted-foreground">
            Default jurisdiction for this matter: <span className="font-medium">{defaultJurisdiction}</span>
          </p>
        )}

        {appMode === "legal" && (
          <div className="flex flex-wrap gap-1 px-3 pb-2 border-b border-border/60">
            {UAT_JURISDICTIONS.map(({ code, label }) => {
              const active = selectedJurisdictions.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleJurisdiction(code)}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-medium border transition-colors",
                    active
                      ? "bg-accent text-white border-accent"
                      : "bg-muted/50 text-muted-foreground border-border hover:bg-muted"
                  )}
                  title={label}
                >
                  {code}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border/60 px-3 py-2">
          <div className="flex items-center gap-0.5">
            {onAttachFiles && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  hidden
                  accept={ACCEPTED_EXTENSIONS.join(",")}
                  data-testid="chat-file-input"
                  onChange={(e) => {
                    handleFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={!canAttach}
                  onClick={() => fileInputRef.current?.click()}
                  title="Add files to this engagement so Counsel can answer from them"
                  className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  Files
                </button>
              </>
            )}

            <div ref={sourcesRef} className="relative">
              <button
                type="button"
                onClick={() => setShowSources((v) => !v)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                  selectedSourceIds.length > 0
                    ? "bg-accent/10 text-accent font-semibold"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Globe className="h-3.5 w-3.5" />
                Sources
                {selectedSourceIds.length > 0 && (
                  <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-white">
                    {selectedSourceIds.length}
                  </span>
                )}
              </button>

              {showSources && (
                <div className="absolute bottom-full left-0 mb-2 w-72 rounded-lg border border-border bg-card shadow-lg z-50">
                  <div className="flex items-center justify-between border-b border-border px-3 py-2">
                    <span className="text-xs font-semibold text-foreground">External Knowledge Sources</span>
                    {selectedSourceIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedSourceIds([])}
                        className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <X className="h-3 w-3" />
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="max-h-56 overflow-y-auto py-1 scrollbar-thin">
                    {filteredGlobalDocs.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                        {selectedJurisdictions.length > 0
                          ? "No sources for selected jurisdictions"
                          : "No external sources available"}
                      </p>
                    ) : (
                      filteredGlobalDocs.map((doc) => {
                        const selected = selectedSourceIds.includes(doc.id);
                        const j = docJurisdiction(doc);
                        return (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => toggleSource(doc.id)}
                            className={cn(
                              "flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors hover:bg-muted",
                              selected && "bg-accent/5"
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                                selected
                                  ? "border-accent bg-accent text-white"
                                  : "border-border bg-background"
                              )}
                            >
                              {selected && <Check className="h-2.5 w-2.5" />}
                            </span>
                            <span className="flex-1 truncate font-medium text-foreground">
                              {j ? `[${j}] ` : ""}
                              {doc.title}
                            </span>
                            <span className="shrink-0 text-[10px] text-muted-foreground">{doc.docType}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setEngagementOnly((v) => !v)}
              title={
                engagementOnly
                  ? "Engagement-only: shared global corpus excluded"
                  : "Toggle to scope retrieval to this engagement only"
              }
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                engagementOnly
                  ? "bg-accent/10 text-accent font-semibold"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Lock className="h-3.5 w-3.5" />
              Engagement only
            </button>

            <button
              type="button"
              onClick={() => setDeepAnalysis(!deepAnalysis)}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                deepAnalysis
                  ? "bg-accent/10 text-accent font-semibold"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {deepAnalysis ? "Deep Analysis" : "Improve"}
            </button>
          </div>

          <button
            type="submit"
            disabled={!input.trim() || loading || disabled}
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
              input.trim() && !loading
                ? "bg-foreground text-background hover:bg-foreground/85"
                : "bg-muted text-muted-foreground cursor-not-allowed"
            )}
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
