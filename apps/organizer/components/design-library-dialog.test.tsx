import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DesignListItem } from "@/lib/design-schemas";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const { DesignLibraryDialog } = await import("./design-library-dialog");

const fetchMock = vi.fn<typeof fetch>();

function design(id: string, name: string): DesignListItem {
  return {
    id,
    name,
    competitionId: "Comp2026",
    userId: "u1",
    module: "certificate_podium",
    schemaVersion: 1,
    isPublic: false,
    ownerScope: "user",
    updatedAt: "2026-01-02T03:04:05.000Z",
    createdAt: "2026-01-02T03:04:05.000Z",
  };
}

type Props = React.ComponentProps<typeof DesignLibraryDialog>;

function renderDialog(props: Partial<Props> = {}) {
  const handlers = {
    onOpenChange: vi.fn(),
    onApply: vi.fn(),
  };
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <DesignLibraryDialog
        open
        competitionId="Comp2026"
        module="certificate_podium"
        {...handlers}
        {...props}
      />
    </SWRConfig>,
  );
  return handlers;
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
  vi.unstubAllGlobals();
});

describe("DesignLibraryDialog", () => {
  it("shows the API error when the list fails", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: "No autorizado" }, { status: 403 }),
    );
    renderDialog();

    expect(await screen.findByText("No autorizado")).toBeInTheDocument();
  });

  it("clones a template into the competition", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).startsWith("/api/designs/templates")
        ? Response.json({ designs: [design("t1", "Clásico")] })
        : Response.json({
            design: { ...design("d9", "Clásico"), json: { cloned: true } },
          }),
    );
    const { onApply } = renderDialog();

    await screen.findByText("Clásico");
    await userEvent.click(screen.getByRole("button", { name: "Usar" }));

    await waitFor(() =>
      expect(onApply).toHaveBeenCalledWith(
        { cloned: true },
        { id: "d9", name: "Clásico" },
      ),
    );
    const [url, init] = fetchMock.mock.calls[1]!;
    expect(url).toBe("/api/designs/t1/clone");
    expect(JSON.parse(String(init?.body))).toEqual({
      competitionId: "Comp2026",
      name: "Clásico",
    });
  });
});
