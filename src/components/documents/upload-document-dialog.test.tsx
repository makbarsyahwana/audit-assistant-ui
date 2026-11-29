import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { UploadDocumentDialog, validateUploadFile } from "./upload-document-dialog";
import { buildUploadForm } from "@/hooks/useDocuments";

function pdf(name = "Access Control Policy.pdf", size = 1024) {
  return new File([new Uint8Array(size)], name, { type: "application/pdf" });
}

describe("validateUploadFile", () => {
  it("accepts the formats the engine indexes", () => {
    expect(validateUploadFile(pdf())).toBeNull();
    expect(validateUploadFile(pdf("matrix.xlsx"))).toBeNull();
  });

  it("explains unsupported, empty and oversized files", () => {
    expect(validateUploadFile(pdf("page.html"))).toMatch(/isn't supported/);
    expect(validateUploadFile(pdf("empty.pdf", 0))).toMatch(/empty/);
    expect(validateUploadFile(pdf("big.pdf", 51 * 1024 * 1024))).toMatch(/larger than 50 MB/);
  });
});

describe("UploadDocumentDialog", () => {
  it("uploads the chosen file with its title and closes", async () => {
    const onUpload = vi.fn().mockResolvedValue({});
    render(createElement(UploadDocumentDialog, { onUpload }));

    fireEvent.click(screen.getByRole("button", { name: /upload document/i }));
    fireEvent.change(screen.getByLabelText("File"), { target: { files: [pdf()] } });
    expect(screen.getByLabelText("Title")).toHaveValue("Access Control Policy");

    fireEvent.click(screen.getByRole("button", { name: /upload & index/i }));
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(1));
    const [file, input] = onUpload.mock.calls[0];
    expect(file.name).toBe("Access Control Policy.pdf");
    expect(input).toMatchObject({
      title: "Access Control Policy",
      docType: "evidence",
      confidentiality: "internal",
    });
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /upload & index/i })).not.toBeInTheDocument(),
    );
  });

  it("keeps the dialog open and shows the server's reason on failure", async () => {
    const onUpload = vi.fn().mockRejectedValue(new Error("You do not have access to this engagement"));
    render(createElement(UploadDocumentDialog, { onUpload }));

    fireEvent.click(screen.getByRole("button", { name: /upload document/i }));
    fireEvent.change(screen.getByLabelText("File"), { target: { files: [pdf()] } });
    fireEvent.click(screen.getByRole("button", { name: /upload & index/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You do not have access to this engagement",
    );
    expect(screen.getByRole("button", { name: /upload & index/i })).toBeInTheDocument();
  });

  it("rejects an unsupported file before uploading", () => {
    const onUpload = vi.fn();
    render(createElement(UploadDocumentDialog, { onUpload }));
    fireEvent.click(screen.getByRole("button", { name: /upload document/i }));
    fireEvent.change(screen.getByLabelText("File"), { target: { files: [pdf("slides.key")] } });
    expect(screen.getByRole("alert")).toHaveTextContent(/isn't supported/);
    expect(screen.getByRole("button", { name: /upload & index/i })).toBeDisabled();
  });
});

describe("buildUploadForm", () => {
  it("includes the file and only the fields that are set", () => {
    const form = buildUploadForm(pdf(), {
      engagementId: "eng-1",
      title: "Policy",
      controlId: "  ",
      periodStart: undefined,
    });
    expect((form.get("file") as File).name).toBe("Access Control Policy.pdf");
    expect(form.get("engagementId")).toBe("eng-1");
    expect(form.get("title")).toBe("Policy");
    expect(form.has("controlId")).toBe(false);
    expect(form.has("periodStart")).toBe(false);
  });
});
