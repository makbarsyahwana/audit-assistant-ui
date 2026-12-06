import { act, renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useChatAttachments } from "./useChatAttachments";
import { UploadsProvider } from "@/contexts/UploadsContext";

const mockUpload = vi.fn();
const mockGet = vi.fn();

vi.mock("@/lib/api", () => ({
  apiClient: {
    upload: (...args: unknown[]) => mockUpload(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => createElement(UploadsProvider, null, children);

const doc = (status: string, extra = {}) => ({
  id: "doc_1",
  title: "policy.txt",
  engagementId: "eng_123",
  ingestionStatus: status,
  engagement: { id: "eng_123", name: "ITGC Audit FY2025" },
  ...extra,
});

describe("useChatAttachments", () => {
  beforeEach(() => {
    mockUpload.mockReset();
    mockGet.mockReset();
    mockGet.mockResolvedValue([]);
    window.localStorage.clear();
  });

  it("uploads to the open engagement and tracks indexing until ready", async () => {
    mockUpload.mockResolvedValue(doc("processing"));
    const { result } = renderHook(() => useChatAttachments("eng_123"), { wrapper });
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith("/documents/my-uploads"));

    mockGet.mockResolvedValue([doc("completed")]);
    await act(() => result.current.attach([new File(["x"], "policy.txt", { type: "text/plain" })]));

    const [endpoint, form] = mockUpload.mock.calls[0] as [string, FormData];
    expect(endpoint).toBe("/documents/upload");
    expect(form.get("engagementId")).toBe("eng_123");
    expect(form.get("docType")).toBe("evidence");
    expect(result.current.attachments[0]).toMatchObject({ name: "policy.txt", status: "indexing" });

    await waitFor(() => expect(result.current.attachments[0].status).toBe("ready"), { timeout: 6000 });
  });

  it("shows uploads that are still indexing after coming back to the page", async () => {
    mockGet.mockResolvedValue([doc("processing"), doc("processing", { id: "doc_2", engagementId: "eng_999" })]);
    const { result } = renderHook(() => useChatAttachments("eng_123"), { wrapper });
    await waitFor(() => expect(result.current.attachments).toHaveLength(1));
    expect(result.current.attachments[0]).toMatchObject({ key: "doc_1", status: "indexing" });
  });

  it("rejects an unsupported file without uploading it", async () => {
    const { result } = renderHook(() => useChatAttachments("eng_123"), { wrapper });
    await act(() => result.current.attach([new File(["x"], "tool.exe")]));
    expect(mockUpload).not.toHaveBeenCalled();
    expect(result.current.attachments[0].status).toBe("failed");
    expect(result.current.attachments[0].error).toMatch(/isn't supported/);
  });

  it("shows the server's reason when an upload fails", async () => {
    mockUpload.mockRejectedValue(new Error("File too large"));
    const { result } = renderHook(() => useChatAttachments("eng_123"), { wrapper });
    await act(() => result.current.attach([new File(["x"], "a.pdf", { type: "application/pdf" })]));
    expect(result.current.attachments[0]).toMatchObject({ status: "failed", error: "File too large" });
  });

  it("remembers a dismissed upload", async () => {
    mockGet.mockResolvedValue([doc("completed")]);
    const { result, unmount } = renderHook(() => useChatAttachments("eng_123"), { wrapper });
    await waitFor(() => expect(result.current.attachments).toHaveLength(1));
    act(() => result.current.dismiss("doc_1"));
    expect(result.current.attachments).toHaveLength(0);
    unmount();

    const again = renderHook(() => useChatAttachments("eng_123"), { wrapper });
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
    expect(again.result.current.attachments).toHaveLength(0);
  });
});
