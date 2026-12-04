import { describe, it, expect, vi } from "vitest";
import type { ReactNode } from "react";
import { renderHook, act } from "@testing-library/react";
import { MutationCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useDeleteSupplierContact } from "./useSupplierContacts";
import { NO_EDIT_FAILURE_EMAIL } from "@/api/editFailureReport";

// =============================================================================
// A refused contact delete (Teresa Yurcich-Shannon, 2026-11-30). She could
// edit the contact — she set it Not Active a minute before — but SharePoint
// refused the DELETE, which needs more permission than an edit. The toast
// showed the raw Graph error, and ARC's "Save failed" email ran as well and
// failed on its own (no Send-As), so that second error was all she could
// report. Now: a sentence with the edit that does the same job, and no email.
// =============================================================================

const pushToast = vi.hoisted(() => vi.fn());

vi.mock("@/components/Toast", () => ({ pushToast }));
vi.mock("@/api/email", () => ({ notifyMentions: vi.fn() }));
vi.mock("./useCurrentUser", () => ({
  useCurrentUser: () => ({ displayName: "Ray White", email: "ray.white@altronic-llc.com", lookupId: 22 }),
}));
vi.mock("@/api/supplierContacts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/supplierContacts")>()),
  deleteSupplierContact: vi.fn(async () => {
    throw Object.assign(new Error("Graph 403 Forbidden: accessDenied"), { status: 403 });
  }),
}));

function setup() {
  const failedMeta: unknown[] = [];
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    // Stands in for main.tsx's MutationCache, which reads meta to decide
    // whether to send the "Save failed" email.
    mutationCache: new MutationCache({ onError: (_e, _v, _c, m) => failedMeta.push(m.meta) }),
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { wrapper, failedMeta };
}

describe("useDeleteSupplierContact — refused by SharePoint", () => {
  it("says so in words and offers Not Active, not the raw Graph error", async () => {
    const { wrapper } = setup();
    const { result } = renderHook(() => useDeleteSupplierContact(), { wrapper });
    await act(() => expect(result.current.mutateAsync(152)).rejects.toThrow());

    const message = pushToast.mock.calls.at(-1)?.[0].message as string;
    expect(message).toMatch(/SharePoint wouldn't let you remove this contact/);
    expect(message).toMatch(/set its Status to Not Active instead/);
    expect(message).not.toMatch(/Graph 403/);
  });

  it("opts out of the Save failed email — nothing typed was lost", async () => {
    const { wrapper, failedMeta } = setup();
    const { result } = renderHook(() => useDeleteSupplierContact(), { wrapper });
    await act(() => expect(result.current.mutateAsync(152)).rejects.toThrow());
    expect(failedMeta).toEqual([NO_EDIT_FAILURE_EMAIL]);
  });
});
