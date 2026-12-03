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
const SOURCE_FIELD_HEADERS = {
  created_date: ["Timestamp"],
  patient_name: ["Name of the patient", "Name of patient"],
  patient_age: ["Age of the Patient"],
  sex: ["Sex"],
  consultant: ["Consultant in charge"],
  chronic_diseases: ["Any Chronic Diseases"],
  chronic_disease_other: [],
  diagnosis: ["Diagnosis"],
  surgery_date: ["Date of Surgery"],
  side: ["Side to be operated"],
  procedure: ["Procedure"],
  anesthesia: ["Type of Anesthesia"],
  npo_status: ["NPO status"],
  graft_harvest: ["Graft Harvest"],
  graft_other: ["Any specific Mention"],
  contact_number: ["Contact Number"],
  financial_coverage: ["Financial Coverage"],
  package_type: ["Package Type"],
  referral_application: ["Referral application"],
  implant: ["Implant"],
};
const REQUIRED_SOURCE_FIELDS = ["created_date", "patient_name", "consultant", "surgery_date", "procedure"];
const METADATA_HEADERS = ["id", "chronic_disease_other", "graft_other", "created_by_id", "updated_date", "deleted_at"];
const AKB_DEFAULT_SPREADSHEET_ID = "1nNcbIf7X9FjWCFY7c9y28ano47DPqm7bM51JZRZ-0lY";
const APP_DATA_HEADER = "app_data";
const READ_RANGE = "A1:AZ";
let sheetsClientPromise;

function getSpreadsheetConfig(user) {
  if (user.data_source === "akb") {
    return {
      dataSource: "akb",
      spreadsheetId: process.env.AKB_GOOGLE_SHEETS_SPREADSHEET_ID || AKB_DEFAULT_SPREADSHEET_ID,
      tab: process.env.AKB_GOOGLE_SHEETS_TAB || "Form Responses 1",
    };
  }
  if (user.data_source && user.data_source !== "kist") {
    throw new Error("The assigned Google Sheets data source is invalid.");
  }

  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("GOOGLE_SHEETS_SPREADSHEET_ID is not configured.");
  return {
    dataSource: "kist",
    spreadsheetId,
    tab: process.env.GOOGLE_SHEETS_TAB || "Form responses 1",
  };
}

function getSheetRange(tabName, suffix) {
  const tab = tabName.replace(/'/g, "''");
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

function normalizeHeader(value) {
  return String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function serializeCell(value) {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function parseAppData(value, rowNumber) {
  if (!value) return {};
  let parsed;
  try {
    parsed = JSON.parse(String(value));
  } catch {
    throw new Error(`Google Sheets app data is invalid on row ${rowNumber}.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`Google Sheets app data is invalid on row ${rowNumber}.`);
  }
  return parsed;
}

function createSheetLayout(headers) {
  const normalizedHeaders = headers.map(normalizeHeader);
  const sourceIndexes = Object.fromEntries(
    Object.entries(SOURCE_FIELD_HEADERS).map(([field, aliases]) => {
      const index = aliases.length
        ? normalizedHeaders.findIndex((header) => aliases.some((alias) => header === normalizeHeader(alias)))
        : -1;
      return [field, index === -1 ? null : index];
    }),
  );
  const missingRequired = REQUIRED_SOURCE_FIELDS.filter((field) => sourceIndexes[field] === null);
  if (missingRequired.length) {
    throw new Error(`Google Sheets is missing required columns: ${missingRequired.join(", ")}.`);
  }

  const metadataIndexes = Object.fromEntries(
    METADATA_HEADERS.map((header) => [header, normalizedHeaders.indexOf(normalizeHeader(header))]),
  );
  const needsAppData = Object.keys(SOURCE_FIELD_HEADERS).some(
    (field) => sourceIndexes[field] === null && metadataIndexes[field] === -1,
  );
  if (needsAppData) metadataIndexes[APP_DATA_HEADER] = normalizedHeaders.indexOf(normalizeHeader(APP_DATA_HEADER));

  const appDataFields = Object.keys(SOURCE_FIELD_HEADERS).filter(
    (field) => sourceIndexes[field] === null && metadataIndexes[field] === -1,
  );
  return { sourceIndexes, metadataIndexes, appDataFields, width: headers.length };
}

function fromRow(row, rowNumber, layout) {
  const record = { _rowNumber: rowNumber, _rawRow: row };
  const appDataIndex = layout.metadataIndexes[APP_DATA_HEADER];
  const appData = appDataIndex === undefined || appDataIndex < 0
    ? {}
    : parseAppData(row[appDataIndex], rowNumber);

  for (const field of Object.keys(SOURCE_FIELD_HEADERS)) {
    const sourceIndex = layout.sourceIndexes[field];
    const metadataIndex = layout.metadataIndexes[field];
    const value = sourceIndex !== null
      ? row[sourceIndex] ?? ""
      : metadataIndex !== undefined && metadataIndex >= 0
        ? row[metadataIndex] ?? ""
        : appData[field] ?? "";
    if (field === "created_date") record[field] = normalizeDate(value);
    else if (field === "surgery_date") record[field] = normalizeDate(value, true);
    else record[field] = ARRAY_COLUMNS.has(field) ? parseArray(value) : value;
  }
  for (const header of METADATA_HEADERS) {
    const index = layout.metadataIndexes[header];
    if (SOURCE_FIELD_HEADERS[header] && layout.sourceIndexes[header] !== null) continue;
    record[header] = index !== undefined && index >= 0 ? row[index] ?? "" : "";
  }
  layout.appDataFields.forEach((field) => {
    if (appData[field] !== undefined) record[field] = appData[field];
  });
  return record;
}

function toRow(record, layout, originalRow = []) {
  const row = Array.from({ length: layout.width }, (_, index) => originalRow[index] ?? "");
  for (const [field, index] of Object.entries(layout.sourceIndexes)) {
    if (index !== null) row[index] = serializeCell(record[field]);
  }
  for (const header of METADATA_HEADERS) {
    const index = layout.metadataIndexes[header];
    if (index === undefined || index < 0) continue;
    if (SOURCE_FIELD_HEADERS[header] && layout.sourceIndexes[header] !== null) continue;
    row[index] = serializeCell(record[header]);
  }
  const appDataIndex = layout.metadataIndexes[APP_DATA_HEADER];
  if (appDataIndex !== undefined && appDataIndex >= 0) {
    const appData = Object.fromEntries(layout.appDataFields.map((field) => [field, record[field] ?? ""]));
    row[appDataIndex] = JSON.stringify(appData);
  }
  return row;
}

function hasSourceData(row, layout) {
  return Object.values(layout.sourceIndexes).some(
    (index) => index !== null && String(row[index] ?? "").trim() !== "",
  );
}

async function readSheet(user) {
  const sheets = await getSheetsClient();
  const { spreadsheetId, tab, dataSource } = getSpreadsheetConfig(user);
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: getSheetRange(tab, READ_RANGE),
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
  });
  const values = response.data.values || [];

  if (values.length === 0 || !values[0].some((value) => String(value ?? "").trim())) {
    throw new Error(`Google Sheets tab "${tab}" has no header row.`);
  }

  const headers = values[0].map((value) => String(value ?? "").trim());
  let layout = createSheetLayout(headers);
  const missingMetadata = METADATA_HEADERS.filter((header) => layout.metadataIndexes[header] < 0);
  if (layout.appDataFields.length && layout.metadataIndexes[APP_DATA_HEADER] < 0) {
    missingMetadata.push(APP_DATA_HEADER);
  }
  if (missingMetadata.length) {
    const firstNewColumn = headers.length;
    const finalColumn = firstNewColumn + missingMetadata.length;
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: getSheetRange(tab, `${columnName(firstNewColumn + 1)}1:${columnName(finalColumn)}1`),
      valueInputOption: "RAW",
      requestBody: { values: [missingMetadata] },
    });
    headers.push(...missingMetadata);
    layout = createSheetLayout(headers);
  }
  layout.width = Math.max(headers.length, ...Object.values(layout.sourceIndexes).filter((index) => index !== null).map((index) => index + 1), ...Object.values(layout.metadataIndexes).filter((index) => index >= 0).map((index) => index + 1));

  const rows = values
    .slice(1)
    .map((row, index) => ({ row, record: fromRow(row, index + 2, layout) }))
    .filter(({ row }) => hasSourceData(row, layout));
  const rowsNeedingId = rows.filter(({ record }) => !record.id);
  if (rowsNeedingId.length) {
    const updates = rowsNeedingId.map(({ record }) => {
      record.id = randomUUID();
      record.updated_date = record.created_date || new Date().toISOString();
      return {
        range: getSheetRange(tab, `A${record._rowNumber}:${columnName(layout.width)}${record._rowNumber}`),
        values: [toRow(record, layout, record._rawRow)],
      };
    });
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      valueInputOption: "RAW",
      requestBody: { data: updates },
    });
  }

  return { sheets, spreadsheetId, tab, dataSource, layout, rows: rows.map(({ record }) => record) };
}

function normalizeText(value) {
  return String(value ?? "").trim().toLocaleUpperCase();
}

function canViewCase(record, user) {
  return (
    user.role === "admin" ||
    user.can_view_all_cases === true ||
    (user.mapped_consultant_name && normalizeText(record.consultant) === normalizeText(user.mapped_consultant_name)) ||
    record.created_by_id === user.id
  );
}

function canEditCase(record, user) {
  return user.role === "admin" || record.created_by_id === user.id;
}

export async function listSheetCases(user) {
  const { rows } = await readSheet(user);
  return rows
    .filter((record) => record.id && !record.deleted_at && canViewCase(record, user))
    .map(({ _rowNumber, _rawRow, deleted_at, ...record }) => record)
    .sort((left, right) => String(left.surgery_date).localeCompare(String(right.surgery_date)));
}

export async function getSheetCase(id, user) {
  const { rows } = await readSheet(user);
  const record = rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  const { _rowNumber, _rawRow, deleted_at, ...result } = record;
  return result;
}

export async function createSheetCase(data, user) {
  const { sheets, spreadsheetId, tab, layout } = await readSheet(user);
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
    range: getSheetRange(tab, `A:${columnName(layout.width)}`),
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [toRow(record, layout)] },
  });
  return record;
}

export async function updateSheetCase(id, data, user) {
  const sheet = await readSheet(user);
  const record = sheet.rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to edit this case.");

  const updated = { ...record, ...data, id, updated_date: new Date().toISOString() };
  await sheet.sheets.spreadsheets.values.update({
    spreadsheetId: sheet.spreadsheetId,
    range: getSheetRange(sheet.tab, `A${record._rowNumber}:${columnName(sheet.layout.width)}${record._rowNumber}`),
    valueInputOption: "RAW",
    requestBody: { values: [toRow(updated, sheet.layout, record._rawRow)] },
  });
  const { _rowNumber, _rawRow, deleted_at, ...result } = updated;
  return result;
}

export async function deleteSheetCase(id, user) {
  const sheet = await readSheet(user);
  const record = sheet.rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to delete this case.");

  await sheet.sheets.spreadsheets.values.update({
    spreadsheetId: sheet.spreadsheetId,
    range: getSheetRange(
      sheet.tab,
      `${columnName(sheet.layout.metadataIndexes.deleted_at + 1)}${record._rowNumber}:${columnName(sheet.layout.metadataIndexes.deleted_at + 1)}${record._rowNumber}`,
    ),
    valueInputOption: "RAW",
    requestBody: { values: [[new Date().toISOString()]] },
  });
}
