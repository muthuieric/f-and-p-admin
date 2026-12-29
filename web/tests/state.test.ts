import { describe, expect, it } from "vitest";
import { axisTop } from "@/components/dashboard/DailyChart";
import { clusterMarkers } from "@/components/map/cluster";
import { applyLocation, isStale } from "@/components/map/fleet";
import type { MapMarker } from "@/components/map/types";
import { buildListPath } from "@/hooks/use-list";
import { patchRow, removeRow } from "@/lib/optimistic";
import type { FleetRider, Page } from "@/types";

const stop = (id: string, lat: number, lng: number, extra: Partial<MapMarker> = {}): MapMarker => ({ id, kind: "stop", position: { lat, lng }, label: id, ...extra });

describe("clusterMarkers", () => {
  const near = [stop("a", -1.28640, 36.81720), stop("b", -1.28641, 36.81721)];

  it("groups nearby stops and splits them when zoomed in", () => {
    const [only, ...rest] = clusterMarkers(near, 10);
    expect(rest).toHaveLength(0);
    expect(only).toMatchObject({ type: "cluster", markers: near });
    expect(clusterMarkers(near, 16).map((i) => i.type)).toEqual(["marker", "marker"]);
  });

  it("never hides a rider or the selected stop in a group", () => {
    const items = clusterMarkers([...near, stop("r", -1.2864, 36.8172, { kind: "rider" }), stop("s", -1.2864, 36.8172, { selected: true })], 10);
    expect(items.filter((i) => i.type === "marker").map((i) => i.type === "marker" && i.marker.id)).toEqual(["r", "s"]);
  });
});

describe("live positions", () => {
  const rider: FleetRider = { id: "d1", name: "Asha", lat: -1.28, lng: 36.81, heading: 90, recordedAt: "2026-01-01T10:00:00.000Z" };

  it("moves a rider and keeps the last heading when none is sent", () => {
    const [next] = applyLocation([rider], { driverId: "d1", latitude: -1.3, longitude: 36.9, recordedAt: "2026-01-01T10:01:00.000Z" });
    expect(next).toMatchObject({ name: "Asha", lat: -1.3, lng: 36.9, heading: 90 });
  });

  it("ignores a queued point older than the one shown", () => {
    const riders = [rider];
    expect(applyLocation(riders, { driverId: "d1", latitude: 0, longitude: 0, recordedAt: "2026-01-01T09:00:00.000Z" })).toBe(riders);
  });

  it("adds a rider seen for the first time", () => {
    expect(applyLocation([rider], { driverId: "d2", name: "Ben", latitude: -1.2, longitude: 36.8 })).toHaveLength(2);
  });

  it("marks a position as stale after five minutes", () => {
    const at = new Date(rider.recordedAt).getTime();
    expect(isStale(rider.recordedAt, at + 4 * 60_000)).toBe(false);
    expect(isStale(rider.recordedAt, at + 6 * 60_000)).toBe(true);
  });
});

describe("optimistic rows", () => {
  const page = { data: [{ id: "1", status: "Pending" }, { id: "2", status: "Pending" }], pageInfo: { total: 2, limit: 25, hasMore: false, nextCursor: null, prevCursor: null } } as Page<{ id: string; status: string }>;

  it("changes one row without touching the original, so a rollback is possible", () => {
    const next = patchRow(page, { id: "2", status: "Delivered" });
    expect(next?.data.map((r) => r.status)).toEqual(["Pending", "Delivered"]);
    expect(page.data[1].status).toBe("Pending");
  });

  it("removes a row and corrects the total", () => {
    expect(removeRow(page, "1")).toMatchObject({ data: [{ id: "2" }], pageInfo: { total: 1 } });
    expect(removeRow(page, "nope")?.pageInfo.total).toBe(2);
  });
});

it("builds list URLs from the filters that are set, escaping them", () => {
  expect(buildListPath("/shipments", { q: "a&b", status: "", cursor: "x=", limit: "25" })).toBe("/shipments?q=a%26b&cursor=x%3D&limit=25");
});

it("groups neighbours that sit either side of a grid line", () => {
  const stop = (id: string, lng: number): MapMarker => ({ id, kind: "stop", position: { lat: -1.28, lng }, label: id });
  // About 3 px apart at each step, spread over more than one 48 px cell edge
  const row = Array.from({ length: 12 }, (_, i) => stop(String(i), 36.8 + i * 0.001));
  expect(clusterMarkers(row, 12)).toHaveLength(1);
});

it("keeps chart axis labels whole and above the tallest bar", () => {
  for (const max of [0, 1, 5, 7, 10, 11, 95, 250, 999]) {
    const top = axisTop(max);
    expect(top).toBeGreaterThanOrEqual(max);
    expect(Number.isInteger(top / 2)).toBe(true);
  }
});
