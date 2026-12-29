"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useState } from "react";
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { MAPBOX_TOKEN } from "@/lib/config";
import { clusterMarkers } from "./cluster";
import { clusterArt, markerArt, type Art } from "./marker-art";
import { NAIROBI, type MapViewProps } from "./types";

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

const divIcon = ({ svg, width, height, anchor }: Art) =>
  L.divIcon({ className: "", iconSize: [width, height], iconAnchor: anchor, popupAnchor: [0, 4 - anchor[1]], html: svg });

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
          icon={divIcon(clusterArt(item.markers.length))}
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
        icon={divIcon(markerArt(m))}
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
