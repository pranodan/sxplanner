import { jsPDF } from "jspdf";
import { chronicSummary, graftSummary } from "@/lib/clinical";

const COLUMNS = [
  { header: "Date", width: 64, value: (c) => c.surgery_date || "—" },
  { header: "Patient", width: 92, value: (c) => c.patient_name || "—" },
  { header: "Age/Sex", width: 52, value: (c) => [c.patient_age, c.sex].filter(Boolean).join("/") || "—" },
  { header: "Consultant", width: 108, value: (c) => c.consultant || "—" },
  { header: "Diagnosis", width: 118, value: (c) => c.diagnosis || "—" },
  { header: "Procedure", width: 118, value: (c) => c.procedure || "—" },
  { header: "Side", width: 40, value: (c) => c.side || "—" },
  { header: "Anaesth.", width: 54, value: (c) => c.anesthesia || "—" },
  { header: "NPO", width: 40, value: (c) => c.npo_status || "—" },
  { header: "Coverage", width: 56, value: (c) => c.financial_coverage || "—" },
  { header: "Contact", width: 70, value: (c) => c.contact_number || "—" },
];
const AKB_COLUMNS = [
  { header: "Date", width: 60, value: (c) => c.surgery_date || "—" },
  { header: "Patient", width: 82, value: (c) => c.patient_name || "—" },
  { header: "Age/Sex", width: 44, value: (c) => [c.patient_age, c.sex].filter(Boolean).join("/") || "—" },
  { header: "Consultant", width: 92, value: (c) => c.consultant || "—" },
  { header: "Diagnosis", width: 92, value: (c) => c.diagnosis || "—" },
  { header: "Procedure", width: 105, value: (c) => c.procedure || "—" },
  { header: "Side", width: 34, value: (c) => c.side || "—" },
  { header: "Anaesthesia", width: 51, value: (c) => c.anesthesia || "—" },
  { header: "NPO", width: 35, value: (c) => c.npo_status || "—" },
  { header: "Graft harvest", width: 70, value: (c) => c.graft_harvest?.join(", ") || "—" },
  { header: "Specific mention", width: 76, value: (c) => c.graft_other || "—" },
];

function csvCell(value) {
  const text = value == null ? "" : String(value).toUpperCase();
  return `"${text.replace(/"/g, '""')}"`;
}

export function downloadCSV(cases, filename = "kist-cases.csv", dataSource = "kist") {
  const kistHeader = [
    "Timestamp",
    "Name of the patient",
    "Age of the Patient",
    "Sex",
    "Consultant in charge",
    "Any Chronic Diseases",
    "Diagnosis",
    "Date of Surgery",
    "Side to be operated",
    "Procedure",
    "Type of Anesthesia",
    "NPO status",
    "Graft Harvest",
    "Contact Number",
    "Financial Coverage",
    "Package Type",
    "Referral application",
    "Implant",
  ];
  const akbHeader = [
    "Timestamp",
    "NAME OF PATIENT",
    "Sex",
    "Diagnosis",
    "Date of Surgery",
    "Side to be operated",
    "Procedure",
    "Contact Number",
    "Any specific Mention",
    "Consultant in charge",
    "Age of the Patient",
    "Graft Harvest",
    "Type of Anesthesia",
    "Any Chronic Diseases",
    "NPO STATUS",
  ];
  const rows = cases.map((c) => dataSource === "akb" ? [
    c.created_date || "",
    c.patient_name || "",
    c.sex || "",
    c.diagnosis || "",
    c.surgery_date || "",
    c.side || "",
    c.procedure || "",
    c.contact_number || "",
    c.graft_other || "",
    c.consultant || "",
    c.patient_age || "",
    Array.isArray(c.graft_harvest) ? c.graft_harvest.join(", ") : c.graft_harvest || "",
    c.anesthesia || "",
    chronicSummary(c),
    c.npo_status || "",
  ] : [
    c.created_date || "",
    c.patient_name || "",
    c.patient_age || "",
    c.sex || "",
    c.consultant || "",
    chronicSummary(c),
    c.diagnosis || "",
    c.surgery_date || "",
    c.side || "",
    c.procedure || "",
    c.anesthesia || "",
    c.npo_status || "",
    graftSummary(c),
    c.contact_number || "",
    c.financial_coverage || "",
    c.package_type || "",
    c.referral_application || "",
    c.implant || "",
  ]);
  const header = dataSource === "akb" ? akbHeader : kistHeader;
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadPDF(cases, title = "KIST Surgical Schedule", dataSource = "kist") {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const margin = 32;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const columns = dataSource === "akb" ? AKB_COLUMNS : COLUMNS;
  const totalWidth = columns.reduce((s, c) => s + c.width, 0);

  const drawHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(title.toUpperCase(), margin, margin + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`${cases.length} case(s) · generated ${new Date().toLocaleString("en-GB")}`, margin, margin + 20);

    let x = margin;
    if (dataSource === "akb") doc.setFillColor(234, 88, 12);
    else doc.setFillColor(37, 99, 235);
    doc.rect(margin, margin + 30, totalWidth, 18, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    columns.forEach((col) => {
      doc.text(col.header.toUpperCase(), x + 4, margin + 42);
      x += col.width;
    });
  };

  drawHeader();
  let y = margin + 56;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);

  cases.forEach((c, index) => {
    if (y > pageHeight - margin - 20) {
      doc.addPage();
      drawHeader();
      y = margin + 56;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
    }
    if (index % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 10, totalWidth, 18, "F");
    }
    let x = margin;
    doc.setTextColor(15, 23, 42);
    columns.forEach((col) => {
      const text = doc.splitTextToSize(String(col.value(c)).toUpperCase(), col.width - 8)[0] || "—";
      doc.text(text, x + 4, y);
      x += col.width;
    });
    y += 18;
  });

  doc.save(`${title.replace(/[^\w-]+/g, "-").toLowerCase()}.pdf`);
}

export async function shareSummary(title, text) {
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    return "copied";
  }
  return "unsupported";
}