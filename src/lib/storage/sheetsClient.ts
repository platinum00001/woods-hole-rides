import { getGoogleAccessToken } from "@/lib/googleAuth";

export interface SheetsClient {
  getSheetTitles(): Promise<string[]>;
  addSheet(title: string): Promise<void>;
  readRows(sheet: string): Promise<string[][]>;
  writeRows(sheet: string, rows: string[][]): Promise<void>;
  appendRows(sheet: string, rows: string[][]): Promise<void>;
  /** `sheetRowNumber` is 1-based, matching the spreadsheet UI. */
  updateRow(sheet: string, sheetRowNumber: number, row: string[]): Promise<void>;
}

export class SheetsApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SheetsApiError";
  }
}

function columnLetter(count: number): string {
  let remaining = count;
  let letters = "";
  while (remaining > 0) {
    const index = (remaining - 1) % 26;
    letters = String.fromCharCode(65 + index) + letters;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return letters || "A";
}

export class HttpSheetsClient implements SheetsClient {
  constructor(
    private readonly spreadsheetId: string,
    private readonly email: string,
    private readonly privateKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async getSheetTitles(): Promise<string[]> {
    const body = await this.request<{ sheets?: Array<{ properties?: { title?: string } }> }>(
      `/spreadsheets/${this.spreadsheetId}?fields=sheets.properties.title`,
    );
    return (body.sheets ?? []).map((sheet) => sheet.properties?.title ?? "").filter(Boolean);
  }

  async addSheet(title: string): Promise<void> {
    await this.request(`/spreadsheets/${this.spreadsheetId}:batchUpdate`, {
      method: "POST",
      body: { requests: [{ addSheet: { properties: { title } } }] },
    });
  }

  async readRows(sheet: string): Promise<string[][]> {
    const body = await this.request<{ values?: string[][] }>(
      `/spreadsheets/${this.spreadsheetId}/values/${encodeURIComponent(sheet)}`,
    );
    return (body.values ?? []).map((row) => row.map((cell) => String(cell ?? "")));
  }

  async writeRows(sheet: string, rows: string[][]): Promise<void> {
    await this.request(`/spreadsheets/${this.spreadsheetId}/values/${encodeURIComponent(sheet)}:clear`, {
      method: "POST",
      body: {},
    });
    if (rows.length === 0) return;
    await this.putValues(`${sheet}!A1`, rows);
  }

  async appendRows(sheet: string, rows: string[][]): Promise<void> {
    if (rows.length === 0) return;
    const range = encodeURIComponent(`${sheet}!A1`);
    await this.request(
      `/spreadsheets/${this.spreadsheetId}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: "POST", body: { values: rows } },
    );
  }

  async updateRow(sheet: string, sheetRowNumber: number, row: string[]): Promise<void> {
    const end = columnLetter(Math.max(row.length, 1));
    await this.putValues(`${sheet}!A${sheetRowNumber}:${end}${sheetRowNumber}`, [row]);
  }

  private async putValues(range: string, values: string[][]): Promise<void> {
    await this.request(
      `/spreadsheets/${this.spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      { method: "PUT", body: { range, majorDimension: "ROWS", values } },
    );
  }

  private async request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const token = await getGoogleAccessToken(this.email, this.privateKey, this.fetchImpl);
    const response = await this.fetchImpl(`https://sheets.googleapis.com/v4${path}`, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const text = await response.text();
    const parsed = text ? (JSON.parse(text) as T & { error?: { message?: string } }) : ({} as T);
    if (!response.ok) {
      const message =
        (parsed as { error?: { message?: string } }).error?.message ??
        `Google Sheets request failed (${response.status}).`;
      throw new SheetsApiError(message, response.status);
    }
    return parsed;
  }
}
