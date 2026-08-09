import React, { useEffect, useState } from "react";
import api from "../lib/api";
import { Spinner, ErrorState, Button } from "../lib/ui";
import { Download } from "lucide-react";

export default function PdfPreview({ documentId, height = 620 }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let obj;
    (async () => {
      setErr("");
      try {
        const res = await api.get(`/documents/${documentId}/pdf`, { responseType: "blob" });
        obj = URL.createObjectURL(res.data);
        setUrl(obj);
      } catch { setErr("Gagal memuat pratinjau PDF"); }
    })();
    return () => obj && URL.revokeObjectURL(obj);
  }, [documentId]);

  if (err) return <ErrorState message={err} />;
  if (!url) return <Spinner label="Menyiapkan PDF..." />;
  return (
    <div>
      <div className="flex justify-end mb-2">
        <a href={url} download={`${documentId}.pdf`} data-testid="pdf-download">
          <Button variant="outline" size="sm"><Download size={15} /> Unduh PDF</Button>
        </a>
      </div>
      <iframe title="PDF" src={url} className="w-full rounded-lg border border-[#E2E8F0] bg-white" style={{ height }} data-testid="pdf-iframe" />
    </div>
  );
}
