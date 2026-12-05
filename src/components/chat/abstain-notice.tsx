"use client";

import Link from "next/link";
import { FileSearch, ShieldAlert, CloudOff, Upload, Library } from "lucide-react";
import type { AbstainReason } from "@/types/chat";

interface AbstainNoticeProps {
  reason?: AbstainReason;
  engagementId?: string;
  includeGlobal?: boolean;
}

/** Plain-language explanation for each reason the API can report. */
export const ABSTAIN_COPY: Record<AbstainReason, string> = {
  no_chunks: "Nothing in this engagement's documents matched the question.",
  llm_refused: "The passages that matched don't answer this question.",
  no_citations_low_confidence:
    "The answer couldn't be tied to a specific passage, so it was withheld.",
  low_confidence: "The documents support this only weakly, so the answer was withheld.",
  guardrail_blocked: "The answer was blocked by a safety check before it reached you.",
  circuit_open: "The AI service is temporarily unavailable. Try again in a minute.",
  query_rejected: "The question was rejected by the input safety check.",
  service_unavailable: "The AI service is temporarily unavailable. Try again in a minute.",
};

const CORPUS_REASONS: AbstainReason[] = [
  "no_chunks",
  "llm_refused",
  "no_citations_low_confidence",
  "low_confidence",
];

/**
 * Shown under an assistant message when the system withheld an answer.
 * Corpus gaps get next steps (upload, widen sources); operational blocks don't.
 */
export function AbstainNotice({ reason, engagementId, includeGlobal = true }: AbstainNoticeProps) {
  const isCorpusGap = !reason || CORPUS_REASONS.includes(reason);
  const serviceDown = reason === "circuit_open" || reason === "service_unavailable";
  const Icon = serviceDown ? CloudOff : isCorpusGap ? FileSearch : ShieldAlert;
  const title =
    serviceDown
      ? "Service unavailable"
      : isCorpusGap
        ? "Not found in your documents"
        : "Answer withheld";

  return (
    <div
      role="status"
      className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm dark:border-amber-900/60 dark:bg-amber-950/30"
    >
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
        <div className="space-y-2 min-w-0">
          <p className="font-medium text-amber-900 dark:text-amber-200">{title}</p>
          <p className="text-amber-900/80 dark:text-amber-200/80">
            {reason ? ABSTAIN_COPY[reason] : ABSTAIN_COPY.no_chunks}
          </p>
          {isCorpusGap && (
            <ul className="space-y-1.5 text-amber-900/80 dark:text-amber-200/80">
              {engagementId && (
                <li className="flex items-center gap-1.5">
                  <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <Link
                    href={`/engagements/${engagementId}/documents`}
                    className="underline underline-offset-2 hover:text-amber-950 dark:hover:text-amber-100"
                  >
                    Upload the document that covers this
                  </Link>
                </li>
              )}
              {!includeGlobal && (
                <li className="flex items-center gap-1.5">
                  <Library className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    The shared library was off for this question. Turn it on in Sources to also search
                    frameworks and regulations.
                  </span>
                </li>
              )}
              <li className="text-xs">Rephrasing with the terms your documents use can also help.</li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
