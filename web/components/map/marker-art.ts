import type { MapMarker } from "./types";

export interface Art {
  svg: string;
  width: number;
  height: number;
  /** The point of the picture that sits on the location */
  anchor: [number, number];
}
const svg = (width: number, height: number, body: string, attributes = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${attributes}>${body}</svg>`;

/** Marker pictures shared by every map. Built from fixed values and numbers only, never from user text. */
export function markerArt({ kind, heading, stale, selected }: Pick<MapMarker, "kind" | "heading" | "stale" | "selected">): Art {
  if (kind === "rider") {
    const color = stale ? "#6b625a" : "#ff5a1f";
    const arrow = heading == null ? "" : `<path d="M22 1l6 9H16z" fill="${color}" transform="rotate(${Math.round(heading)} 22 22)"/>`;
    const body = `${arrow}<circle cx="22" cy="22" r="${selected ? 14 : 12}" fill="${color}" stroke="${stale ? "#fff" : "#14110f"}" stroke-width="3"/><path d="M16 18h7v7h-7zM23 20h3l2 2.5v2.5h-5z" fill="${stale ? "#fff" : "#14110f"}"/>`;
    return { svg: svg(44, 44, body, ` opacity="${stale ? 0.75 : 1}"`), width: 44, height: 44, anchor: [22, 22] };
  }
  if (kind === "stop") {
    const r = selected ? 11 : 8;
    return { svg: svg(28, 28, `<circle cx="14" cy="14" r="${r}" fill="${selected ? "#ff5a1f" : "#14110f"}" stroke="#fff" stroke-width="3"/>`), width: 28, height: 28, anchor: [14, 14] };
  }
  const pin = '<path d="M16 1C8.800 1 3 6.800 3 14c0 9.600 13 25 13 25s13-15.400 13-25C29 6.800 23.200 1 16 1z" stroke="#fff" stroke-width="2"/><circle cx="16" cy="14" r="5" fill="#fff"/>';
  return { svg: svg(32, 40, pin, ` fill="${kind === "destination" ? "#14110f" : "#d9430c"}"`), width: 32, height: 40, anchor: [16, 39] };
}

export const clusterArt = (count: number): Art => ({
  svg: svg(40, 40, `<circle cx="20" cy="20" r="18" fill="#14110f" stroke="#fff" stroke-width="3"/><text x="20" y="25" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#fff">${Math.round(count)}</text>`),
  width: 40, height: 40, anchor: [20, 20],
});
