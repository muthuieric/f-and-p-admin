import jsPDF from "jspdf";
import QRCode from "qrcode";
import { METHOD_LABELS } from "@/lib/payment-methods";
import { Shipment } from "@/types";

export const printShippingLabel = async (shipment: Shipment) => {
  // Create a PDF with standard label size (100mm x 150mm)
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [100, 150],
  });

  // --- HELPER CONFIG ---
  const margin = 5;
  const width = 100;
  let y = 10; // Current Y position

  // --- 1. HEADER (Logo & Company Name) ---
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("F&P Courier", width / 2, y, { align: "center" });
  
  y += 7;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("Premium Logistics & Tracking", width / 2, y, { align: "center" });

  y += 5;
  doc.setLineWidth(0.5);
  doc.line(margin, y, width - margin, y); // Horizontal Line

  // --- 2. TRACKING NUMBER (Big) ---
  y += 10;
  doc.setFontSize(10);
  doc.text("Tracking Number:", width / 2, y, { align: "center" });
  
  y += 8;
  doc.setFontSize(22);
  doc.setFont("courier", "bold");
  doc.text(shipment.trackingNumber, width / 2, y, { align: "center" });

  // --- 3. QR CODE ---
  y += 5;
  try {
    const qrDataUrl = await QRCode.toDataURL(shipment.trackingNumber, { width: 100, margin: 0 });
    // Draw QR Code centered
    doc.addImage(qrDataUrl, "PNG", (width - 40) / 2, y, 40, 40);
    y += 45;
  } catch (err) {
    console.error("QR Generation Error", err);
  }

  // --- 4. DETAILS BOXES ---
  // Draw a box for From/To
  doc.rect(margin, y, width - (margin * 2), 35);
  
  // SENDER
  let textY = y + 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("FROM (Sender):", margin + 2, textY);
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  textY += 5;
  doc.text(shipment.senderName || shipment.sender, margin + 2, textY);
  textY += 5;
  doc.setFontSize(9);
  doc.text(shipment.senderPhone || "", margin + 2, textY);
  
  // RECEIVER (Right side or below? Let's put below for clarity on narrow label)
  // Actually, separating line in the middle
  doc.line(width / 2, y, width / 2, y + 35); // Vertical divider

  textY = y + 5;
  doc.setFont("helvetica", "bold");
  doc.text("TO (Receiver):", (width / 2) + 2, textY);
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  textY += 5;
  doc.text(shipment.receiverName, (width / 2) + 2, textY);
  textY += 5;
  doc.setFontSize(9);
  doc.text(shipment.receiverPhone || "", (width / 2) + 2, textY);
  textY += 5;
  // Address might be long, split text
  const splitAddress = doc.splitTextToSize(shipment.destination, 40);
  doc.text(splitAddress, (width / 2) + 2, textY);

  y += 40;

  // --- 5. PACKAGE DETAILS ---
  doc.setFont("helvetica", "bold");
  doc.text("Package Details:", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.text(`Type: ${shipment.packageType || "N/A"}`, margin, y);
  doc.text(`Weight: ${shipment.weight || "N/A"}`, width / 2, y);
  
  y += 5;
  doc.text(`Payment: ${METHOD_LABELS[shipment.paymentMethod ?? "Prepaid"]}`, margin, y);
  doc.text(`Date: ${new Date(shipment.createdAt).toLocaleDateString()}`, width / 2, y);

  // --- 6. FOOTER ---
  y += 15;
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text("Scan this code upon pickup and delivery.", width / 2, y, { align: "center" });
  doc.text("www.fp-courier.com", width / 2, y + 4, { align: "center" });

  // Save the PDF
  doc.save(`F&P-Label-${shipment.trackingNumber}.pdf`);
};