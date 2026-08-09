import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Spinner, EmptyState, ErrorState, StatusBadge, Button } from "../lib/ui";
import { CheckSquare, PenTool, ArrowRight } from "lucide-react";

export default function ApprovalSigning() {
  const nav = useNavigate();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const load = async () => {
    setErr("");
    try {
      const { data } = await api.get("/documents", { params: { status: "MENUNGGU_TTD", page_size: 50 } });
      setItems(data.items);
    } catch (e) { setErr(apiError(e)); }
  };
  useEffect(() => { load(); }, []);

  return (
    <div>
      <PageHeader title="Approval & Signing" desc="Dokumen yang menunggu persetujuan dan tanda tangan digital." />
      {err ? <ErrorState message={err} onRetry={load} /> : !items ? <Spinner /> :
        items.length === 0 ? <Card><EmptyState title="Tidak ada dokumen menunggu" desc="Semua dokumen sudah diproses." icon={CheckSquare} /></Card> : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 stagger">
            {items.map((d) => (
              <Card key={d.id} className="p-5 hover:-translate-y-0.5 hover:shadow-floating transition-transform duration-200">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-[#FFFBEB] flex items-center justify-center"><PenTool size={20} className="text-[#F59E0B]" /></div>
                  <StatusBadge status={d.status} />
                </div>
                <h3 className="font-heading font-semibold text-navy">{d.title}</h3>
                <p className="text-xs text-[#94A3B8] font-mono mt-0.5">{d.document_number || "Belum bernomor"} · {d.type}</p>
                <div className="mt-3">
                  {(d.signers || []).length > 0 && (
                    <div className="text-xs text-[#64748B] mb-3">Penanda tangan: {d.signers.map((s) => s.name).join(", ")}</div>
                  )}
                </div>
                <Button className="w-full" onClick={() => nav(`/documents/${d.id}`)} data-testid={`approve-open-${d.id}`}>
                  Proses Dokumen <ArrowRight size={16} />
                </Button>
              </Card>
            ))}
          </div>
        )}
    </div>
  );
}
