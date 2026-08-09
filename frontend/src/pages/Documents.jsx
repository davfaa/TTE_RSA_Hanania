import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Select, Spinner, EmptyState, ErrorState, StatusBadge } from "../lib/ui";
import { useAuth } from "../lib/auth";
import { PenLine, Search, ChevronLeft, ChevronRight, FileText } from "lucide-react";

const STATUSES = ["DRAFT", "MENUNGGU_REVIEW", "MENUNGGU_TTD", "DITANDATANGANI", "DIREVISI", "DITOLAK", "FINAL", "DIARSIPKAN"];

export default function Documents({ archived = false, title = "Daftar Dokumen" }) {
  const { can } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState(sp.get("q") || "");
  const [status, setStatus] = useState(sp.get("status") || "");
  const [type, setType] = useState("");
  const [types, setTypes] = useState([]);
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setErr(""); setData(null);
    try {
      const { data } = await api.get("/documents", { params: { q, status, type, page, page_size: 12, archived: archived ? "true" : "false" } });
      setData(data);
    } catch (e) { setErr(apiError(e)); }
  }, [q, status, type, page, archived]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { api.get("/document-types").then(({ data }) => setTypes(data)).catch(() => {}); }, []);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div>
      <PageHeader title={title} desc="Kelola seluruh dokumen dan surat klinik."
        actions={!archived && can("CREATE_DOCUMENT") && <Button onClick={() => nav("/generator")} data-testid="new-doc"><PenLine size={16} /> Buat Surat</Button>} />

      <Card className="p-4 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2 relative">
            <Search size={16} className="absolute left-3 top-3.5 text-[#94A3B8]" />
            <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Cari judul / nomor / perihal..."
              data-testid="doc-search" className="w-full rounded-md border border-[#E2E8F0] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} data-testid="doc-filter-status">
            <option value="">Semua Status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
          <Select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} data-testid="doc-filter-type">
            <option value="">Semua Jenis</option>
            {types.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
          </Select>
        </div>
      </Card>

      {err ? <ErrorState message={err} onRetry={load} /> : !data ? <Spinner /> :
        data.items.length === 0 ? (
          <Card><EmptyState title="Belum ada dokumen" desc="Buat surat baru atau ubah filter pencarian."
            action={!archived && can("CREATE_DOCUMENT") && <Button onClick={() => nav("/generator")}><PenLine size={16} /> Buat Surat</Button>} /></Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAFC] text-[#475569]">
                  <tr>
                    {["Nomor", "Judul", "Jenis", "Tanggal", "Status", ""].map((h) => (
                      <th key={h} className="text-left font-semibold px-4 py-3 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {data.items.map((d) => (
                    <tr key={d.id} onClick={() => nav(`/documents/${d.id}`)} className="hover:bg-[#F8FAFC] cursor-pointer" data-testid={`doc-row-${d.id}`}>
                      <td className="px-4 py-3 font-mono text-xs text-primary whitespace-nowrap">{d.document_number || "—"}</td>
                      <td className="px-4 py-3 font-medium text-navy">{d.title}</td>
                      <td className="px-4 py-3 text-[#64748B] whitespace-nowrap">{d.type}</td>
                      <td className="px-4 py-3 text-[#64748B] whitespace-nowrap">{new Date(d.date).toLocaleDateString("id-ID")}</td>
                      <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                      <td className="px-4 py-3 text-right"><FileText size={16} className="text-[#CBD5E1] inline" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#E2E8F0] text-sm">
              <span className="text-[#64748B]">Total {data.total} dokumen</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} data-testid="page-prev"><ChevronLeft size={15} /></Button>
                <span className="text-[#475569]">Hal {page} / {totalPages}</span>
                <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} data-testid="page-next"><ChevronRight size={15} /></Button>
              </div>
            </div>
          </Card>
        )}
    </div>
  );
}
