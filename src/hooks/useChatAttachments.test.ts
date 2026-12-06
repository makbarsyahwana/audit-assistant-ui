import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useChatAttachments } from "./useChatAttachments";

const mockUpload = vi.fn();
const mockPost = vi.fn();

vi.mock("@/lib/api", () => ({
  apiClient: {
    upload: (...args: unknown[]) => mockUpload(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

describe("useChatAttachments", () => {
  beforeEach(() => {
    mockUpload.mockReset();
    mockPost.mockReset();
  });

  it("uploads to the open engagement and tracks indexing until ready", async () => {
    mockUpload.mockResolvedValue({ id: "doc_1", ingestionStatus: "processing" });
    mockPost.mockResolvedValue([{ id: "doc_1", ingestionStatus: "completed" }]);
    const { result } = renderHook(() => useChatAttachments("eng_123"));

    await act(() => result.current.attach([new File(["x"], "policy.txt", { type: "text/plain" })]));

    const [endpoint, form] = mockUpload.mock.calls[0] as [string, FormData];
    expect(endpoint).toBe("/documents/upload");
    expect(form.get("engagementId")).toBe("eng_123");
    expect(form.get("docType")).toBe("evidence");
    expect(result.current.attachments[0]).toMatchObject({ name: "policy.txt", status: "indexing", documentId: "doc_1" });

    await waitFor(() => expect(result.current.attachments[0].status).toBe("ready"), { timeout: 6000 });
    expect(mockPost).toHaveBeenCalledWith("/documents/refresh-status", { ids: ["doc_1"] });
  });

  it("rejects an unsupported file without uploading it", async () => {
    const { result } = renderHook(() => useChatAttachments("eng_123"));
    await act(() => result.current.attach([new File(["x"], "tool.exe")]));
    expect(mockUpload).not.toHaveBeenCalled();
    expect(result.current.attachments[0].status).toBe("failed");
    expect(result.current.attachments[0].error).toMatch(/isn't supported/);
  });

  it("shows the server's reason when an upload fails", async () => {
    mockUpload.mockRejectedValue(new Error("File too large"));
    const { result } = renderHook(() => useChatAttachments("eng_123"));
    await act(() => result.current.attach([new File(["x"], "a.pdf", { type: "application/pdf" })]));
    expect(result.current.attachments[0]).toMatchObject({ status: "failed", error: "File too large" });
  });
});
