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
let sheetsClientPromise;

function getSpreadsheetId() {
  const id = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEETS_SPREADSHEET_ID is not configured.");
  return id;
}

function getSheetRange(suffix) {
  const tab = (process.env.GOOGLE_SHEETS_TAB || "Cases").replace(/'/g, "''");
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

function fromRow(headers, row, rowNumber) {
  const record = { _rowNumber: rowNumber };
  headers.forEach((header, index) => {
    const value = row[index] ?? "";
    record[header] = ARRAY_COLUMNS.has(header) ? parseArray(value) : value;
  });
  return record;
}

function toRow(headers, record) {
  return headers.map((header) => {
    const value = record[header];
    if (value === undefined || value === null) return "";
    return Array.isArray(value) ? JSON.stringify(value) : String(value);
  });
}

async function readSheet() {
  const sheets = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: getSheetRange("A1:AZ"),
  });
  const values = response.data.values || [];

  if (values.length === 0 || !values[0].some((value) => String(value).trim())) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: getSheetRange(`A1:${columnName(CASE_COLUMNS.length)}1`),
      valueInputOption: "RAW",
      requestBody: { values: [CASE_COLUMNS] },
    });
    return { sheets, spreadsheetId, headers: CASE_COLUMNS, rows: [] };
  }

  const headers = values[0].map((value) => String(value).trim());
  const missing = CASE_COLUMNS.filter((column) => !headers.includes(column));
  if (missing.length) {
    throw new Error(`Google Sheets tab is missing required columns: ${missing.join(", ")}.`);
  }

  const rows = values.slice(1).map((row, index) => fromRow(headers, row, index + 2));
  return { sheets, spreadsheetId, headers, rows };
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
    .filter((record) => record.id && canViewCase(record, user))
    .map(({ _rowNumber, ...record }) => record)
    .sort((left, right) => String(left.surgery_date).localeCompare(String(right.surgery_date)));
}

export async function getSheetCase(id, user) {
  const { rows } = await readSheet();
  const record = rows.find((item) => item.id === id);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  const { _rowNumber, ...result } = record;
  return result;
}

export async function createSheetCase(data, user) {
  const { sheets, spreadsheetId, headers } = await readSheet();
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
    range: getSheetRange(`A:${columnName(headers.length)}`),
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [toRow(headers, record)] },
  });
  return record;
}

export async function updateSheetCase(id, data, user) {
  const sheet = await readSheet();
  const record = sheet.rows.find((item) => item.id === id);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to edit this case.");

  const updated = { ...record, ...data, id, updated_date: new Date().toISOString() };
  const lastColumn = columnName(sheet.headers.length);
  await sheet.sheets.spreadsheets.values.update({
    spreadsheetId: sheet.spreadsheetId,
    range: getSheetRange(`A${record._rowNumber}:${lastColumn}${record._rowNumber}`),
    valueInputOption: "RAW",
    requestBody: { values: [toRow(sheet.headers, updated)] },
  });
  const { _rowNumber, ...result } = updated;
  return result;
}

export async function deleteSheetCase(id, user) {
  const sheet = await readSheet();
  const record = sheet.rows.find((item) => item.id === id);
  if (!record || !canViewCase(record, user)) throw new Error("Case not found.");
  if (!canEditCase(record, user)) throw new Error("You do not have permission to delete this case.");

  const sheetMetadata = await sheet.sheets.spreadsheets.get({
    spreadsheetId: sheet.spreadsheetId,
    fields: "sheets(properties(sheetId,title))",
  });
  const title = process.env.GOOGLE_SHEETS_TAB || "Cases";
  const sheetId = sheetMetadata.data.sheets?.find((item) => item.properties?.title === title)?.properties?.sheetId;
  if (sheetId === undefined) throw new Error(`Google Sheets tab "${title}" was not found.`);

  await sheet.sheets.spreadsheets.batchUpdate({
    spreadsheetId: sheet.spreadsheetId,
    requestBody: {
      requests: [{
        deleteDimension: {
          range: {
            sheetId,
            dimension: "ROWS",
            startIndex: record._rowNumber - 1,
            endIndex: record._rowNumber,
          },
        },
      }],
    },
  });
}
