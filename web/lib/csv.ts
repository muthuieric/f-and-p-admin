/** Reads spreadsheet text: commas, semicolons or tabs, with quotes and line breaks inside cells. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.slice(0, clean.search(/[\r\n]|$/));
  const separator = ["\t", ";", ","].reduce((best, s) => (firstLine.split(s).length > firstLine.split(best).length ? s : best), ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => { row.push(cell.trim()); cell = ""; };
  const endRow = () => { endCell(); if (row.some(Boolean)) rows.push(row); row = []; };
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else if (c === separator) endCell();
    else if (c === "\n") endRow();
    else if (c !== "\r") cell += c;
  }
  endRow();
  return rows;
}

export const BULK_COLUMNS = [
  { key: "receiverName", title: "Receiver name", required: true },
  { key: "receiverPhone", title: "Receiver phone", required: true },
  { key: "destination", title: "Delivery address", required: true },
  { key: "packageType", title: "Package type", required: false },
  { key: "weight", title: "Weight", required: false },
  { key: "goodsAmount", title: "Collect from receiver KES", required: false },
  { key: "declaredValue", title: "Value KES", required: false },
  { key: "reference", title: "Your order number", required: false },
  { key: "specialInstructions", title: "Instructions", required: false },
] as const;
type Key = (typeof BULK_COLUMNS)[number]["key"];
export type BulkRow = Partial<Record<Key, string>>;

const plain = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
export const bulkTemplate = () => `\uFEFF${BULK_COLUMNS.map((c) => `"${c.title}"`).join(",")}\r\n"Wanjiru Mwangi","0712345678","Sarit Centre, Westlands","Parcel","2 kg","","5000","1001","Call at the gate"\r\n`;

/** Matches columns by title, in any order. */
export function readBulk(text: string): { rows: BulkRow[]; missing: string[] } {
  const [head = [], ...body] = parseCsv(text);
  const at = new Map(BULK_COLUMNS.map((c) => [c.key, head.findIndex((h) => plain(h) === plain(c.title))]));
  const missing = BULK_COLUMNS.filter((c) => c.required && at.get(c.key) === -1).map((c) => c.title);
  const rows = body.map((cells) => Object.fromEntries(BULK_COLUMNS.flatMap((c) => {
    const value = cells[at.get(c.key) ?? -1];
    // Spreadsheets drop the first 0 of a phone number
    return value ? [[c.key, c.key === "receiverPhone" && /^[17]\d{8}$/.test(value) ? `0${value}` : value]] : [];
  })) as BulkRow);
  return { rows, missing };
}

/** Puts the spreadsheet's own column title in front of an error, instead of the API's field name. */
export function rowError(message: string) {
  const [, field, rest] = /^(\w+): ([\s\S]*)$/.exec(message) ?? [];
  const column = BULK_COLUMNS.find((c) => c.key === field);
  return column ? `${column.title}: ${rest}` : message;
}

/** "2,000" or "KES 2000" as a number; anything else as it was, so the API can explain it. */
export const toShillings = (v?: string) => {
  if (!v) return null;
  const n = Number(v.replace(/kes|ksh|[\s,]/gi, ""));
  return Number.isFinite(n) ? n : v;
};
