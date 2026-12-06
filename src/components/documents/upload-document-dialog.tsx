"use client";

import { useRef, useState } from "react";
import { Loader2, Upload, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ConfidentialityLevel,
  DocumentType,
  UploadDocumentInput,
} from "@/types/document";

/** Mirrors the RAG engine's upload validator (ASI05). */
export const ACCEPTED_EXTENSIONS = [".pdf", ".docx", ".xlsx", ".pptx", ".txt", ".csv", ".md", ".json"];
export const MAX_UPLOAD_MB = 50;

const docTypeOptions: { label: string; value: DocumentType }[] = [
  { label: "Policy", value: "policy" },
  { label: "Framework", value: "framework" },
  { label: "Workpaper", value: "workpaper" },
  { label: "Evidence", value: "evidence" },
  { label: "Report", value: "report" },
  { label: "Ticket", value: "ticket" },
  { label: "Regulation", value: "regulation" },
  { label: "Contract", value: "contract" },
  { label: "Other", value: "other" },
];

const confidentialityOptions: { label: string; value: ConfidentialityLevel }[] = [
  { label: "Public", value: "public" },
  { label: "Internal", value: "internal" },
  { label: "Confidential", value: "confidential" },
  { label: "Restricted", value: "restricted" },
];

/** Returns an error message, or null when the file can be uploaded. */
export function validateUploadFile(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return `This file type isn't supported. Use ${ACCEPTED_EXTENSIONS.join(", ")}.`;
  }
  if (file.size === 0) return "The file is empty.";
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
    return `The file is larger than ${MAX_UPLOAD_MB} MB.`;
  }
  return null;
}

interface UploadDocumentDialogProps {
  onUpload: (file: File, input: Omit<UploadDocumentInput, "engagementId">) => Promise<unknown>;
  /** Disable the trigger button (e.g. no engagement chosen yet). */
  disabled?: boolean;
}

export function UploadDocumentDialog({ onUpload, disabled = false }: UploadDocumentDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState("");
  const [docType, setDocType] = useState<DocumentType>("evidence");
  const [confidentiality, setConfidentiality] = useState<ConfidentialityLevel>("internal");
  const [controlId, setControlId] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setFile(null);
    setTitle("");
    setDocType("evidence");
    setConfidentiality("internal");
    setControlId("");
    setPeriodStart("");
    setPeriodEnd("");
    setError(null);
  };

  const pick = (picked: File | undefined) => {
    if (!picked) return;
    const problem = validateUploadFile(picked);
    setError(problem);
    setFile(problem ? null : picked);
    if (!problem && !title) setTitle(picked.name.replace(/\.[^.]+$/, ""));
  };

  const submit = async () => {
    if (!file) {
      setError("Choose a file to upload.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onUpload(file, {
        title: title.trim() || undefined,
        docType,
        confidentiality,
        controlId: controlId.trim() || undefined,
        periodStart: periodStart || undefined,
        periodEnd: periodEnd || undefined,
      });
      reset();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submitting) return;
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button disabled={disabled}>
          <Upload className="mr-2 h-4 w-4" />
          Upload Document
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload Document</DialogTitle>
          <DialogDescription>
            The file is stored with the engagement and indexed so it can be cited in answers.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label htmlFor="upload-file" className="text-sm font-medium">
              File
            </label>
            <div
              role="button"
              tabIndex={0}
              onClick={() => inputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                pick(e.dataTransfer.files?.[0]);
              }}
              className={`flex cursor-pointer items-center justify-center rounded-lg border-2 border-dashed p-6 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                dragging ? "border-foreground/60 bg-muted/50" : "border-muted-foreground/25 hover:border-muted-foreground/50"
              }`}
            >
              {file ? (
                <div className="flex items-center gap-2 text-sm min-w-0">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate font-medium">{file.name}</span>
                  <span className="text-muted-foreground shrink-0">
                    {(file.size / (1024 * 1024)).toFixed(1)} MB
                  </span>
                  <button
                    type="button"
                    aria-label="Remove file"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                    }}
                    className="rounded p-0.5 hover:bg-muted"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="text-center">
                  <Upload className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">Drag a file here or click to browse</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">
                    PDF, DOCX, XLSX, PPTX, TXT, CSV, MD, JSON · up to {MAX_UPLOAD_MB} MB
                  </p>
                </div>
              )}
            </div>
            <input
              ref={inputRef}
              id="upload-file"
              type="file"
              accept={ACCEPTED_EXTENSIONS.join(",")}
              className="sr-only"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="upload-title" className="text-sm font-medium">
              Title
            </label>
            <Input
              id="upload-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Defaults to the file name"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-sm font-medium">Document type</label>
              <Select value={docType} onValueChange={(v) => setDocType(v as DocumentType)}>
                <SelectTrigger aria-label="Document type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {docTypeOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Confidentiality</label>
              <Select
                value={confidentiality}
                onValueChange={(v) => setConfidentiality(v as ConfidentialityLevel)}
              >
                <SelectTrigger aria-label="Confidentiality">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {confidentialityOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <label htmlFor="upload-control" className="text-sm font-medium">
              Control ID <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="upload-control"
              value={controlId}
              onChange={(e) => setControlId(e.target.value)}
              placeholder="e.g. AC-01"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label htmlFor="upload-period-start" className="text-sm font-medium">
                Period start
              </label>
              <Input
                id="upload-period-start"
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="upload-period-end" className="text-sm font-medium">
                Period end
              </label>
              <Input
                id="upload-period-end"
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={submitting}
            onClick={() => {
              reset();
              setOpen(false);
            }}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={submitting || !file}>
            {submitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            {submitting ? "Uploading…" : "Upload & index"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
