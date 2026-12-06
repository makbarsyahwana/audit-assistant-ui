import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { ChatInput } from "./chat-input";

vi.mock("@/hooks/useGlobalDocuments", () => ({
  useGlobalDocuments: () => ({ documents: [] }),
}));

describe("ChatInput files", () => {
  it("hides the Files button when there is nowhere to upload to", () => {
    render(createElement(ChatInput, { onSend: vi.fn() }));
    expect(screen.queryByText("Files")).toBeNull();
  });

  it("passes chosen files to the attach handler", () => {
    const onAttachFiles = vi.fn();
    render(createElement(ChatInput, { onSend: vi.fn(), onAttachFiles }));
    const file = new File(["hello"], "policy.txt", { type: "text/plain" });
    fireEvent.change(screen.getByTestId("chat-file-input"), { target: { files: [file] } });
    expect(onAttachFiles).toHaveBeenCalledWith([file]);
  });

  it("shows each attachment's indexing state", () => {
    render(
      createElement(ChatInput, {
        onSend: vi.fn(),
        onAttachFiles: vi.fn(),
        attachments: [
          { key: "a", name: "policy.txt", status: "indexing" },
          { key: "b", name: "ledger.xlsx", status: "ready" },
          { key: "c", name: "virus.exe", status: "failed", error: "This file type isn't supported." },
        ],
      })
    );
    expect(screen.getByText("policy.txt")).toBeTruthy();
    expect(screen.getByText(/Indexing…/)).toBeTruthy();
    expect(screen.getByText(/Ready to ask about/)).toBeTruthy();
    expect(screen.getByText(/Failed: This file type isn't supported/)).toBeTruthy();
  });
});
