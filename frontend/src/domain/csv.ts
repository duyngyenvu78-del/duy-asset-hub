export function downloadCsv(filename: string, rows: unknown[][]) {
  const text = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  // BOM để Excel đọc đúng tiếng Việt.
  const url = URL.createObjectURL(new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Đọc CSV có ngoặc kép (kể cả xuống dòng trong ô); Excel tiếng Việt có thể lưu bằng dấu ";". */
export function parseCsv(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, "");
  const head = text.split(/\r?\n/, 1)[0];
  const sep = head.split(";").length > head.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  const push = () => {
    row.push(cur.trim());
    cur = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cur += ch;
      else if (text[i + 1] === '"') (cur += '"'), i++;
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) push();
    else if (ch === "\n") {
      push();
      rows.push(row);
      row = [];
    } else if (ch !== "\r") cur += ch;
  }
  push();
  rows.push(row);
  return rows.filter((r) => r.some(Boolean));
}

// Excel hay đổi ngày sang dd/mm/yyyy khi lưu lại CSV.
export function toIsoDate(raw: string): string | undefined {
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : undefined;
}
