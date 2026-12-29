import { describe, expect, it } from "vitest";
import { bulkTemplate, parseCsv, readBulk, rowError, toShillings } from "@/lib/csv";
import { formatWindow, openSlots } from "@/lib/slots";

describe("spreadsheet upload", () => {
  it("reads quotes, line breaks and other separators", () => {
    expect(parseCsv('a,b\r\n"Karen, ""big"" gate","x\ny"\r\n\r\n')).toEqual([["a", "b"], ['Karen, "big" gate', "x\ny"]]);
    expect(parseCsv("a;b\n1,5;2")).toEqual([["a", "b"], ["1,5", "2"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("accepts its own template", () => {
    const { rows, missing } = readBulk(bulkTemplate());
    expect(missing).toEqual([]);
    expect(rows).toEqual([expect.objectContaining({ receiverName: "Wanjiru Mwangi", receiverPhone: "0712345678", destination: "Sarit Centre, Westlands", reference: "1001" })]);
  });
  it("matches columns in any order, repairs phone numbers, and names what is missing", () => {
    const { rows, missing } = readBulk("delivery ADDRESS,Receiver Phone\nKaren,712345678");
    expect(rows).toEqual([{ destination: "Karen", receiverPhone: "0712345678" }]);
    expect(missing).toEqual(["Receiver name"]);
  });
  it("names the column in an error", () => {
    expect(rowError("receiverName: This field is required")).toBe("Receiver name: This field is required");
    expect(rowError("You do not have a monthly account.")).toBe("You do not have a monthly account.");
  });
  it("reads amounts, and leaves nonsense for the API to explain", () => {
    expect([toShillings("KES 2,500"), toShillings(""), toShillings("lots")]).toEqual([2500, null, "lots"]);
  });
});

describe("time slots", () => {
  it("offers only slots with time left, by Nairobi's clock", () => {
    const slots = openSlots(2, Date.parse("2026-06-10T12:30:00Z")); // 15:30 in Nairobi
    expect(slots[0]).toEqual({ date: "2026-06-10", slot: 2, label: "Today, 16:00 to 20:00" });
    expect(slots).toHaveLength(4);
    // Late evening in UTC is already tomorrow in Nairobi
    expect(openSlots(1, Date.parse("2026-06-10T22:00:00Z"))[0].date).toBe("2026-06-11");
  });
  it("shows a stored window in Nairobi time", () => {
    expect(formatWindow("2026-06-10T13:00:00Z", "2026-06-10T17:00:00Z")).toBe("Wed 10 Jun, 16:00 to 20:00");
    expect(formatWindow(null, null)).toBeNull();
  });
});
