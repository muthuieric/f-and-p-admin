"use client";

import dynamic from "next/dynamic";
import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import { Skeleton } from "@/components/common/states";
import type { MapViewProps } from "./types";

// Map libraries need `window`, so adapters only load in the browser
const LeafletAdapter = dynamic(() => import("./LeafletAdapter"), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full rounded-none" />,
});

const MapContext = createContext<ComponentType<MapViewProps>>(LeafletAdapter);

/** Wrap part of the app to switch map provider there; the default is Leaflet. */
export function MapProvider({ adapter, children }: { adapter: ComponentType<MapViewProps>; children: ReactNode }) {
  return <MapContext.Provider value={adapter}>{children}</MapContext.Provider>;
}

export function MapView(props: MapViewProps) {
  const Adapter = useContext(MapContext);
  return (
    <div role="region" aria-label={props.label} className="relative isolate h-full w-full">
      <Adapter {...props} />
    </div>
  );
}
