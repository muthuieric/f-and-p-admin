"use client";

import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GOOGLE_MAPS_API_KEY } from "@/lib/config";
import { clusterMarkers } from "./cluster";
import { clusterArt, markerArt, type Art } from "./marker-art";
import { NAIROBI, type MapViewProps } from "./types";

let loading: Promise<unknown> | null = null;
/** Downloads Google Maps once. A failed download can be tried again. */
const loadGoogle = () => {
  if (!loading) {
    setOptions({ key: GOOGLE_MAPS_API_KEY, v: "weekly", region: "KE", language: "en" });
    loading = Promise.all([importLibrary("maps"), importLibrary("marker")]).catch((error) => {
      loading = null;
      throw error;
    });
  }
  return loading;
};

const icon = ({ svg, width, height, anchor }: Art): google.maps.Icon => ({
  url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
  scaledSize: new google.maps.Size(width, height),
  anchor: new google.maps.Point(...anchor),
});
const boundsOf = (points: { lat: number; lng: number }[]) => {
  const bounds = new google.maps.LatLngBounds();
  points.forEach((p) => bounds.extend(p));
  return bounds;
};

function GoogleMap(props: MapViewProps) {
  const { markers, lines, circles, cluster, focus, center = NAIROBI, zoom = 12 } = props;
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [level, setLevel] = useState(zoom);
  // A marker's popup: its content is drawn by React, inside Google's window
  const [open, setOpen] = useState<string | null>(null);
  const popup = useMemo(() => document.createElement("div"), []);
  const infoWindow = useRef<google.maps.InfoWindow | null>(null);
  const shown = useRef(new Map<string, google.maps.Marker>());
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const m = new google.maps.Map(box.current!, { center, zoom, streetViewControl: false, mapTypeControl: false, fullscreenControl: false, clickableIcons: false, gestureHandling: "greedy" });
    m.addListener("zoom_changed", () => setLevel(m.getZoom() ?? zoom));
    m.addListener("click", (e: google.maps.MapMouseEvent) => {
      setOpen(null);
      if (e.latLng) latest.current.onMapClick?.(e.latLng.toJSON());
    });
    infoWindow.current = new google.maps.InfoWindow({ content: popup });
    infoWindow.current.addListener("closeclick", () => setOpen(null));
    setMap(m);
    const markersNow = shown.current;
    return () => {
      infoWindow.current?.close();
      markersNow.forEach((x) => x.setMap(null));
      markersNow.clear();
      google.maps.event.clearInstanceListeners(m);
    };
    // The map is created once; everything else changes it in place
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = useMemo(() => (cluster ? clusterMarkers(markers, level) : markers.map((marker) => ({ type: "marker" as const, marker }))), [markers, cluster, level]);

  // Markers are moved, not drawn again, so a live rider glides instead of blinking
  useEffect(() => {
    if (!map) return;
    const wanted = new Set<string>();
    for (const item of items) {
      const key = item.type === "cluster" ? `cluster:${item.id}` : item.marker.id;
      wanted.add(key);
      const options: google.maps.MarkerOptions = item.type === "cluster"
        ? { position: item.position, icon: icon(clusterArt(item.markers.length)), title: `${item.markers.length} stops. Select to zoom in.` }
        : { position: { lat: item.marker.position.lat, lng: item.marker.position.lng }, icon: icon(markerArt(item.marker)), title: item.marker.label, draggable: item.marker.draggable ?? false, zIndex: item.marker.selected ? 1000 : item.marker.kind === "rider" ? 500 : 1 };
      let m = shown.current.get(key);
      if (m) m.setOptions(options);
      else {
        m = new google.maps.Marker({ map, ...options });
        shown.current.set(key, m);
      }
      google.maps.event.clearInstanceListeners(m);
      if (item.type === "cluster") {
        m.addListener("click", () => map.fitBounds(boundsOf(item.markers.map((x) => x.position)), 60));
      } else {
        m.addListener("click", () => {
          setOpen(item.marker.popup ? item.marker.id : null);
          latest.current.onMarkerClick?.(item.marker.id);
        });
        m.addListener("dragend", (e: google.maps.MapMouseEvent) => e.latLng && latest.current.onMarkerDragEnd?.(item.marker.id, e.latLng.toJSON()));
      }
    }
    shown.current.forEach((m, key) => {
      if (wanted.has(key)) return;
      m.setMap(null);
      shown.current.delete(key);
    });
  }, [map, items]);

  useEffect(() => {
    if (!map) return;
    const drawn = [
      ...(lines ?? []).map((l) => new google.maps.Polyline({
        map,
        path: l.path.map(([lat, lng]) => ({ lat, lng })),
        strokeColor: "#14110f", strokeWeight: 5, strokeOpacity: l.dashed ? 0 : 0.85,
        icons: l.dashed ? [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 0.85, scale: 4 }, offset: "0", repeat: "18px" }] : undefined,
      })),
      ...(circles ?? []).map((c) => new google.maps.Circle({ map, center: c.center, radius: c.radiusM, strokeColor: "#14110f", strokeWeight: 1.5, fillColor: "#14110f", fillOpacity: 0.1, clickable: false })),
    ];
    return () => drawn.forEach((x) => x.setMap(null));
  }, [map, lines, circles]);

  useEffect(() => {
    if (!map || !focus?.points.length) return;
    if (focus.points.length === 1) {
      map.setCenter(focus.points[0]);
      map.setZoom(Math.max(map.getZoom() ?? 0, 15));
    } else map.fitBounds(boundsOf(focus.points), 48);
    // Only a new key moves the map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focus?.key]);

  const content = open ? markers.find((m) => m.id === open)?.popup : null;
  useEffect(() => {
    const anchor = open ? shown.current.get(open) : undefined;
    if (map && content && anchor) infoWindow.current?.open({ map, anchor });
    else infoWindow.current?.close();
  }, [map, open, content]);

  return (
    <>
      <div ref={box} className="h-full w-full" />
      {createPortal(content, popup)}
    </>
  );
}

export default function GoogleAdapter(props: MapViewProps) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  useEffect(() => {
    let gone = false;
    loadGoogle().then(() => !gone && setState("ready"), () => !gone && setState("failed"));
    return () => {
      gone = true;
    };
  }, []);
  if (state === "ready") return <GoogleMap {...props} />;
  return (
    <div role="status" className="grid h-full w-full place-items-center bg-stone-200 p-6 text-center text-sm text-stone-700">
      {state === "failed" ? "The map couldn't be loaded. Check your connection and reload the page." : "Loading the map…"}
    </div>
  );
}
