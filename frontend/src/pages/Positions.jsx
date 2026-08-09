import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Spinner, useToast, EmptyState } from "../lib/ui";
import { Briefcase, Plus, Trash2, ShieldCheck } from "lucide-react";

export default function Positions() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [name, setName] = useState("");
  const [auth, setAuth] = useState(false);
  const load = async () => { const { data } = await api.get("/positions"); setItems(data); };
  useEffect(() => { load(); }, []);
  const add = async () => {
    if (!name) return;
    try { await api.post("/positions", { name, signing_authority: auth }); toast.success("Jabatan disimpan"); setName(""); setAuth(false); load(); }
    catch (e) { toast.error(apiError(e)); }
  };
  const del = async (id) => { await api.delete(`/positions/${id}`); load(); };

  return (
    <div>
      <PageHeader title="Jabatan" desc="Kelola jabatan dan kewenangan tanda tangan." />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-3">Tambah Jabatan</h3>
          <div className="space-y-3">
            <Input label="Nama Jabatan" value={name} onChange={(e) => setName(e.target.value)} data-testid="pos-name" />
            <label className="flex items-center gap-2 text-sm text-[#475569]">
              <input type="checkbox" checked={auth} onChange={(e) => setAuth(e.target.checked)} data-testid="pos-auth" /> Berwenang menandatangani
            </label>
            <Button onClick={add} data-testid="add-position"><Plus size={16} /> Tambah</Button>
          </div>
        </Card>
        <Card className="lg:col-span-2 p-5">
          {!items ? <Spinner /> : items.length === 0 ? <EmptyState title="Belum ada jabatan" icon={Briefcase} /> : (
            <div className="divide-y divide-[#F1F5F9]">
              {items.map((p) => (
                <div key={p.id} className="flex items-center gap-3 py-3">
                  <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center"><Briefcase size={16} className="text-accent" /></div>
                  <div className="flex-1"><div className="font-medium text-navy">{p.name}</div></div>
                  {p.signing_authority && <span className="text-xs bg-[#F0FDF4] text-[#16A34A] px-2 py-1 rounded-full flex items-center gap-1"><ShieldCheck size={12} /> Berwenang TTD</span>}
                  <Button variant="ghost" size="sm" onClick={() => del(p.id)}><Trash2 size={15} className="text-[#DC2626]" /></Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
