"use client";

import { Download } from "lucide-react";

export function ExportButton({ csv, filename }: { csv: string; filename: string }) {
  function download() {
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button onClick={download} className="btn-primary btn-sm"><Download className="h-4 w-4" /> Export CSV</button>
  );
}
