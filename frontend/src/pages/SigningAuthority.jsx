import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Select, Spinner, useToast, EmptyState } from "../lib/ui";
import { KeyRound, Plus, Trash2 } from "lucide-react";

export default function SigningAuthority() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [types, setTypes] = useState([]);
  const [positions, setPositions] = useState([]);
  const [form, setForm] = useState({ document_type: "", position: "", sequence: 1 });

  const load = async () => { const { data } = await api.get("/signing-authorities"); setItems(data); };
  useEffect(() => {
    load();
    api.get("/document-types").then(({ data }) => { setTypes(data); setForm((f) => ({ ...f, document_type: data[0]?.name || "" })); });
    api.get("/positions").then(({ data }) => { setPositions(data); setForm((f) => ({ ...f, position: data[0]?.name || "" })); });
  }, []);

  const add = async () => {
    try { await api.post("/signing-authorities", { ...form, status: "active" }); toast.success("Kewenangan ditambahkan"); load(); }
    catch (e) { toast.error(apiError(e)); }
  };
  const del = async (id) => { await api.delete(`/signing-authorities/${id}`); load(); };

  return (
    <div>
      <PageHeader title="Signing Authority" desc="Tentukan jabatan yang berwenang menandatangani tiap jenis dokumen." />
      <Card className="p-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <Select label="Jenis Dokumen" value={form.document_type} onChange={(e) => setForm({ ...form, document_type: e.target.value })} data-testid="sa-type">
            {types.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
          </Select>
          <Select label="Jabatan Berwenang" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} data-testid="sa-position">
            {positions.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}
          </Select>
          <Select label="Urutan" value={form.sequence} onChange={(e) => setForm({ ...form, sequence: Number(e.target.value) })}>
            {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
          </Select>
          <Button onClick={add} data-testid="add-authority"><Plus size={16} /> Tambah</Button>
        </div>
      </Card>
      <Card className="p-5">
        {!items ? <Spinner /> : items.length === 0 ? <EmptyState title="Belum ada kewenangan" icon={KeyRound} /> : (
          <div className="divide-y divide-[#F1F5F9]">
            {items.map((a) => (
              <div key={a.id} className="flex items-center gap-3 py-3 text-sm">
                <div className="w-9 h-9 rounded-lg bg-primary-light flex items-center justify-center"><KeyRound size={16} className="text-primary" /></div>
                <div className="flex-1"><div className="font-medium text-navy">{a.document_type}</div>
                  <div className="text-xs text-[#94A3B8]">Ditandatangani oleh: {a.position} · Urutan {a.sequence}</div></div>
                <span className="text-xs bg-[#F0FDF4] text-[#16A34A] px-2 py-1 rounded-full">{a.status}</span>
                <Button variant="ghost" size="sm" onClick={() => del(a.id)}><Trash2 size={15} className="text-[#DC2626]" /></Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
