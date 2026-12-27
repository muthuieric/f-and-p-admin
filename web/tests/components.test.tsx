import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Package } from "lucide-react";
import { SWRConfig } from "swr";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataTable } from "@/components/common/DataTable";
import { MapProvider, MapView } from "@/components/map/MapProvider";
import { useList } from "@/hooks/use-list";

const nav = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useRouter: () => nav,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
const getToken = vi.hoisted(() => async () => "token");
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ getToken, isLoaded: true, userId: "u1" }) }));

afterEach(cleanup);

it("draws the map with whichever adapter is provided", () => {
  render(
    <MapProvider adapter={({ markers = [] }) => <p>{markers.length} markers</p>}>
      <MapView label="Fleet" markers={[{ id: "1", kind: "rider", position: { lat: 0, lng: 0 }, label: "Asha" }]} />
    </MapProvider>,
  );
  expect(screen.getByRole("region", { name: "Fleet" }).textContent).toBe("1 markers");
});

describe("paginated table", () => {
  function List() {
    const list = useList<{ id: string }>("/things", ["status"]);
    return <DataTable list={list} caption="Things" columns={[{ header: "Id", cell: (r) => r.id }]} card={(r) => r.id} empty={{ icon: Package, title: "Nothing here", hint: "Add one." }} />;
  }
  const Wrapper = ({ children }: { children: ReactNode }) => <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>;
  const respond = (status: number, body: unknown) => {
    const mock = vi.fn<(url: string) => Promise<Response>>(async () => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal("fetch", mock);
    return mock;
  };

  beforeEach(() => {
    nav.replace.mockReset();
    window.history.replaceState(null, "", "/things?status=Active");
  });

  it("reads filters from the URL and puts the next cursor there", async () => {
    const fetch = respond(200, { data: [{ id: "row-1" }], pageInfo: { total: 60, limit: 25, hasMore: true, nextCursor: "abc", prevCursor: null } });
    render(<List />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getAllByText("row-1").length).toBeGreaterThan(0));
    expect(fetch.mock.calls[0][0]).toContain("/things?status=Active&limit=25");
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(nav.replace).toHaveBeenCalledWith("/things?status=Active&cursor=abc", { scroll: false });
  });

  it("shows a safe message and a retry button when loading fails", async () => {
    respond(500, { detail: "Something went wrong on our side.", correlationId: "ref-123" });
    render(<List />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText(/went wrong on our side/)).toBeTruthy());
    expect(screen.getByRole("button", { name: /try again/i })).toBeTruthy();
  });
});
