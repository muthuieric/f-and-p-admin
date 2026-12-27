"use client";

import { LocateFixed } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApi } from "@/lib/api";
import type { LatLng } from "@/types";
import type { Address, Place } from "./AddressInput";
import { MapView } from "./MapProvider";

const toText = (p: LatLng) => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;

export function LocationPicker({ initial, onConfirm }: { initial: LatLng | null; onConfirm: (a: Address) => void }) {
  const [point, setPoint] = useState(initial);
  const [focus, setFocus] = useState({ key: "start", points: initial ? [initial] : [] });
  const [locating, setLocating] = useState(false);
  const { data, isLoading, error } = useApi<Place | null>(point ? `/geo/reverse?lat=${point.lat}&lng=${point.lng}` : null, { revalidateOnFocus: false });

  const outside = error?.code === "OUTSIDE_SERVICE_AREA";
  // If the lookup fails, the coordinates themselves are still a usable address
  const text = point ? data?.label ?? toText(point) : "";

  const locate = () => {
    if (!navigator.geolocation) return toast.error("This browser can't share your location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const at = { lat: coords.latitude, lng: coords.longitude };
        setPoint(at);
        setFocus({ key: toText(at), points: [at] });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location. Allow location access, or select a point on the map.");
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div>
      <div className="h-[50dvh] border-y border-slate-300">
        <MapView
          label="Choose a location"
          markers={point ? [{ id: "pin", kind: "pin", position: point, label: "Selected location. Drag to adjust.", draggable: true }] : []}
          focus={focus}
          onMapClick={setPoint}
          onMarkerDragEnd={(_, at) => setPoint(at)}
        />
      </div>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <p aria-live="polite" className="flex-1 text-sm text-slate-800">
          {!point ? "No location selected yet." : outside ? "That point is outside our service area." : isLoading ? "Finding the address…" : text}
        </p>
        <Button type="button" variant="outline" onClick={locate} disabled={locating}>
          <LocateFixed /> {locating ? "Locating…" : "Use my location"}
        </Button>
        <Button type="button" disabled={!point || isLoading || outside} onClick={() => point && onConfirm({ text, point })}>
          Use this location
        </Button>
      </div>
    </div>
  );
}
