"use client";

import { Suspense, useState, useEffect, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Briefcase, Eye, History, Plus, ShieldCheck } from "lucide-react";
import { ChatMessage } from "@/components/chat/chat-message";
import { ChatInput } from "@/components/chat/chat-input";
import { EmptyChat } from "@/components/chat/empty-chat";
import { DeepAnalysisProgress } from "@/components/chat/deep-analysis-progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useModeContext } from "@/contexts/ModeContext";
import { useChat } from "@/hooks/useChat";
import { useChatAttachments } from "@/hooks/useChatAttachments";
import { useChatThreads } from "@/hooks/useChatThreads";
import { useEngagement, useEngagements } from "@/hooks/useEngagements";
import { cn } from "@/lib/utils";
import { GLOBAL_ENGAGEMENT_ID } from "@/lib/constants";

export type DetailLevel = "user" | "audit";

function chatUrl(engagementId: string, threadId?: string | null) {
  const params = new URLSearchParams({ engagement: engagementId });
  if (threadId) params.set("thread", threadId);
  return `/chat?${params.toString()}`;
}

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Shown when Counsel is opened without an engagement: every question needs one. */
function EngagementPicker({ onPick }: { onPick: (id: string) => void }) {
  const { mode } = useModeContext();
  const { engagements: all, loading } = useEngagements(null);
  const engagements = useMemo(() => {
    const inMode = (e: { mode?: string }) => Number(e.mode?.toLowerCase() === mode);
    // The shared library's container engagement is searched alongside every
    // engagement; it is not something to chat in on its own.
    return all
      .filter((e) => e.id !== GLOBAL_ENGAGEMENT_ID)
      .sort((a, b) => inMode(b) - inMode(a) || a.name.localeCompare(b.name));
  }, [all, mode]);

  return (
    <div className="mx-auto max-w-xl space-y-4 px-8 pt-16">
      <div className="space-y-1">
        <h1 className="flex items-center gap-2 text-base font-semibold">
          <Briefcase className="h-4 w-4" aria-hidden="true" />
          Choose an engagement
        </h1>
        <p className="text-sm text-muted-foreground">
          Counsel answers from one engagement&apos;s documents (plus the shared library), so pick
          the engagement your question is about. Nothing is created for you.
        </p>
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading engagements…</p>
      ) : engagements.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          You are not a member of any engagement yet. Ask an engagement manager to add you.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border" aria-label="Engagements">
          {engagements.map((e) => (
            <li key={e.id}>
              <button
                onClick={() => onPick(e.id)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-muted/50"
              >
                <span className="font-medium">{e.name}</span>
                {e.mode && (
                  <span className="text-xs capitalize text-muted-foreground">
                    {e.mode.toLowerCase()}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChatPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const engagementId = searchParams.get("engagement") ?? undefined;
  const threadParam = searchParams.get("thread");
  const { engagement } = useEngagement(engagementId);
  const { messages, loading, error, threadId, sendMessage, clearMessages, loadThread } =
    useChat(engagementId);
  const { threads, refresh: refreshThreads } = useChatThreads(engagementId);
  const { attachments, attach, dismiss } = useChatAttachments(engagementId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [detailLevel, setDetailLevel] = useState<DetailLevel>("user");
  const [isDeepAnalysis, setIsDeepAnalysis] = useState(false);

  // Reopen the conversation named in the URL (after a reload or a shared link).
  useEffect(() => {
    if (engagementId && threadParam && threadParam !== threadId) {
      loadThread(threadParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engagementId, threadParam]);

  // Keep the URL on the open conversation, and refresh the list after an answer.
  useEffect(() => {
    if (!engagementId || !threadId || threadId === threadParam) return;
    router.replace(chatUrl(engagementId, threadId));
    refreshThreads();
  }, [engagementId, threadId, threadParam, router, refreshThreads]);

  const handleSendMessage = (
    message: string,
    options?: {
      mode?: "audit" | "legal" | "compliance";
      forceDeepAnalysis?: boolean;
      knowledgeSourceIds?: string[];
      jurisdictions?: string[];
      includeGlobal?: boolean;
    },
  ) => {
    if (!engagementId) return;
    setIsDeepAnalysis(options?.forceDeepAnalysis || false);
    sendMessage(message, {
      ...options,
      mode: options?.mode ?? engagement?.mode,
    });
  };

  const startNewConversation = () => {
    clearMessages();
    setIsDeepAnalysis(false);
    if (engagementId) router.replace(chatUrl(engagementId));
  };

  const openConversation = (id: string) => {
    if (!engagementId || id === threadId) return;
    router.replace(chatUrl(engagementId, id));
  };

  useEffect(() => {
    if (!loading) {
      setIsDeepAnalysis(false);
    }
  }, [loading]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  if (!engagementId) {
    return (
      <div className="flex h-full flex-col bg-background">
        <div className="flex-1 overflow-y-auto">
          <EngagementPicker onPick={(id) => router.push(chatUrl(id))} />
        </div>
        <div className="px-8 pb-6 pt-2">
          <div className="mx-auto max-w-3xl">
            <ChatInput
              onSend={handleSendMessage}
              disabled
              placeholder="Choose an engagement above to start asking"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-8 py-2">
        <button
          onClick={() => router.push("/chat")}
          className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-foreground hover:underline"
          title="Switch engagement"
        >
          <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{engagement?.name ?? "Engagement"}</span>
        </button>

        <div className="ml-auto flex items-center gap-2">
          {messages.length > 0 && (
            <div className="flex items-center gap-0.5 rounded-md border border-border p-0.5">
              <button
                onClick={() => setDetailLevel("user")}
                className={cn(
                  "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                  detailLevel === "user"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Eye className="h-3 w-3" />
                User
              </button>
              <button
                onClick={() => setDetailLevel("audit")}
                className={cn(
                  "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                  detailLevel === "audit"
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ShieldCheck className="h-3 w-3" />
                Audit
              </button>
            </div>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground">
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                History ({threads.length})
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel>Your conversations here</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {threads.length === 0 ? (
                <p className="px-2 py-1.5 text-xs text-muted-foreground">No earlier conversations.</p>
              ) : (
                threads.map((t) => (
                  <DropdownMenuItem
                    key={t.threadId}
                    onSelect={() => openConversation(t.threadId)}
                    className={cn("flex flex-col items-start gap-0.5", t.threadId === threadId && "bg-muted")}
                  >
                    <span className="w-full truncate text-sm">{t.title}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {formatWhen(t.lastAt)} · {t.questions} question{t.questions === 1 ? "" : "s"}
                    </span>
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            onClick={startNewConversation}
            disabled={messages.length === 0 && !threadId}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New conversation
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
        {messages.length === 0 && !loading ? (
          <EmptyChat onSuggestionClick={(msg) => handleSendMessage(msg)} />
        ) : (
          <div className="mx-auto max-w-3xl space-y-8 px-8 py-8">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} detailLevel={detailLevel} />
            ))}
            {loading && isDeepAnalysis && (
              <DeepAnalysisProgress isActive={true} />
            )}
            {loading && !isDeepAnalysis && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Working…</p>
                <div className="flex gap-1 pl-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-pulse" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-pulse [animation-delay:0.15s]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-pulse [animation-delay:0.3s]" />
                </div>
              </div>
            )}
          </div>
        )}
        {error && !loading && (
          <div className="mx-auto max-w-3xl px-8 pb-6">
            <p
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          </div>
        )}
      </div>

      {/* Harvey-style floating input */}
      <div className="px-8 pb-6 pt-2">
        <div className="mx-auto max-w-3xl">
          <ChatInput
            onSend={handleSendMessage}
            loading={loading}
            appMode={engagement?.mode}
            defaultJurisdiction={engagement?.jurisdiction}
            onAttachFiles={attach}
            attachments={attachments}
            onDismissAttachment={dismiss}
          />
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full flex-col bg-background">
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            Loading…
          </div>
        </div>
      }
    >
      <ChatPageContent />
    </Suspense>
  );
}
