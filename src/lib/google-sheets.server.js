import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { google } from "googleapis";
import { getSupabaseUserClient } from "@/lib/supabase.server";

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
const SOURCE_FIELD_COLUMNS = {
  kist: {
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
  },
  akb: {
    created_date: 0,
    patient_name: 1,
    sex: 3,
    diagnosis: 4,
    surgery_date: 5,
    side: 6,
    procedure: 7,
    contact_number: 8,
    graft_other: 9,
    consultant: 10,
    patient_age: 11,
    graft_harvest: 12,
    anesthesia: 13,
    chronic_diseases: 14,
    npo_status: 15,
  },
};
const REQUIRED_SOURCE_FIELDS = ["created_date", "patient_name", "consultant", "surgery_date", "procedure"];
const SOURCE_COLUMN_COUNTS = { kist: 18, akb: 16 };
const METADATA_HEADERS = ["id", "chronic_disease_other", "graft_other", "created_by_id", "updated_date", "deleted_at"];
const AKB_DEFAULT_SPREADSHEET_ID = "1nNcbIf7X9FjWCFY7c9y28ano47DPqm7bM51JZRZ-0lY";
const APP_DATA_HEADER = "app_data";
const READ_RANGE = "A1:AZ";
const AKB_READ_RANGE = "A1:P";
let sheetsClientPromise;

function assertSourceAccess(user, dataSource) {
  const allowed = Array.isArray(user.data_sources) ? user.data_sources : [];
  if (!allowed.includes(dataSource)) {
    throw new Error("You do not have access to that data source.");
  }
}

function getSpreadsheetConfig(dataSource) {
  if (dataSource === "akb") {
    return {
      dataSource: "akb",
      spreadsheetId: process.env.AKB_GOOGLE_SHEETS_SPREADSHEET_ID || AKB_DEFAULT_SPREADSHEET_ID,
      tab: process.env.AKB_GOOGLE_SHEETS_TAB || "Form Responses 1",
    };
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

function createSheetLayout(headers, dataSource) {
  const normalizedHeaders = headers.map(normalizeHeader);
  if (headers.length < SOURCE_COLUMN_COUNTS[dataSource]) {
    throw new Error(`The ${dataSource.toUpperCase()} sheet must include columns A:${columnName(SOURCE_COLUMN_COUNTS[dataSource])}.`);
  }
  const fieldColumns = SOURCE_FIELD_COLUMNS[dataSource];
  const sourceIndexes = Object.fromEntries(
    Object.keys(SOURCE_FIELD_COLUMNS.kist).map((field) => [
      field,
      Object.prototype.hasOwnProperty.call(fieldColumns, field) ? fieldColumns[field] : null,
    ]),
  );
  const missingRequired = REQUIRED_SOURCE_FIELDS.filter((field) => sourceIndexes[field] === null);
  if (missingRequired.length) {
    throw new Error(`Google Sheets is missing required columns: ${missingRequired.join(", ")}.`);
  }

  const metadataIndexes = Object.fromEntries(
    METADATA_HEADERS.map((header) => [header, normalizedHeaders.indexOf(normalizeHeader(header))]),
  );
  const needsAppData = Object.keys(SOURCE_FIELD_COLUMNS.kist).some(
    (field) => sourceIndexes[field] === null && metadataIndexes[field] === -1,
  );
  if (needsAppData) metadataIndexes[APP_DATA_HEADER] = normalizedHeaders.indexOf(normalizeHeader(APP_DATA_HEADER));

  const appDataFields = Object.keys(SOURCE_FIELD_COLUMNS.kist).filter(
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

  for (const field of Object.keys(SOURCE_FIELD_COLUMNS.kist)) {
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
    if (Object.prototype.hasOwnProperty.call(SOURCE_FIELD_COLUMNS.kist, header) && layout.sourceIndexes[header] !== null) continue;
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
    if (
      Object.prototype.hasOwnProperty.call(SOURCE_FIELD_COLUMNS.kist, header)
      && layout.sourceIndexes[header] !== null
    ) continue;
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

function fingerprintRow(row, layout) {
  const fields = Object.entries(layout.sourceIndexes).map(([field, index]) => [
    field,
    index === null ? "" : row[index] ?? "",
  ]);
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

function stableUUID(value) {
  const bytes = createHash("sha256").update(value).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function loadAkbMetadata(accessToken) {
  const { data, error } = await getSupabaseUserClient(accessToken)
    .from("sheet_case_metadata")
    .select("id, row_number, row_fingerprint, consultant, created_by_id, updated_date, deleted_at, app_data")
    .eq("data_source", "akb");
  if (error) throw new Error("Could not load AKB case metadata.");
  return new Map((data || []).map((metadata) => [metadata.row_number, metadata]));
}

async function saveAkbMetadata(record, rowNumber, rowFingerprint, layout, accessToken) {
  const appData = Object.fromEntries(
    layout.appDataFields.map((field) => [field, record[field] ?? ""]),
  );
  const { error } = await getSupabaseUserClient(accessToken)
    .from("sheet_case_metadata")
    .upsert({
      id: record.id,
      data_source: "akb",
      row_number: rowNumber,
      row_fingerprint: rowFingerprint,
      consultant: String(record.consultant ?? ""),
      created_by_id: record.created_by_id || null,
      updated_date: record.updated_date || null,
      deleted_at: record.deleted_at || null,
      app_data: appData,
    }, { onConflict: "data_source,row_number" });
  if (error) throw new Error("Could not save AKB case metadata.");
}

function appendedRowNumber(response) {
  const range = String(response.data.updates?.updatedRange || "");
  const match = range.match(/![A-Z]+(\d+)(?::|$)/);
  if (!match) throw new Error("Google Sheets did not return the appended row number.");
  return Number(match[1]);
}

async function readSheet(dataSource, user, accessToken) {
  assertSourceAccess(user, dataSource);
  const sheets = await getSheetsClient();
  const { spreadsheetId, tab } = getSpreadsheetConfig(dataSource);
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: getSheetRange(tab, dataSource === "akb" ? AKB_READ_RANGE : READ_RANGE),
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
  });
  const values = response.data.values || [];

  if (values.length === 0 || !values[0].some((value) => String(value ?? "").trim())) {
    throw new Error(`Google Sheets tab "${tab}" has no header row.`);
  }

  const headers = values[0].map((value) => String(value ?? "").trim());
  let layout = createSheetLayout(headers, dataSource);
  if (dataSource === "akb") {
    layout.metadataIndexes = Object.fromEntries(METADATA_HEADERS.map((header) => [header, -1]));
    layout.metadataIndexes[APP_DATA_HEADER] = -1;
    layout.appDataFields = Object.keys(SOURCE_FIELD_COLUMNS.kist).filter((field) => layout.sourceIndexes[field] === null);
    layout.width = headers.length;
    const metadataByRow = await loadAkbMetadata(accessToken);
    const rows = values
      .slice(1)
      .map((row, index) => {
        const rowNumber = index + 2;
        const record = fromRow(row, rowNumber, layout);
        const rowFingerprint = fingerprintRow(row, layout);
        const saved = metadataByRow.get(rowNumber);
        const metadata = saved?.row_fingerprint === rowFingerprint ? saved : null;
        const appData = metadata?.app_data || {};
        for (const field of layout.appDataFields) {
          if (appData[field] !== undefined) record[field] = appData[field];
        }
        record.id = metadata?.id || stableUUID(`akb:${rowNumber}:${rowFingerprint}`);
        record.created_by_id = metadata?.created_by_id || "";
        record.updated_date = metadata?.updated_date || record.created_date;
        record.deleted_at = metadata?.deleted_at || "";
        record._rowFingerprint = rowFingerprint;
        return record;
      })
      .filter((record) => hasSourceData(record._rawRow, layout));
    return { sheets, spreadsheetId, tab, dataSource, layout, rows };
  }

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
    layout = createSheetLayout(headers, dataSource);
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

export async function listSheetCases(dataSource, user, accessToken) {
  const { rows } = await readSheet(dataSource, user, accessToken);
  return rows
    .filter((record) => record.id && !record.deleted_at && canViewCase(record, user))
    .map(({ _rowNumber, _rawRow, _rowFingerprint, deleted_at, ...record }) => record)
    .sort((left, right) => String(left.surgery_date).localeCompare(String(right.surgery_date)));
}

export async function listSheetConsultants(dataSource, user) {
  if (user.role !== "admin") throw new Error("Administrator access is required.");
  if (dataSource !== "akb") throw new Error("Consultant options are only available for AKB Center.");
  const sheets = await getSheetsClient();
  const { spreadsheetId, tab } = getSpreadsheetConfig(dataSource);
  const consultantColumn = columnName(SOURCE_FIELD_COLUMNS[dataSource].consultant + 1);
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: getSheetRange(tab, `${consultantColumn}2:${consultantColumn}`),
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  return [...new Set((response.data.values || [])
    .map(([value]) => String(value ?? "").trim())
    .filter(Boolean))]
    .sort((left, right) => left.localeCompare(right));
}

export async function getSheetCase(id, dataSource, user, accessToken) {
  const { rows } = await readSheet(dataSource, user, accessToken);
  const record = rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  const { _rowNumber, _rawRow, _rowFingerprint, deleted_at, ...result } = record;
  return result;
}

export async function createSheetCase(data, dataSource, user, accessToken) {
  const sheet = await readSheet(dataSource, user, accessToken);
  const { sheets, spreadsheetId, tab, layout } = sheet;
  const now = new Date().toISOString();
  const record = {
    ...data,
    id: randomUUID(),
    created_by_id: user.id,
    created_date: now,
    updated_date: now,
  };
  const appendResponse = await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: getSheetRange(tab, `A:${columnName(layout.width)}`),
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [toRow(record, layout)] },
  });
  if (sheet.dataSource === "akb") {
    const rowNumber = appendedRowNumber(appendResponse);
    const row = toRow(record, layout);
    await saveAkbMetadata(record, rowNumber, fingerprintRow(row, layout), layout, accessToken);
  }
  return record;
}

export async function updateSheetCase(id, data, dataSource, user, accessToken) {
  const sheet = await readSheet(dataSource, user, accessToken);
  const record = sheet.rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to edit this case.");

  const updated = { ...record, ...data, id, updated_date: new Date().toISOString() };
  const updatedRow = toRow(updated, sheet.layout, record._rawRow);
  await sheet.sheets.spreadsheets.values.update({
    spreadsheetId: sheet.spreadsheetId,
    range: getSheetRange(sheet.tab, `A${record._rowNumber}:${columnName(sheet.layout.width)}${record._rowNumber}`),
    valueInputOption: "RAW",
    requestBody: { values: [updatedRow] },
  });
  if (sheet.dataSource === "akb") {
    await saveAkbMetadata(updated, record._rowNumber, fingerprintRow(updatedRow, sheet.layout), sheet.layout, accessToken);
  }
  const { _rowNumber, _rawRow, deleted_at, ...result } = updated;
  return result;
}

export async function deleteSheetCase(id, dataSource, user, accessToken) {
  const sheet = await readSheet(dataSource, user, accessToken);
  const record = sheet.rows.find((item) => item.id === id && !item.deleted_at);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to delete this case.");

  const deletedAt = new Date().toISOString();
  if (sheet.dataSource === "akb") {
    await saveAkbMetadata(
      { ...record, deleted_at: deletedAt, updated_date: deletedAt },
      record._rowNumber,
      record._rowFingerprint,
      sheet.layout,
      accessToken,
    );
  } else {
    await sheet.sheets.spreadsheets.values.update({
      spreadsheetId: sheet.spreadsheetId,
      range: getSheetRange(
        sheet.tab,
        `${columnName(sheet.layout.metadataIndexes.deleted_at + 1)}${record._rowNumber}:${columnName(sheet.layout.metadataIndexes.deleted_at + 1)}${record._rowNumber}`,
      ),
      valueInputOption: "RAW",
      requestBody: { values: [[deletedAt]] },
    });
  }
}
