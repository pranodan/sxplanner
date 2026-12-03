import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { google } from "googleapis";

export const CASE_COLUMNS = [
  "id",
  "patient_name",
  "patient_age",
  "sex",
  "consultant",
  "chronic_diseases",
  "chronic_disease_other",
  "diagnosis",
  "surgery_date",
  "side",
  "procedure",
  "anesthesia",
  "npo_status",
  "graft_harvest",
  "graft_other",
  "contact_number",
  "financial_coverage",
  "package_type",
  "referral_application",
  "implant",
  "created_by_id",
  "created_date",
  "updated_date",
];

const ARRAY_COLUMNS = new Set(["chronic_diseases", "graft_harvest"]);
const SOURCE_HEADERS = [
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
const SOURCE_COLUMN_INDEX = {
  created_date: 0,
  patient_name: 1,
  patient_age: 2,
  sex: 3,
  consultant: 4,
  chronic_diseases: 5,
  diagnosis: 6,
  surgery_date: 7,
  side: 8,
  procedure: 9,
  anesthesia: 10,
  npo_status: 11,
  graft_harvest: 12,
  contact_number: 13,
  financial_coverage: 14,
  package_type: 15,
  referral_application: 16,
  implant: 17,
};
const METADATA_HEADERS = ["id", "chronic_disease_other", "graft_other", "created_by_id", "updated_date", "deleted_at"];
const METADATA_COLUMN_INDEX = Object.fromEntries(
  METADATA_HEADERS.map((header, index) => [header, SOURCE_HEADERS.length + index]),
);
const LAST_COLUMN_INDEX = SOURCE_HEADERS.length + METADATA_HEADERS.length;
let sheetsClientPromise;

function getSpreadsheetId() {
  const id = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEETS_SPREADSHEET_ID is not configured.");
  return id;
}

function getSheetRange(suffix) {
  const tab = (process.env.GOOGLE_SHEETS_TAB || "Form responses 1").replace(/'/g, "''");
  return `'${tab}'!${suffix}`;
}

async function loadCredentials() {
  const json = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  let credentials;

  if (json) {
    try {
      credentials = JSON.parse(json);
    } catch {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON must contain valid JSON.");
    }
  } else {
    const keyFile = resolve(
      process.cwd(),
      process.env.GOOGLE_APPLICATION_CREDENTIALS || "kistsx-d7699be2011d.json",
    );
    try {
      credentials = JSON.parse(await readFile(keyFile, "utf8"));
    } catch {
      throw new Error("Google service-account credentials are unavailable.");
    }
  }

  if (!credentials.client_email || !credentials.private_key) {
    throw new Error("Google service-account credentials are incomplete.");
  }

  return {
    ...credentials,
    private_key: credentials.private_key.replace(/\\n/g, "\n"),
  };
}

async function getSheetsClient() {
  sheetsClientPromise ??= loadCredentials().then((credentials) => {
    const auth = new google.auth.GoogleAuth({
      credentials,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    return google.sheets({ version: "v4", auth });
  });
  return sheetsClientPromise;
}

function columnName(index) {
  let name = "";
  let value = index;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function parseArray(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [String(value)];
  } catch {
    return String(value).split(",").map((item) => item.trim()).filter(Boolean);
  }
}

function dateFromSerial(value, dateOnly) {
  const milliseconds = Date.UTC(1899, 11, 30) + value * 24 * 60 * 60 * 1000;
  const date = new Date(dateOnly ? Math.floor(milliseconds / 86400000) * 86400000 : milliseconds);
  return dateOnly ? date.toISOString().slice(0, 10) : date.toISOString().replace(/Z$/, "");
}

function normalizeDate(value, dateOnly = false) {
  if (typeof value === "number") return dateFromSerial(value, dateOnly);
  const text = String(value ?? "").trim();
  if (dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  if (dateOnly) {
    const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (match) return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  }
  return text;
}

function fromRow(row, rowNumber) {
  const record = { _rowNumber: rowNumber };
  for (const [field, index] of Object.entries(SOURCE_COLUMN_INDEX)) {
    const value = row[index] ?? "";
    if (field === "created_date") record[field] = normalizeDate(value);
    else if (field === "surgery_date") record[field] = normalizeDate(value, true);
    else record[field] = ARRAY_COLUMNS.has(field) ? parseArray(value) : value;
  }
  for (const [field, index] of Object.entries(METADATA_COLUMN_INDEX)) {
    record[field] = row[index] ?? "";
  }
  return record;
}

function serializeCell(value) {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function toRow(record) {
  const row = Array(LAST_COLUMN_INDEX).fill("");
  for (const [field, index] of Object.entries(SOURCE_COLUMN_INDEX)) {
    row[index] = serializeCell(record[field]);
  }
  for (const [field, index] of Object.entries(METADATA_COLUMN_INDEX)) {
    row[index] = serializeCell(record[field]);
  }
  return row;
}

function hasSourceData(row) {
  return row.slice(0, SOURCE_HEADERS.length).some((value) => String(value ?? "").trim() !== "");
}

async function readSheet() {
  const sheets = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: getSheetRange(`A1:${columnName(LAST_COLUMN_INDEX)}`),
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
  });
  const values = response.data.values || [];

  if (values.length === 0 || !values[0].some((value) => String(value ?? "").trim())) {
    throw new Error(`Google Sheets tab "${process.env.GOOGLE_SHEETS_TAB || "Form responses 1"}" has no header row.`);
  }

  const headers = values[0].map((value) => String(value).trim());
  const headerMismatch = SOURCE_HEADERS.findIndex((header, index) => headers[index] !== header);
  if (headerMismatch !== -1) {
    const expected = SOURCE_HEADERS[headerMismatch];
    const actual = headers[headerMismatch] || "(blank)";
    throw new Error(`Google Sheets column ${columnName(headerMismatch + 1)} must be "${expected}", but is "${actual}".`);
  }

  const metadataHeaders = Array.from(
    { length: METADATA_HEADERS.length },
    (_, index) => headers[SOURCE_HEADERS.length + index] || "",
  );
  if (metadataHeaders.every((header) => !header)) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: getSheetRange(`${columnName(SOURCE_HEADERS.length + 1)}1:${columnName(LAST_COLUMN_INDEX)}1`),
      valueInputOption: "RAW",
      requestBody: { values: [METADATA_HEADERS] },
    });
  } else if (metadataHeaders.some((header, index) => header !== METADATA_HEADERS[index])) {
    throw new Error(
      `Google Sheets app metadata columns ${columnName(SOURCE_HEADERS.length + 1)}:${columnName(LAST_COLUMN_INDEX)} must be ${METADATA_HEADERS.join(", ")}.`,
    );
  }

  const rows = values
    .slice(1)
    .map((row, index) => ({ row, record: fromRow(row, index + 2) }))
    .filter(({ row }) => hasSourceData(row));
  const rowsNeedingId = rows.filter(({ record }) => !record.id);
  if (rowsNeedingId.length) {
    const updates = rowsNeedingId.map(({ record }) => {
      record.id = randomUUID();
      record.updated_date = record.created_date || new Date().toISOString();
      return {
        range: getSheetRange(`S${record._rowNumber}:X${record._rowNumber}`),
        values: [[
          record.id,
          record.chronic_disease_other,
          record.graft_other,
          record.created_by_id,
          record.updated_date,
          record.deleted_at,
        ]],
      };
    });
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      valueInputOption: "RAW",
      requestBody: { data: updates },
    });
  }

  return { sheets, spreadsheetId, rows: rows.map(({ record }) => record) };
}

function canViewCase(record, user) {
  return (
    user.role === "admin" ||
    user.can_view_all_cases === true ||
    (user.mapped_consultant_name && record.consultant === user.mapped_consultant_name) ||
    record.created_by_id === user.id
  );
}

function canEditCase(record, user) {
  return user.role === "admin" || record.created_by_id === user.id;
}

export async function listSheetCases(user) {
  const { rows } = await readSheet();
  return rows
    .filter((record) => record.id && !record.deleted_at && canViewCase(record, user))
    .map(({ _rowNumber, deleted_at, ...record }) => record)
    .sort((left, right) => String(left.surgery_date).localeCompare(String(right.surgery_date)));
}

export async function getSheetCase(id, user) {
  const { rows } = await readSheet();
  const record = rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  const { _rowNumber, deleted_at, ...result } = record;
  return result;
}

export async function createSheetCase(data, user) {
  const { sheets, spreadsheetId } = await readSheet();
  const now = new Date().toISOString();
  const record = {
    ...data,
    id: randomUUID(),
    created_by_id: user.id,
    created_date: now,
    updated_date: now,
  };
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: getSheetRange(`A:${columnName(LAST_COLUMN_INDEX)}`),
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [toRow(record)] },
  });
  return record;
}

export async function updateSheetCase(id, data, user) {
  const sheet = await readSheet();
  const record = sheet.rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to edit this case.");

  const updated = { ...record, ...data, id, updated_date: new Date().toISOString() };
  await sheet.sheets.spreadsheets.values.update({
    spreadsheetId: sheet.spreadsheetId,
    range: getSheetRange(`A${record._rowNumber}:${columnName(LAST_COLUMN_INDEX)}${record._rowNumber}`),
    valueInputOption: "RAW",
    requestBody: { values: [toRow(updated)] },
  });
  const { _rowNumber, deleted_at, ...result } = updated;
  return result;
}

export async function deleteSheetCase(id, user) {
  const sheet = await readSheet();
  const record = sheet.rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to delete this case.");

  await sheet.sheets.spreadsheets.values.update({
    spreadsheetId: sheet.spreadsheetId,
    range: getSheetRange(`X${record._rowNumber}:X${record._rowNumber}`),
    valueInputOption: "RAW",
    requestBody: { values: [[new Date().toISOString()]] },
  });
}
