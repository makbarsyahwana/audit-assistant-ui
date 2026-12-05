"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertCircle, ExternalLink, FileText, List, Loader2, Search } from "lucide-react";
import { isSafeSourceUrl } from "@/components/chat/citation-card";
import { GLOBAL_ENGAGEMENT_ID } from "@/lib/constants";
import { truncate } from "@/lib/utils";
import type { AgentSource, AgentStep, AgentTurn } from "@/types/agent";

/** Turn "[S3]" into a link to that source's card in this turn. */
export function linkSourceRefs(text: string, turnId: string): string {
  return text.replace(/\[(S\d+)\]/g, (_m, ref) => `[${ref}](#src-${turnId}-${ref})`);
}

function stepLabel(step: AgentStep): { icon: React.ElementType; text: string } {
  if (step.tool === "search_documents") {
    const mode = step.input.mode && step.input.mode !== "auto" ? ` · ${step.input.mode}` : "";
    return { icon: Search, text: `Searched “${String(step.input.query ?? "")}”${mode}` };
  }
  if (step.tool === "read_source") {
    return { icon: FileText, text: `Read the text around ${String(step.input.ref ?? "")}` };
  }
  if (step.tool === "list_documents") return { icon: List, text: "Listed the engagement's documents" };
  return { icon: Search, text: step.tool };
}

function Steps({ steps, running }: { steps: AgentStep[]; running: boolean }) {
  if (steps.length === 0) return null;
  return (
    <ol className="space-y-1.5 border-l border-border pl-3" aria-label="Agent steps">
      {steps.map((step) => {
        const { icon: Icon, text } = stepLabel(step);
        const pending = running && step.summary === undefined;
        return (
          <li key={step.id} className="text-xs">
            <div className="flex items-center gap-1.5 text-foreground">
              {pending ? (
                <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" aria-hidden="true" />
              ) : (
                <Icon className="h-3 w-3 text-muted-foreground" aria-hidden="true" />
              )}
              <span>{text}</span>
            </div>
            {step.summary && (
              <p className={step.isError ? "pl-[18px] text-destructive" : "pl-[18px] text-muted-foreground"}>
                {truncate(step.summary, 140)}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function SourceCard({ source, turnId }: { source: AgentSource; turnId: string }) {
  const shared = source.engagementId === GLOBAL_ENGAGEMENT_ID;
  return (
    <div
      id={`src-${turnId}-${source.ref}`}
      className="scroll-mt-24 rounded-md border border-border p-3 space-y-1.5 target:border-foreground/60"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">
            {source.ref}
          </span>
          <p className="truncate text-sm font-medium">{source.documentTitle}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-[10px] text-muted-foreground">
          {shared && (
            <span className="rounded-full bg-muted px-1.5 py-0.5 font-medium uppercase tracking-wide">
              Shared
            </span>
          )}
          {source.pageNumber ? <span>p.{source.pageNumber}</span> : null}
        </div>
      </div>
      {source.sectionPath && (
        <p className="truncate text-[11px] text-muted-foreground">{source.sectionPath}</p>
      )}
      <blockquote className="border-l-2 border-border pl-3 font-serif text-xs italic leading-relaxed text-muted-foreground">
        {truncate(source.snippet, 220)}
      </blockquote>
      {isSafeSourceUrl(source.sourceUrl ?? undefined) && (
        <a
          href={source.sourceUrl ?? undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          View source
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

function Answer({ text, turnId }: { text: string; turnId: string }) {
  return (
    <div className="prose-harvey text-sm leading-[1.8]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url) => (url.startsWith("#src-") ? url : "#")}
        components={{
          p: ({ children }) => <p className="mb-3 last:mb-0 font-serif leading-[1.8]">{children}</p>,
          ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5">{children}</ol>,
          li: ({ children }) => <li className="text-sm">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          h2: ({ children }) => <h2 className="mb-2 mt-4 font-serif text-lg font-normal">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-1 mt-3 font-serif text-base font-normal">{children}</h3>,
          code: ({ children }) => (
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{children}</code>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              className="mx-0.5 rounded bg-muted px-1 py-px align-baseline font-sans text-[10px] font-semibold text-foreground no-underline hover:bg-foreground hover:text-background"
            >
              {children}
            </a>
          ),
        }}
      >
        {linkSourceRefs(text, turnId)}
      </ReactMarkdown>
    </div>
  );
}

export function AgentTurnView({ turn }: { turn: AgentTurn }) {
  const running = turn.status === "running";
  const text = turn.answer ?? turn.draft;
  return (
    <article className="space-y-4" aria-busy={running}>
      <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-muted px-4 py-2.5 text-sm">{turn.question}</p>

      <Steps steps={turn.steps} running={running} />

      {text ? (
        <Answer text={text} turnId={turn.id} />
      ) : running ? (
        <p className="text-xs text-muted-foreground">Working…</p>
      ) : null}

      {turn.status === "error" && (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {turn.error}
        </p>
      )}
      {turn.status === "stopped" && <p className="text-xs text-muted-foreground">Stopped.</p>}

      {turn.citations.length > 0 && (
        <section aria-label="Sources" className="space-y-2">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Sources
          </h3>
          <div className="grid gap-2 sm:grid-cols-2">
            {turn.citations.map((s) => (
              <SourceCard key={s.ref} source={s} turnId={turn.id} />
            ))}
          </div>
        </section>
      )}

      {turn.status === "done" && (
        <p className="text-[11px] text-muted-foreground">
          {turn.turns} steps · {((turn.durationMs ?? 0) / 1000).toFixed(1)} s
          {typeof turn.costUsd === "number" && ` · about $${turn.costUsd.toFixed(2)} at API prices`}
          {turn.citations.length === 0 && " · no sources cited"}
        </p>
      )}
    </article>
  );
}
