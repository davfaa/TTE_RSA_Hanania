import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Select, Input, Modal, Spinner, useToast, EmptyState } from "../lib/ui";
import { BarChart3, FileText, Plus, Eye } from "lucide-react";

export default function Reports() {
  const toast = useToast();
  const [types, setTypes] = useState([]);
  const [reports, setReports] = useState(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ report_type: "", year: new Date().getFullYear(), document_type: "", data: {} });
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(null);

  const load = async () => { const { data } = await api.get("/reports"); setReports(data); };
  useEffect(() => {
    api.get("/reports/types").then(({ data }) => { setTypes(data); setForm((f) => ({ ...f, report_type: data[0] })); });
    load();
  }, []);

  const puskesmas = form.report_type === "Laporan Puskesmas";

  const generate = async () => {
    setBusy(true);
    try { const { data } = await api.post("/reports/generate", form); toast.success("Laporan dibuat"); setOpen(false); load(); }
    catch (e) { toast.error(apiError(e)); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader title="Laporan" desc="Laporan internal klinik. Tidak dikirim otomatis ke sistem pemerintah."
        actions={<Button onClick={() => setOpen(true)} data-testid="new-report"><Plus size={16} /> Buat Laporan</Button>} />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {types.slice(0, 8).map((t) => (
          <button key={t} onClick={() => { setForm((f) => ({ ...f, report_type: t })); setOpen(true); }} data-testid={`report-type-${t}`}
            className="text-left bg-white border border-[#E2E8F0] rounded-xl shadow-card p-4 hover:border-primary transition-colors">
            <div className="w-9 h-9 rounded-lg bg-primary-light flex items-center justify-center mb-2"><BarChart3 size={18} className="text-primary" /></div>
            <div className="text-sm font-medium text-navy">{t}</div>
          </button>
        ))}
      </div>

      <Card className="p-5">
        <h3 className="font-heading font-semibold text-navy mb-4">Laporan Tersimpan</h3>
        {!reports ? <Spinner /> : reports.length === 0 ? <EmptyState title="Belum ada laporan" icon={FileText} /> : (
          <div className="divide-y divide-[#F1F5F9]">
            {reports.map((r) => (
              <div key={r.id} className="flex items-center gap-3 py-3">
                <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center"><FileText size={16} className="text-accent" /></div>
                <div className="flex-1"><div className="font-medium text-navy">{r.report_type}</div>
                  <div className="text-xs text-[#94A3B8]">{r.year || ""} · dibuat {r.generated_by} · {new Date(r.created_at).toLocaleString("id-ID")}</div></div>
                <div className="hidden sm:flex gap-3 text-xs text-[#64748B]">
                  <span>Total <b className="text-navy">{r.summary?.total ?? 0}</b></span>
                  <span>Selesai <b className="text-[#16A34A]">{r.summary?.selesai ?? 0}</b></span>
                  <span>Menunggu <b className="text-[#F59E0B]">{r.summary?.menunggu ?? 0}</b></span>
                </div>
                <Button variant="outline" size="sm" onClick={() => setView(r)} data-testid={`view-report-${r.id}`}><Eye size={14} /> Lihat</Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Buat Laporan" size={puskesmas ? "lg" : "md"}
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button><Button onClick={generate} loading={busy} data-testid="generate-report">Generate</Button></>}>
        <div className="space-y-3">
          <Select label="Jenis Laporan" value={form.report_type} onChange={(e) => setForm({ ...form, report_type: e.target.value })} data-testid="report-type-select">
            {types.map((t) => <option key={t}>{t}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Tahun" type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })} />
            <Input label="Jenis Dokumen (opsional)" value={form.document_type} onChange={(e) => setForm({ ...form, document_type: e.target.value })} />
          </div>
          {puskesmas && (
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
              <p className="text-sm font-medium text-navy">Form Laporan Puskesmas</p>
              {["Keluarga Berencana", "Imunisasi", "Persalinan"].map((sec) => (
                <Input key={sec} label={`Jumlah ${sec}`} type="number" value={form.data[sec] || ""}
                  onChange={(e) => setForm({ ...form, data: { ...form.data, [sec]: Number(e.target.value) } })} data-testid={`pusk-${sec}`} />
              ))}
            </div>
          )}
        </div>
      </Modal>

      <Modal open={!!view} onClose={() => setView(null)} title="Pratinjau Laporan" size="lg">
        {view && (
          <div>
            <div className="text-center border-b-2 border-navy pb-3 mb-4">
              <div className="font-heading font-bold text-navy">Klinik Pratama Rumah Hanania</div>
              <div className="font-heading font-semibold text-navy mt-2">{view.report_type} — {view.year}</div>
            </div>
            <div className="grid grid-cols-4 gap-3 mb-4">
              {[["Total", view.summary?.total, "#2563EB"], ["Selesai", view.summary?.selesai, "#16A34A"], ["Menunggu", view.summary?.menunggu, "#F59E0B"], ["Ditolak", view.summary?.ditolak, "#DC2626"]].map(([l, v, c]) => (
                <div key={l} className="rounded-lg border border-[#E2E8F0] p-3 text-center"><div className="text-2xl font-heading font-bold" style={{ color: c }}>{v ?? 0}</div><div className="text-xs text-[#64748B]">{l}</div></div>
              ))}
            </div>
            {Object.keys(view.data || {}).length > 0 && (
              <table className="w-full text-sm border border-[#E2E8F0] rounded-lg overflow-hidden">
                <tbody className="divide-y divide-[#F1F5F9]">
                  {Object.entries(view.data).map(([k, v]) => <tr key={k}><td className="px-4 py-2 text-[#64748B]">{k}</td><td className="px-4 py-2 text-right font-medium text-navy">{v}</td></tr>)}
                </tbody>
              </table>
            )}
            <div className="flex justify-end mt-4"><Button variant="outline" onClick={() => window.print()}>Cetak / Export PDF</Button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
