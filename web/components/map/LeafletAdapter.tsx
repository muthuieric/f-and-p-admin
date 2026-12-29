"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { MAPBOX_TOKEN } from "@/lib/config";
import { clusterMarkers } from "./cluster";
import { NAIROBI, type MapMarker, type MapViewProps } from "./types";

const TILES = MAPBOX_TOKEN
  ? {
      url: `https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${MAPBOX_TOKEN}`,
      attribution: '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      tileSize: 512,
      zoomOffset: -1,
    }
  : {
      url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    };

const PIN = '<path d="M16 1C8.8 1 3 6.8 3 14c0 9.600 13 25 13 25s13-15.400 13-25C29 6.800 23.200 1 16 1z" stroke="#fff" stroke-width="2"/><circle cx="16" cy="14" r="5" fill="#fff"/>';

// This markup is built from fixed values and numbers only, never from user text
function markerIcon({ kind, heading, stale, selected }: MapMarker) {
  if (kind === "rider") {
    const color = stale ? "#6b625a" : "#ff5a1f";
    const arrow = heading == null ? "" : `<path d="M22 1l6 9H16z" fill="${color}" transform="rotate(${Math.round(heading)} 22 22)"/>`;
    return L.divIcon({
      className: "",
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      popupAnchor: [0, -18],
      html: `<svg width="44" height="44" viewBox="0 0 44 44" opacity="${stale ? 0.75 : 1}">${arrow}<circle cx="22" cy="22" r="${selected ? 14 : 12}" fill="${color}" stroke="${stale ? "#fff" : "#14110f"}" stroke-width="3"/><path d="M16 18h7v7h-7zM23 20h3l2 2.500v2.500h-5z" fill="${stale ? "#fff" : "#14110f"}"/></svg>`,
    });
  }
  if (kind === "stop") {
    const size = selected ? 22 : 16;
    return L.divIcon({
      className: "",
      iconSize: [size, size],
      html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${selected ? "#ff5a1f" : "#14110f"};border:3px solid #fff;box-shadow:0 1px 4px rgb(0 0 0/.5)"></span>`,
    });
  }
  return L.divIcon({
    className: "",
    iconSize: [32, 40],
    iconAnchor: [16, 39],
    popupAnchor: [0, -36],
    html: `<svg width="32" height="40" viewBox="0 0 32 40" fill="${kind === "destination" ? "#14110f" : "#d9430c"}">${PIN}</svg>`,
  });
}

const clusterIcon = (count: number) =>
  L.divIcon({
    className: "",
    iconSize: [38, 38],
    html: `<span style="display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#14110f;color:#fff;font:700 13px/1 sans-serif;border:3px solid #fff;box-shadow:0 1px 4px rgb(0 0 0/.5)">${count}</span>`,
  });

function Focus({ focus }: Pick<MapViewProps, "focus">) {
  const map = useMap();
  useEffect(() => {
    if (!focus?.points.length) return;
    const points = focus.points.map((p) => [p.lat, p.lng] as [number, number]);
    if (points.length === 1) map.setView(points[0], Math.max(map.getZoom(), 15));
    else map.fitBounds(points, { padding: [48, 48], maxZoom: 16 });
    // Only a new key moves the map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key, map]);
  return null;
}

/** Leaflet measures itself once; tell it when a dialog or panel changes its size. */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function Markers({ markers, cluster, onMapClick, onMarkerClick, onMarkerDragEnd }: MapViewProps) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({
    zoomend: () => setZoom(map.getZoom()),
    click: (e) => onMapClick?.({ lat: e.latlng.lat, lng: e.latlng.lng }),
  });
  const items = useMemo(
    () => (cluster ? clusterMarkers(markers, zoom) : markers.map((marker) => ({ type: "marker" as const, marker }))),
    [markers, cluster, zoom],
  );
  return items.map((item) => {
    if (item.type === "cluster") {
      return (
        <Marker
          key={item.id}
          position={item.position}
          icon={clusterIcon(item.markers.length)}
          title={`${item.markers.length} stops. Select to zoom in.`}
          eventHandlers={{ click: () => map.fitBounds(item.markers.map((m) => [m.position.lat, m.position.lng] as [number, number]), { padding: [60, 60], maxZoom: 17 }) }}
        />
      );
    }
    const m = item.marker;
    return (
      <Marker
        key={m.id}
        position={m.position}
        icon={markerIcon(m)}
        title={m.label}
        alt={m.label}
        draggable={m.draggable}
        zIndexOffset={m.selected ? 1000 : m.kind === "rider" ? 500 : 0}
        eventHandlers={{
          click: () => onMarkerClick?.(m.id),
          dragend: (e) => {
            const at = (e.target as L.Marker).getLatLng();
            onMarkerDragEnd?.(m.id, { lat: at.lat, lng: at.lng });
          },
        }}
      >
        {m.popup && <Popup>{m.popup}</Popup>}
      </Marker>
    );
  });
}

export default function LeafletAdapter(props: MapViewProps) {
  const { center = NAIROBI, zoom = 12, lines = [], circles = [], focus } = props;
  return (
    <MapContainer center={center} zoom={zoom} className="h-full w-full outline-none">
      <TileLayer {...TILES} maxZoom={19} />
      <AutoResize />
      {circles.map((c) => (
        <Circle key={c.id} center={c.center} radius={c.radiusM} pathOptions={{ color: "#14110f", weight: 1.5, fillOpacity: 0.1 }} />
      ))}
      {lines.map((l) => (
        <Polyline key={l.id} positions={l.path} pathOptions={{ color: "#14110f", weight: 5, opacity: 0.85, dashArray: l.dashed ? "8 10" : undefined }} />
      ))}
      <Markers {...props} />
      <Focus focus={focus} />
    </MapContainer>
  );
}
