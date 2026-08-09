import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Spinner, useToast, EmptyState } from "../lib/ui";
import { Hash, History } from "lucide-react";

export default function Numbering() {
  const toast = useToast();
  const [rules, setRules] = useState(null);
  const [history, setHistory] = useState([]);
  const load = async () => {
    const [{ data: r }, { data: h }] = await Promise.all([api.get("/numbering/rules"), api.get("/numbering/history")]);
    setRules(r); setHistory(h);
  };
  useEffect(() => { load(); }, []);

  const save = async (rule) => {
    try { await api.post("/numbering/rules", { document_type: rule.document_type, prefix: rule.prefix, format: rule.format }); toast.success("Aturan disimpan"); }
    catch (e) { toast.error(apiError(e)); }
  };
  const upd = (i, key, val) => setRules((r) => r.map((x, idx) => (idx === i ? { ...x, [key]: val } : x)));

  if (!rules) return <Spinner />;
  return (
    <div>
      <PageHeader title="Nomor Surat" desc="Konfigurasi format penomoran otomatis. Placeholder: {prefix} {seq:04d} {roman} {year} {month}." />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-4">Aturan Penomoran</h3>
          <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {rules.map((r, i) => (
              <div key={r.id} className="rounded-lg border border-[#E2E8F0] p-3">
                <div className="text-sm font-medium text-navy mb-2">{r.document_type}</div>
                <div className="grid grid-cols-3 gap-2 items-end">
                  <Input label="Prefix" value={r.prefix} onChange={(e) => upd(i, "prefix", e.target.value)} data-testid={`prefix-${i}`} />
                  <Input label="Format" className="col-span-2 text-xs" value={r.format} onChange={(e) => upd(i, "format", e.target.value)} />
                </div>
                <div className="flex justify-end mt-2"><Button size="sm" variant="outline" onClick={() => save(r)} data-testid={`save-rule-${i}`}>Simpan</Button></div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-4 flex items-center gap-2"><History size={18} /> Riwayat Nomor</h3>
          {history.length === 0 ? <EmptyState title="Belum ada nomor diterbitkan" icon={Hash} /> : (
            <div className="divide-y divide-[#F1F5F9]">
              {history.map((n) => (
                <div key={n.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-mono text-primary">{n.number}</span>
                  <span className="text-xs text-[#94A3B8]">{n.document_type}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
