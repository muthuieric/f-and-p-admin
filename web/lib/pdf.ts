import jsPDF from "jspdf";
import { formatDate, formatDateTime, formatMoney } from "./format";
import type { InvoiceDetail, Shipment } from "@/types";

const LEFT = 20;
const RIGHT = 190;

function page(title: string, number: string) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFont("helvetica", "bold").setFontSize(20).text("F&P Courier", LEFT, 24);
  doc.setFontSize(14).text(title, RIGHT, 24, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(10).text(number, RIGHT, 30, { align: "right" });
  doc.setLineWidth(0.4).line(LEFT, 36, RIGHT, 36);
  return doc;
}
// The built-in PDF fonts only know Latin letters
const safe = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7E]/g, "");

export function saveReceipt(s: Shipment) {
  const doc = page("Payment receipt", s.mpesaReceipt ?? s.trackingNumber);
  let y = 48;
  const line = (label: string, value: string) => {
    doc.setTextColor(90).text(label, LEFT, y);
    const lines = doc.setTextColor(20).splitTextToSize(safe(value), 110);
    doc.text(lines, 75, y);
    y += 6 * lines.length + 2;
  };
  line("Shipment", s.trackingNumber);
  line("From", s.senderName || s.sender);
  line("To", `${s.receiverName}, ${s.destination}`);
  if (s.paidAt) line("Paid on", formatDateTime(s.paidAt));
  if (s.mpesaReceipt) line("M-Pesa receipt", s.mpesaReceipt);
  doc.line(LEFT, y + 2, RIGHT, y + 2);
  doc.setFont("helvetica", "bold").setFontSize(14).text("Paid", LEFT, y + 12).text(formatMoney(s.amountPaid ?? s.amountDue), RIGHT, y + 12, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90).text("This is a payment receipt, not a tax invoice.", LEFT, 280);
  doc.save(`Receipt-${s.trackingNumber}.pdf`);
}

export function saveInvoice(i: InvoiceDetail) {
  const doc = page("Statement", i.number);
  doc.text(safe(i.customer.shopName), LEFT, 46).text(`Deliveries to the end of ${i.month}`, LEFT, 52).text(`Made on ${formatDate(i.createdAt)}`, LEFT, 58);
  let y = 72;
  const header = () => {
    doc.setFont("helvetica", "bold").text("Shipment", LEFT, y).text("Delivered", 55, y).text("To", 85, y).text("KES", RIGHT, y, { align: "right" });
    doc.setFont("helvetica", "normal").line(LEFT, y + 2, RIGHT, y + 2);
    y += 8;
  };
  header();
  for (const s of i.shipments) {
    if (y > 270) {
      doc.addPage();
      y = 24;
      header();
    }
    doc.text(s.trackingNumber, LEFT, y).text(s.deliveredAt ? formatDate(s.deliveredAt) : "", 55, y);
    doc.text(doc.splitTextToSize(safe(`${s.receiverName}, ${s.destination}`), 75)[0], 85, y).text(Number(s.amountDue).toLocaleString("en-KE"), RIGHT, y, { align: "right" });
    y += 6;
  }
  if (y > 262) {
    doc.addPage();
    y = 24;
  }
  doc.line(LEFT, y, RIGHT, y);
  doc.setFont("helvetica", "bold").setFontSize(13).text(i.status === "Paid" ? "Paid" : "To pay", LEFT, y + 9).text(formatMoney(i.total), RIGHT, y + 9, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(90).text("This is a statement of your account, not a tax invoice.", LEFT, 285);
  doc.save(`${i.number}.pdf`);
}
