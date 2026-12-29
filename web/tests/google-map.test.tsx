import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GoogleAdapter from "@/components/map/GoogleAdapter";

vi.mock("@googlemaps/js-api-loader", () => ({ setOptions: vi.fn(), importLibrary: vi.fn(async () => ({})) }));

type Listener = (e?: unknown) => void;
class Thing {
  static all: Thing[] = [];
  listeners: Record<string, Listener> = {};
  onMap = true;
  constructor(public kind: string, public options: Record<string, unknown>) { Thing.all.push(this); }
  addListener(name: string, fn: Listener) { this.listeners[name] = fn; }
  setOptions(o: Record<string, unknown>) { this.options = { ...this.options, ...o }; }
  setMap() { this.onMap = false; }
  getZoom() { return 12; }
  setCenter = vi.fn(); setZoom = vi.fn(); fitBounds = vi.fn(); open = vi.fn(); close = vi.fn();
}
const of = (kind: string) => Thing.all.filter((t) => t.kind === kind && t.onMap);
const kind = (name: string) => class extends Thing { constructor(a: Record<string, unknown>, b?: Record<string, unknown>) { super(name, b ?? a); } };

beforeEach(() => {
  Thing.all = [];
  vi.stubGlobal("google", { maps: {
    Map: kind("map"), Marker: kind("marker"), Polyline: kind("line"), Circle: kind("circle"), InfoWindow: kind("popup"),
    Size: class {}, Point: class {}, LatLngBounds: class { extend() {} },
    event: { clearInstanceListeners: (t: Thing) => { t.listeners = {}; } },
  } });
});
afterEach(cleanup);

const rider = (lat: number) => ({ id: "r", kind: "rider" as const, position: { lat, lng: 36.8 }, label: "Asha", popup: <p>Asha&apos;s jobs</p> });
const draw = async (ui: React.ReactElement) => { const view = render(ui); await act(async () => {}); return view; };

it("moves a live rider instead of drawing a new marker, and removes what is gone", async () => {
  const stop = { id: "s", kind: "stop" as const, position: { lat: -1.3, lng: 36.8 }, label: "Stop" };
  const { rerender } = await draw(<GoogleAdapter label="Fleet" markers={[rider(-1.28), stop]} />);
  expect(of("marker")).toHaveLength(2);
  const [first] = of("marker");
  rerender(<GoogleAdapter label="Fleet" markers={[rider(-1.27)]} />);
  expect(of("marker")).toEqual([first]);
  expect(first.options.position).toEqual({ lat: -1.27, lng: 36.8 });
});

it("reports clicks and drags, and shows React content in the popup", async () => {
  const onMapClick = vi.fn(), onMarkerClick = vi.fn(), onMarkerDragEnd = vi.fn();
  await draw(<GoogleAdapter label="Pick" markers={[{ ...rider(-1.28), draggable: true }]} onMapClick={onMapClick} onMarkerClick={onMarkerClick} onMarkerDragEnd={onMarkerDragEnd} />);
  const at = { latLng: { toJSON: () => ({ lat: 1, lng: 2 }) } };
  act(() => of("map")[0].listeners.click(at));
  expect(onMapClick).toHaveBeenCalledWith({ lat: 1, lng: 2 });
  act(() => of("marker")[0].listeners.dragend(at));
  expect(onMarkerDragEnd).toHaveBeenCalledWith("r", { lat: 1, lng: 2 });
  act(() => of("marker")[0].listeners.click());
  expect(onMarkerClick).toHaveBeenCalledWith("r");
  const popup = of("popup")[0];
  expect(popup.open).toHaveBeenCalled();
  expect((popup.options.content as HTMLElement).textContent).toBe("Asha's jobs");
});

it("only moves the view when the focus key changes", async () => {
  const at = (key: string) => <GoogleAdapter label="x" markers={[]} focus={{ key, points: [{ lat: 1, lng: 1 }] }} />;
  const { rerender } = await draw(at("a"));
  rerender(at("a"));
  expect(of("map")[0].setCenter).toHaveBeenCalledTimes(1);
  rerender(at("b"));
  expect(of("map")[0].setCenter).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("status")).toBeNull();
});
