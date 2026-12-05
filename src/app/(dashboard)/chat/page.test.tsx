import { render, screen } from "@testing-library/react";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ChatPage from "./page";

const mockUseChat = vi.fn();
const mockLoadThread = vi.fn();
const params = new Map<string, string>();

vi.mock("next/navigation", () => ({
  useSearchParams: () => ({ get: (key: string) => params.get(key) ?? null }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/hooks/useChat", () => ({
  useChat: (...args: unknown[]) => mockUseChat(...args),
}));

vi.mock("@/hooks/useChatThreads", () => ({
  useChatThreads: () => ({
    threads: [
      { threadId: "t1", title: "What does CHG-01 require?", questions: 2, startedAt: "2026-12-05T10:00:00Z", lastAt: "2026-12-05T10:05:00Z" },
    ],
    loading: false,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/hooks/useEngagements", () => ({
  useEngagement: () => ({ engagement: params.get("engagement") ? { id: "eng_123", name: "ITGC Audit FY2025", mode: "audit" } : null }),
  useEngagements: () => ({
    engagements: [
      { id: "__global__", name: "Global Knowledge Base", mode: "AUDIT" },
      { id: "eng_123", name: "ITGC Audit FY2025", mode: "AUDIT" },
      { id: "eng_456", name: "Acme Corp MSA Review", mode: "LEGAL" },
    ],
    loading: false,
  }),
}));

vi.mock("@/contexts/ModeContext", () => ({
  useModeContext: () => ({
    mode: "audit",
    config: { suggestions: [], terminology: { counselGreeting: "How can I help?" } },
  }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null }),
}));

function chatState(overrides = {}) {
  return {
    messages: [],
    loading: false,
    error: null,
    threadId: null,
    sendMessage: vi.fn(),
    clearMessages: vi.fn(),
    loadThread: mockLoadThread,
    ...overrides,
  };
}

describe("ChatPage", () => {
  beforeEach(() => {
    params.clear();
    mockUseChat.mockReset();
    mockLoadThread.mockReset();
  });

  it("passes the engagement query param into useChat", () => {
    params.set("engagement", "eng_123");
    mockUseChat.mockReturnValue(chatState());
    render(createElement(ChatPage));
    expect(mockUseChat).toHaveBeenCalledWith("eng_123");
    expect(screen.getByText("ITGC Audit FY2025")).toBeTruthy();
    expect(screen.getByText("History (1)")).toBeTruthy();
  });

  it("asks for an engagement instead of sending a question without one", () => {
    mockUseChat.mockReturnValue(chatState());
    render(createElement(ChatPage));
    expect(screen.getByText("Choose an engagement")).toBeTruthy();
    expect(screen.getByText("Acme Corp MSA Review")).toBeTruthy();
    expect(screen.queryByText("Global Knowledge Base")).toBeNull();
    const input = screen.getByPlaceholderText("Choose an engagement above to start asking");
    expect((input as HTMLTextAreaElement).disabled).toBe(true);
  });

  it("reopens the conversation named in the URL", () => {
    params.set("engagement", "eng_123");
    params.set("thread", "t1");
    mockUseChat.mockReturnValue(chatState());
    render(createElement(ChatPage));
    expect(mockLoadThread).toHaveBeenCalledWith("t1");
  });

  it("shows a failed request instead of looking stuck", () => {
    params.set("engagement", "eng_123");
    mockUseChat.mockReturnValue(
      chatState({
        messages: [{ id: "m1", role: "user", content: "Q", timestamp: "2026-12-05T10:00:00Z" }],
        error: "The AI service could not answer right now.",
      })
    );
    render(createElement(ChatPage));
    expect(screen.getByRole("alert").textContent).toContain("could not answer");
  });
});
