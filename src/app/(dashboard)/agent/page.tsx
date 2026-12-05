"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, RotateCcw, Send, Square } from "lucide-react";
import { AgentTurnView } from "@/components/agent/agent-turn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useModeContext } from "@/contexts/ModeContext";
import { useEngagements } from "@/hooks/useEngagements";
import { useResearchAgent } from "@/hooks/useResearchAgent";
import { GLOBAL_ENGAGEMENT_ID } from "@/lib/constants";

const SUGGESTIONS = [
  "Which open ITGC findings relate to change approval, and which controls do they affect?",
  "What is the indemnity cap in the MSA, and are any claims excluded from it?",
  "What does Indonesian law require when personal data is breached?",
];

function AgentPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { mode } = useModeContext();
  // All engagements, not just the current mode's: a link to /agent?engagement=
  // for a Legal engagement used to show the first Audit engagement in the
  // picker while the agent searched the Legal one.
  const { engagements: all } = useEngagements(null);
  const engagements = useMemo(() => {
    const inMode = (e: { mode?: string }) => Number(e.mode?.toLowerCase() === mode);
    return all
      .filter((e) => e.id !== GLOBAL_ENGAGEMENT_ID)
      .sort((a, b) => inMode(b) - inMode(a) || a.name.localeCompare(b.name));
  }, [all, mode]);
  const [engagementId, setEngagementId] = useState<string | undefined>(
    searchParams.get("engagement") ?? undefined
  );
  const [includeGlobal, setIncludeGlobal] = useState(true);
  const [question, setQuestion] = useState("");
  const { status, turns, running, ask, stop, reset } = useResearchAgent(engagementId);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Default to the first engagement of the current mode.
  useEffect(() => {
    if (!engagementId && engagements.length > 0) setEngagementId(engagements[0].id);
  }, [engagementId, engagements]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  const selectEngagement = (id: string) => {
    setEngagementId(id);
    router.replace(`/agent?engagement=${encodeURIComponent(id)}`);
  };

  const submit = (text = question) => {
    if (!text.trim() || running) return;
    ask(text.trim(), { includeGlobal });
    setQuestion("");
  };

  const unavailable = status && !status.enabled;

  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border px-8 py-3">
        <div className="mr-auto">
          <h1 className="text-base font-semibold">Research Agent</h1>
          <p className="text-xs text-muted-foreground">
            Powered by Claude · searches this engagement&apos;s documents and cites every claim
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Engagement
          <select
            className="h-8 max-w-[240px] rounded-md border border-input bg-background px-2 text-xs text-foreground"
            value={engagementId ?? ""}
            onChange={(e) => selectEngagement(e.target.value)}
            disabled={running}
          >
            {!engagementId && <option value="">Choose…</option>}
            {engagements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
                {e.mode ? ` (${e.mode.toLowerCase()})` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={includeGlobal}
            onChange={(e) => setIncludeGlobal(e.target.checked)}
            disabled={running}
          />
          Shared library
        </label>
        <Button variant="ghost" size="sm" onClick={reset} disabled={turns.length === 0}>
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          New conversation
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="mx-auto max-w-3xl space-y-10 px-8 py-8">
          {unavailable && (
            <div role="status" className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-4 text-sm">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div>
                <p className="font-medium">The research agent is not available</p>
                <p className="text-muted-foreground">{status?.reason}</p>
              </div>
            </div>
          )}

          {!unavailable && turns.length === 0 && (
            <div className="space-y-3 pt-8">
              <p className="text-sm text-muted-foreground">
                Ask a question that needs several searches. The agent picks its own queries, reads
                around promising passages and cites each statement.
              </p>
              <div className="flex flex-col gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => submit(s)}
                    disabled={!engagementId}
                    className="rounded-md border border-border px-3 py-2 text-left text-sm hover:border-foreground/30 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {turns.map((turn) => (
            <AgentTurnView key={turn.id} turn={turn} />
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="px-8 pb-6 pt-2">
        <form
          className="mx-auto flex max-w-3xl items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Textarea
            aria-label="Question for the research agent"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={
              turns.length > 0 ? "Ask a follow-up…" : "Ask about this engagement's documents…"
            }
            className="min-h-[52px] resize-none"
            disabled={Boolean(unavailable) || !engagementId}
          />
          {running ? (
            <Button type="button" variant="outline" onClick={stop} aria-label="Stop">
              <Square className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="submit"
              aria-label="Send"
              disabled={!question.trim() || Boolean(unavailable) || !engagementId}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}

export default function AgentPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading…</div>}>
      <AgentPageContent />
    </Suspense>
  );
}
