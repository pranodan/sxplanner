export const TEMPLATE_FIELDS = [
  { key: "patient_name", label: "Name of the patient" },
  { key: "patient_age", label: "Age of the Patient" },
  { key: "sex", label: "Sex" },
  { key: "consultant", label: "Consultant in charge" },
  { key: "chronic_diseases", label: "Any Chronic Diseases" },
  { key: "diagnosis", label: "Diagnosis" },
  { key: "surgery_date", label: "Date of Surgery" },
  { key: "side", label: "Side to be operated" },
  { key: "procedure", label: "Procedure" },
  { key: "anesthesia", label: "Type of Anesthesia" },
  { key: "npo_status", label: "NPO status" },
  { key: "graft_harvest", label: "Graft Harvest" },
  { key: "contact_number", label: "Contact Number" },
  { key: "financial_coverage", label: "Financial Coverage" },
  { key: "package_type", label: "Package Type" },
  { key: "referral_application", label: "Referral application" },
  { key: "implant", label: "Implant" },
  { key: "created_date", label: "Timestamp" },
];

export const DEFAULT_TEMPLATE = {
  title: "KIST Surgical Case Report",
  subtitle: "Department of Orthopaedics · Kathmandu Institute of Sciences and Technology",
  showTimestamp: true,
  sections: [
    {
      id: "s1",
      title: "Patient Details",
      align: "left",
      blocks: [
        { id: "b1", type: "field", key: "patient_name", label: "Name of the patient" },
        { id: "b2", type: "field", key: "patient_age", label: "Age" },
        { id: "b3", type: "field", key: "sex", label: "Sex" },
        { id: "b4", type: "field", key: "contact_number", label: "Contact Number" },
      ],
    },
    {
      id: "s2",
      title: "Diagnosis & Procedure",
      align: "left",
      blocks: [
        { id: "b5", type: "field", key: "diagnosis", label: "Diagnosis" },
        { id: "b6", type: "field", key: "procedure", label: "Procedure" },
        { id: "b7", type: "field", key: "side", label: "Side to be operated" },
        { id: "b8", type: "field", key: "surgery_date", label: "Date of Surgery" },
      ],
    },
    {
      id: "s3",
      title: "Anaesthesia & Preparation",
      align: "left",
      blocks: [
        { id: "b9", type: "field", key: "anesthesia", label: "Type of Anesthesia" },
        { id: "b10", type: "field", key: "npo_status", label: "NPO status" },
        { id: "b11", type: "field", key: "chronic_diseases", label: "Chronic Diseases" },
        { id: "b12", type: "field", key: "graft_harvest", label: "Graft Harvest" },
      ],
    },
    {
      id: "s4",
      title: "Implant & Coverage",
      align: "left",
      blocks: [
        { id: "b13", type: "field", key: "implant", label: "Implant" },
        { id: "b14", type: "field", key: "financial_coverage", label: "Financial Coverage" },
        { id: "b15", type: "field", key: "package_type", label: "Package Type" },
        { id: "b16", type: "field", key: "referral_application", label: "Referral application" },
      ],
    },
    {
      id: "s5",
      title: "Patient Instructions",
      align: "left",
      blocks: [
        { id: "b17", type: "line", label: "Pre-operative instructions" },
        { id: "b18", type: "line", label: "Post-operative notes" },
      ],
    },
  ],
};

export function newId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function parseTemplate(record) {
  if (!record?.schema_json) return DEFAULT_TEMPLATE;
  try {
    const parsed = typeof record.schema_json === "string" ? JSON.parse(record.schema_json) : record.schema_json;
    if (!parsed || !Array.isArray(parsed.sections)) return DEFAULT_TEMPLATE;
    return { ...DEFAULT_TEMPLATE, ...parsed };
  } catch {
    return DEFAULT_TEMPLATE;
  }
}