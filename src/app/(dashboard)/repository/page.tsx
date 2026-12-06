"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderOpen, Search, FileText, Users, MessageSquare } from "lucide-react";
import { UploadDocumentDialog } from "@/components/documents/upload-document-dialog";
import { useModeContext } from "@/contexts/ModeContext";
import { useEngagements } from "@/hooks/useEngagements";
import { buildUploadForm } from "@/hooks/useDocuments";
import { apiClient } from "@/lib/api";
import { GLOBAL_ENGAGEMENT_ID } from "@/lib/constants";
import type { Engagement } from "@/types/engagement";
import { cn, formatBytes } from "@/lib/utils";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function CollectionCard({ engagement }: { engagement: Engagement }) {
  const docs = engagement.stats?.documentCount ?? 0;
  const size = engagement.stats?.totalSizeBytes ?? 0;
  const shared = (engagement.members?.length ?? 0) > 1;
  return (
    <div className="group rounded-lg border border-border bg-card transition-all hover:border-foreground/20 hover:shadow-sm">
      <Link href={`/engagements/${engagement.id}/documents`} className="block p-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted">
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{engagement.name}</p>
            {engagement.description && (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{engagement.description}</p>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <FileText className="h-3 w-3" />
            {docs.toLocaleString()} doc{docs === 1 ? "" : "s"}
          </span>
          {size > 0 && <span>{formatBytes(size)}</span>}
          {shared && (
            <span className="flex items-center gap-1 text-blue-600">
              <Users className="h-3 w-3" />
              Shared
            </span>
          )}
          <span className="ml-auto">Updated {formatDate(engagement.updatedAt)}</span>
        </div>
      </Link>
      <div className="flex border-t border-border text-xs">
        <Link
          href={`/engagements/${engagement.id}/documents`}
          className="flex-1 px-4 py-2 text-muted-foreground hover:text-foreground"
        >
          Open documents
        </Link>
        <Link
          href={`/chat?engagement=${engagement.id}`}
          className="flex items-center gap-1 border-l border-border px-4 py-2 text-muted-foreground hover:text-foreground"
        >
          <MessageSquare className="h-3 w-3" />
          Ask Counsel
        </Link>
      </div>
    </div>
  );
}

export default function RepositoryPage() {
  const router = useRouter();
  const { mode, config } = useModeContext();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"collections" | "extracts">("collections");
  // Fetch the current mode's engagements. This used to always fetch Audit
  // engagements and then compare "AUDIT" with "audit", so the page showed
  // nothing in Legal or Compliance mode.
  const { engagements, loading } = useEngagements(mode);
  const [uploadTarget, setUploadTarget] = useState("");

  const collections = useMemo(
    () => engagements.filter((e) => e.id !== GLOBAL_ENGAGEMENT_ID),
    [engagements]
  );
  const filtered = collections.filter(
    (c) =>
      search === "" ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.framework ?? "").toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    if (!collections.some((c) => c.id === uploadTarget)) {
      setUploadTarget(collections[0]?.id ?? "");
    }
  }, [collections, uploadTarget]);

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-border px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl font-normal text-foreground">Repository</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Securely store, organize, and analyze your {config.terminology.documentPlural.toLowerCase()}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Upload to
              <select
                aria-label="Engagement to upload to"
                value={uploadTarget}
                onChange={(e) => setUploadTarget(e.target.value)}
                className="h-9 max-w-[220px] rounded-md border border-input bg-background px-2 text-sm text-foreground"
                disabled={collections.length === 0}
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <UploadDocumentDialog
              disabled={!uploadTarget}
              onUpload={async (file, input) => {
                await apiClient.upload(
                  "/documents/upload",
                  buildUploadForm(file, { ...input, engagementId: uploadTarget })
                );
                // The engagement's documents page shows indexing progress.
                router.push(`/engagements/${uploadTarget}/documents`);
              }}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-4 flex items-center gap-1">
          {(["collections", "extracts"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm capitalize transition-colors",
                activeTab === tab
                  ? "bg-foreground/5 font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab === "collections" ? "Collections" : "Extracts"}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "collections" && (
        <div className="border-b border-border px-6 py-3">
          <div className="relative max-w-md">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search collections…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-border bg-background py-1.5 pl-8 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground/20"
            />
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {activeTab === "collections" && (
          <>
            {!loading && (
              <p className="mb-3 text-xs text-muted-foreground">
                {filtered.length} collection{filtered.length !== 1 ? "s" : ""} · one per{" "}
                {mode} engagement
              </p>
            )}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {loading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-32 animate-pulse rounded-lg border border-border bg-card" />
                  ))
                : filtered.map((e) => <CollectionCard key={e.id} engagement={e} />)}
              {!loading && filtered.length === 0 && (
                <div className="col-span-full py-16 text-center text-sm text-muted-foreground">
                  {collections.length === 0
                    ? `No ${mode} engagements yet. Create one on the Engagements page, or switch mode.`
                    : "No collections match your search."}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === "extracts" && (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Extracts (tables of fields pulled from many documents) are not available yet.
          </div>
        )}
      </div>
    </div>
  );
}
