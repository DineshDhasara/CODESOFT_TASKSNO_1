import PDFDocument from "pdfkit";
import { formatCurrency } from "@dhasara/shared";

function newDoc(title: string, subtitle?: string) {
  const doc = new PDFDocument({ margin: 42, size: "A4" });
  // Brand header bar
  doc.save();
  doc.rect(0, 0, doc.page.width, 72).fill("#4F46E5");
  doc.fillColor("#FFFFFF").fontSize(20).font("Helvetica-Bold").text("DHASARA", 42, 20);
  doc.fontSize(9).font("Helvetica").text("Education. Simplified.", 42, 44);
  doc.fontSize(13).font("Helvetica-Bold").text(title, 0, 24, { align: "right", width: doc.page.width - 42 });
  if (subtitle) {
    doc.fontSize(9).font("Helvetica").text(subtitle, 0, 44, { align: "right", width: doc.page.width - 42 });
  }
  doc.restore();
  doc.moveDown(3.2);
  doc.fillColor("#0F172A");
  return doc;
}

export function streamPaymentReceiptPdf(params: {
  institutionName: string;
  currency: string;
  receiptNumber: string;
  paidAt: string;
  method: string;
  referenceNumber?: string | null;
  studentName: string;
  admissionNumber: string;
  className: string;
  invoiceNumber: string;
  amount: string;
  invoiceTotal: string;
  invoiceBalance: string;
  notes?: string | null;
  isReversed?: boolean;
}): PDFKit.PDFDocument {
  const doc = newDoc("FEE PAYMENT RECEIPT", params.institutionName);

  if (params.isReversed) {
    doc.save();
    doc.fillColor("#EF4444").fontSize(12).font("Helvetica-Bold").text("STATUS: REVERSED / VOID", { align: "right" });
    doc.restore();
    doc.moveDown(0.5);
  }

  doc.fontSize(10).font("Helvetica-Bold").fillColor("#475569").text("RECEIPT DETAILS");
  doc.moveTo(42, doc.y + 2).lineTo(553, doc.y + 2).strokeColor("#E2E8F0").stroke();
  doc.moveDown(0.6);

  const infoRows: Array<[string, string]> = [
    ["Receipt Number", params.receiptNumber],
    ["Payment Date", params.paidAt],
    ["Payment Method", params.method.replace(/_/g, " ")],
    ["Reference / Txn ID", params.referenceNumber || "—"],
    ["Invoice Number", params.invoiceNumber],
    ["Student Name", params.studentName],
    ["Admission Number", params.admissionNumber],
    ["Class / Section", params.className],
  ];

  for (const [label, value] of infoRows) {
    const y = doc.y;
    doc.font("Helvetica-Bold").fillColor("#475569").fontSize(10).text(label, 48, y, { width: 170 });
    doc.font("Helvetica").fillColor("#0F172A").fontSize(10).text(value, 225, y, { width: 300 });
    doc.moveDown(0.45);
  }

  doc.moveDown(1);
  doc.save();
  doc.roundedRect(42, doc.y, 511, 88, 8).fillAndStroke("#F8FAFC", "#E2E8F0");
  const boxY = doc.y + 14;
  doc.fillColor("#475569").font("Helvetica-Bold").fontSize(10).text("Amount Received:", 60, boxY);
  doc.fillColor("#10B981").font("Helvetica-Bold").fontSize(16).text(formatCurrency(params.amount, params.currency), 340, boxY - 3, { align: "right", width: 195 });
  doc.fillColor("#64748B").font("Helvetica").fontSize(10).text("Invoice Total:", 60, boxY + 28);
  doc.fillColor("#0F172A").font("Helvetica").fontSize(10).text(formatCurrency(params.invoiceTotal, params.currency), 340, boxY + 28, { align: "right", width: 195 });
  doc.fillColor("#64748B").font("Helvetica").fontSize(10).text("Remaining Balance:", 60, boxY + 48);
  doc.fillColor(Number(params.invoiceBalance) > 0 ? "#F59E0B" : "#10B981").font("Helvetica-Bold").fontSize(10).text(formatCurrency(params.invoiceBalance, params.currency), 340, boxY + 48, { align: "right", width: 195 });
  doc.restore();
  doc.y += 105;

  if (params.notes) {
    doc.moveDown(0.5);
    doc.font("Helvetica-Bold").fontSize(9).fillColor("#475569").text("Notes:");
    doc.font("Helvetica").fontSize(9).fillColor("#0F172A").text(params.notes);
  }

  doc.moveDown(2);
  doc.fontSize(8).fillColor("#94A3B8").text(
    "This is a computer-generated receipt issued by DHASARA. Retain for official accounting records.",
    { align: "center" },
  );
  doc.end();
  return doc;
}

export function streamReportCardPdf(params: {
  institutionName: string;
  examName: string;
  termName: string;
  studentName: string;
  admissionNumber: string;
  className: string;
  gpaEnabled: boolean;
  overallPercentage: number | null;
  overallGpa: number | null;
  rows: Array<{
    subjectCode: string;
    subjectName: string;
    maxMarks: number;
    passingMarks: number;
    marksObtained: number | null;
    isAbsent: boolean;
    percentage: number | null;
    grade: string | null;
    passed: boolean;
  }>;
}): PDFKit.PDFDocument {
  const doc = newDoc("OFFICIAL REPORT CARD", params.institutionName);

  doc.font("Helvetica-Bold").fontSize(13).fillColor("#0F172A").text(params.examName);
  doc.font("Helvetica").fontSize(10).fillColor("#64748B").text(params.termName);
  doc.moveDown(0.8);

  doc.font("Helvetica-Bold").fontSize(10).fillColor("#0F172A").text(`Student: `, { continued: true }).font("Helvetica").text(`${params.studentName} (${params.admissionNumber})`);
  doc.font("Helvetica-Bold").fontSize(10).fillColor("#0F172A").text(`Class / Section: `, { continued: true }).font("Helvetica").text(params.className);
  doc.moveDown(1);

  // Table header
  const startY = doc.y;
  doc.save();
  doc.rect(42, startY, 511, 24).fill("#EEF2FF");
  doc.fillColor("#312E81").font("Helvetica-Bold").fontSize(9);
  doc.text("Code", 48, startY + 7, { width: 65 });
  doc.text("Subject", 115, startY + 7, { width: 175 });
  doc.text("Marks", 295, startY + 7, { width: 70, align: "right" });
  doc.text("Max", 370, startY + 7, { width: 45, align: "right" });
  doc.text("%", 420, startY + 7, { width: 45, align: "right" });
  doc.text("Grade", 470, startY + 7, { width: 35, align: "center" });
  doc.text("Status", 506, startY + 7, { width: 42, align: "center" });
  doc.restore();

  let rowY = startY + 26;
  for (const r of params.rows) {
    doc.font("Helvetica").fontSize(9).fillColor("#0F172A");
    doc.text(r.subjectCode, 48, rowY + 5, { width: 65 });
    doc.text(r.subjectName, 115, rowY + 5, { width: 175 });
    doc.text(r.isAbsent ? "AB" : r.marksObtained !== null ? String(r.marksObtained) : "—", 295, rowY + 5, { width: 70, align: "right" });
    doc.text(String(r.maxMarks), 370, rowY + 5, { width: 45, align: "right" });
    doc.text(r.percentage !== null ? `${r.percentage.toFixed(1)}%` : "—", 420, rowY + 5, { width: 45, align: "right" });
    doc.text(r.grade || "—", 470, rowY + 5, { width: 35, align: "center" });
    doc.fillColor(r.isAbsent ? "#F59E0B" : r.passed ? "#10B981" : "#EF4444").font("Helvetica-Bold").text(r.isAbsent ? "AB" : r.passed ? "PASS" : "FAIL", 506, rowY + 5, { width: 42, align: "center" });
    rowY += 22;
    doc.moveTo(42, rowY).lineTo(553, rowY).strokeColor("#E2E8F0").stroke();
  }

  doc.y = rowY + 18;
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#0F172A").text(
    `Overall Percentage: ${params.overallPercentage !== null ? `${params.overallPercentage.toFixed(2)}%` : "—"}`,
  );
  if (params.gpaEnabled && params.overallGpa !== null) {
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#4F46E5").text(
      `Term GPA (Configured Policy): ${params.overallGpa.toFixed(2)}`,
    );
  }
  doc.moveDown(2);
  doc.fontSize(8).font("Helvetica").fillColor("#94A3B8").text(
    "Verified official published result generated by DHASARA.",
    { align: "center" },
  );
  doc.end();
  return doc;
}

export function streamStudentIdCardPdf(params: {
  institutionName: string;
  studentName: string;
  admissionNumber: string;
  rollNumber?: string | null;
  departmentName: string;
  className: string;
  bloodGroup?: string | null;
  emergencyContact?: string | null;
  validThrough: string;
}): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: [340, 215], margin: 0 });
  // Card background
  doc.rect(0, 0, 340, 215).fill("#FFFFFF");
  doc.rect(0, 0, 340, 56).fill("#4F46E5");
  doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(14).text(params.institutionName, 16, 14);
  doc.font("Helvetica").fontSize(8).text("STUDENT IDENTITY CARD • Education. Simplified.", 16, 34);

  // Avatar monogram placeholder
  doc.roundedRect(16, 72, 68, 84, 8).fill("#EEF2FF").strokeColor("#C7D2FE").stroke();
  const initials = params.studentName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  doc.fillColor("#4F46E5").font("Helvetica-Bold").fontSize(24).text(initials, 16, 102, { width: 68, align: "center" });

  // Student info
  doc.fillColor("#0F172A").font("Helvetica-Bold").fontSize(13).text(params.studentName, 98, 72, { width: 226 });
  doc.fillColor("#4F46E5").font("Helvetica-Bold").fontSize(9).text(params.admissionNumber, 98, 92);
  doc.fillColor("#475569").font("Helvetica").fontSize(8.5);
  doc.text(`Dept: ${params.departmentName}`, 98, 108, { width: 226 });
  doc.text(`Class: ${params.className}`, 98, 122, { width: 226 });
  doc.text(`Roll No: ${params.rollNumber || "—"}`, 98, 136, { width: 226 });
  doc.text(`Blood Group: ${params.bloodGroup || "—"}`, 98, 150, { width: 110 });

  doc.rect(0, 178, 340, 37).fill("#F8FAFC");
  doc.moveTo(0, 178).lineTo(340, 178).strokeColor("#E2E8F0").stroke();
  doc.fillColor("#64748B").font("Helvetica").fontSize(7.5).text(`Emergency: ${params.emergencyContact || "—"}`, 16, 192);
  doc.fillColor("#0F172A").font("Helvetica-Bold").fontSize(7.5).text(`Valid Thru: ${params.validThrough}`, 220, 192, { width: 104, align: "right" });

  doc.end();
  return doc;
}

export function streamSummaryReportPdf(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}): PDFKit.PDFDocument {
  const doc = newDoc(params.title, params.subtitle);
  const colWidth = 511 / Math.max(1, params.headers.length);
  let y = doc.y;

  const drawHeader = () => {
    doc.save();
    doc.rect(42, y, 511, 22).fill("#EEF2FF");
    doc.fillColor("#312E81").font("Helvetica-Bold").fontSize(8.5);
    params.headers.forEach((h, i) => {
      doc.text(h, 46 + i * colWidth, y + 6, { width: colWidth - 6, ellipsis: true });
    });
    doc.restore();
    y += 24;
  };

  drawHeader();
  for (const row of params.rows.slice(0, 250)) {
    if (y > doc.page.height - 60) {
      doc.addPage();
      y = 42;
      drawHeader();
    }
    doc.font("Helvetica").fontSize(8).fillColor("#0F172A");
    row.forEach((cell, i) => {
      doc.text(String(cell ?? "—"), 46 + i * colWidth, y + 4, { width: colWidth - 6, ellipsis: true });
    });
    y += 18;
    doc.moveTo(42, y).lineTo(553, y).strokeColor("#F1F5F9").stroke();
  }

  doc.end();
  return doc;
}

