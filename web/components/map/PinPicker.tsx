"use client";

import { LocateFixed } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { LatLng } from "@/types";
import { MapView } from "./MapProvider";

/** Choose one point, by phone location, by touching the map, or by dragging the pin. Needs no sign-in. */
export function PinPicker({ initial, busy, onConfirm }: { initial: LatLng | null; busy?: boolean; onConfirm: (p: LatLng) => void }) {
  const [point, setPoint] = useState(initial);
  const [focus, setFocus] = useState({ key: "start", points: initial ? [initial] : [] });
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const locate = () => {
    if (!navigator.geolocation) return toast.error("This browser can't share your location.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const at = { lat: coords.latitude, lng: coords.longitude };
        setPoint(at);
        setAccuracy(coords.accuracy);
        setFocus({ key: `${at.lat},${at.lng}`, points: [at] });
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location. Allow location access, or touch the map.");
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  };
  const move = (p: LatLng) => {
    setPoint(p);
    setAccuracy(null);
  };
  return (
    <div>
      <div className="h-[50dvh] border-y border-stone-300">
        <MapView
          label="Choose your exact location"
          markers={point ? [{ id: "pin", kind: "pin", position: point, label: "Your location. Drag to adjust.", draggable: true }] : []}
          circles={point && accuracy ? [{ id: "accuracy", center: point, radiusM: accuracy }] : []}
          focus={focus}
          onMapClick={move}
          onMarkerDragEnd={(_, at) => move(at)}
        />
      </div>
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <p aria-live="polite" className="flex-1 text-sm text-stone-800">
          {!point ? "Nothing chosen yet." : accuracy && accuracy > 50 ? `Your phone is only sure to about ${Math.round(accuracy)} m. Drag the pin to the right place.` : "Is the pin on the right gate or door? Drag it if not."}
        </p>
        <Button type="button" variant="outline" className="h-11" onClick={locate} disabled={locating}><LocateFixed /> {locating ? "Finding you…" : "Use my location"}</Button>
        <Button type="button" className="h-11" disabled={!point || busy} onClick={() => point && onConfirm(point)}>Save</Button>
      </div>
    </div>
  );
}
