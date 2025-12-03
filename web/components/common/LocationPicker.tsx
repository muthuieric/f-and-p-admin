"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Loader2, MapPin, Search, Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, useMapEvents } from "react-leaflet";

interface LocationPickerProps {
  onSelect: (address: string) => void;
  onCancel: () => void;
}

// Component to handle map interactions
const LocationMarker = ({
  position,
  setPosition,
  onLocationFound,
}: {
  position: [number, number] | null;
  setPosition: (pos: [number, number]) => void;
  onLocationFound: (lat: number, lng: number) => void;
}) => {
  const map = useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng;
      setPosition([lat, lng]);
      onLocationFound(lat, lng);
      map.flyTo(e.latlng, map.getZoom());
    },
  });

  // --- DRAGGABLE MARKER LOGIC ---
  const markerRef = useRef<any>(null);
  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (marker != null) {
          const { lat, lng } = marker.getLatLng();
          setPosition([lat, lng]);
          onLocationFound(lat, lng);
        }
      },
    }),
    [onLocationFound, setPosition],
  );

  useEffect(() => {
    if (position) {
      map.flyTo(position, 16); 
    }
  }, [position, map]);

  return position === null ? null : (
    <Marker 
      draggable={true} // <--- Enable dragging
      eventHandlers={eventHandlers} // <--- Listen for drag end
      position={position} 
      ref={markerRef}
    />
  );
};

export default function LocationPicker({ onSelect, onCancel }: LocationPickerProps) {
  const [loading, setLoading] = useState(false);
  const [address, setAddress] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [position, setPosition] = useState<[number, number] | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  
  // Default center (Nairobi)
  const defaultCenter: [number, number] = [-1.2921, 36.8219];

  useEffect(() => {
    setIsMounted(true);
    // @ts-ignore
    const L = require("leaflet");
    // @ts-ignore
    delete L.Icon.Default.prototype._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png",
      iconUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png",
      shadowUrl: "https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png",
    });
  }, []);

  const reverseGeocode = async (lat: number, lng: number) => {
    setLoading(true);
    setAddress("Fetching address...");
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
      );
      const data = await res.json();
      if (data.display_name) {
        setAddress(data.display_name);
      } else {
        setAddress(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
      }
    } catch (e) {
      console.error("Geocoding error", e);
      setAddress(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!searchQuery) return;

    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}&limit=1`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);
        setPosition([lat, lon]);
        setAddress(data[0].display_name);
      } else {
        setAddress("Location not found");
      }
    } catch (error) {
      console.error("Search error", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLocateMe = () => {
    if ("geolocation" in navigator) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setPosition([lat, lng]);
          reverseGeocode(lat, lng);
          setLoading(false);
        },
        (error) => {
          console.error("Geolocation error", error);
          setLoading(false);
          alert("Could not get your location. Please enable permissions.");
        }
      );
    } else {
      alert("Geolocation is not supported by your browser");
    }
  };

  if (!isMounted) {
    return (
      <div className="flex h-[500px] items-center justify-center bg-slate-100 rounded-lg">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[500px]">
      <div className="p-4 bg-white border-b flex gap-2 items-center z-10 shadow-sm relative">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input 
              placeholder="Search places (e.g. Westlands, Nairobi)" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit" disabled={loading} size="sm">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
          </Button>
        </form>
        <Button 
          type="button" 
          variant="outline" 
          size="icon" 
          onClick={handleLocateMe}
          title="Use my current location"
        >
          <Crosshair className="h-4 w-4 text-blue-600" />
        </Button>
      </div>

      <div className="flex-1 relative bg-slate-100">
        <MapContainer
          center={defaultCenter}
          zoom={13}
          style={{ height: "100%", width: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LocationMarker 
            position={position} 
            setPosition={setPosition} 
            onLocationFound={reverseGeocode} 
          />
        </MapContainer>

        <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur p-4 rounded-lg shadow-lg border border-slate-200 z-[1000]">
          <div className="flex items-start gap-3 mb-3">
            <div className="bg-blue-100 p-2 rounded-full">
              <MapPin className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Selected Location</label>
              <p className="text-sm font-medium text-slate-900 mt-0.5 line-clamp-2">
                {address || "Click map or drag marker to select"}
              </p>
            </div>
          </div>
          
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onCancel}>
              Cancel
            </Button>
            <Button 
              className="flex-1 bg-blue-600 hover:bg-blue-700" 
              onClick={() => onSelect(address)}
              disabled={!address || loading || address === "Fetching address..." || address === "Location not found"}
            >
              Confirm Location
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}