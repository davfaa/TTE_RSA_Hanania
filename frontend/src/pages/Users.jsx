import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Modal, Spinner, EmptyState, useToast } from "../lib/ui";
import { UserPlus, KeyRound, Power } from "lucide-react";

const ROLES = ["Administrator", "Direktur/Pimpinan", "Dokter", "Bidan", "Staf/Petugas"];

export default function Users() {
  const toast = useToast();
  const [users, setUsers] = useState(null);
  const [positions, setPositions] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", roles: [], positions: [], pin: "" });
  const [busy, setBusy] = useState(false);

  const load = async () => { const { data } = await api.get("/users"); setUsers(data); };
  useEffect(() => { load(); api.get("/positions").then(({ data }) => setPositions(data)); }, []);

  const create = async () => {
    setBusy(true);
    try {
      await api.post("/users", { ...form, positions: form.positions.map((name) => ({ name, signing_authority: positions.find((p) => p.name === name)?.signing_authority || false })) });
      toast.success("Pengguna dibuat"); setOpen(false); setForm({ name: "", email: "", password: "", roles: [], positions: [], pin: "" }); load();
    } catch (e) { toast.error(apiError(e)); } finally { setBusy(false); }
  };
  const toggle = async (u) => { await api.post(`/users/${u.id}/toggle`); load(); };
  const resetPin = async (u) => { await api.post(`/users/${u.id}/reset-pin`); toast.success("PIN direset"); load(); };

  const toggleArr = (key, val) => setForm((f) => ({ ...f, [key]: f[key].includes(val) ? f[key].filter((x) => x !== val) : [...f[key], val] }));

  return (
    <div>
      <PageHeader title="Manajemen Pengguna" desc="Kelola akun, peran, dan jabatan pengguna sistem."
        actions={<Button onClick={() => setOpen(true)} data-testid="new-user"><UserPlus size={16} /> Tambah Pengguna</Button>} />
      {!users ? <Spinner /> : users.length === 0 ? <Card><EmptyState title="Belum ada pengguna" /></Card> : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F8FAFC] text-[#475569]"><tr>{["Nama", "Email", "Peran", "Jabatan Aktif", "Status", "Aksi"].map((h) => <th key={h} className="text-left font-semibold px-4 py-3">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC]" data-testid={`user-row-${u.id}`}>
                    <td className="px-4 py-3 font-medium text-navy">{u.name}</td>
                    <td className="px-4 py-3 text-[#64748B]">{u.email}</td>
                    <td className="px-4 py-3">{(u.roles || []).map((r) => <span key={r} className="text-xs bg-primary-light text-primary px-2 py-0.5 rounded-full mr-1">{r}</span>)}</td>
                    <td className="px-4 py-3 text-[#64748B]">{u.active_position || "—"}</td>
                    <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${u.status === "active" ? "bg-[#F0FDF4] text-[#16A34A]" : "bg-[#FEF2F2] text-[#DC2626]"}`}>{u.status}</span></td>
                    <td className="px-4 py-3 flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => resetPin(u)} title="Reset PIN"><KeyRound size={15} /></Button>
                      <Button variant="ghost" size="sm" onClick={() => toggle(u)} title="Aktif/Nonaktif" data-testid={`toggle-${u.id}`}><Power size={15} /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Tambah Pengguna"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button><Button onClick={create} loading={busy} data-testid="save-user">Simpan</Button></>}>
        <div className="space-y-3">
          <Input label="Nama" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="u-name" />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} data-testid="u-email" />
          <Input label="Kata Sandi" type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} data-testid="u-password" />
          <Input label="PIN Awal (6 digit, opsional)" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value.replace(/\D/g, "").slice(0, 6) })} />
          <div><div className="text-sm font-medium text-[#475569] mb-1.5">Peran</div><div className="flex flex-wrap gap-2">
            {ROLES.map((r) => <button key={r} onClick={() => toggleArr("roles", r)} className={`text-xs px-3 py-1.5 rounded-full border ${form.roles.includes(r) ? "bg-primary text-white border-primary" : "border-[#E2E8F0] text-[#64748B]"}`}>{r}</button>)}
          </div></div>
          <div><div className="text-sm font-medium text-[#475569] mb-1.5">Jabatan</div><div className="flex flex-wrap gap-2">
            {positions.map((p) => <button key={p.id} onClick={() => toggleArr("positions", p.name)} className={`text-xs px-3 py-1.5 rounded-full border ${form.positions.includes(p.name) ? "bg-accent text-white border-accent" : "border-[#E2E8F0] text-[#64748B]"}`}>{p.name}</button>)}
          </div></div>
        </div>
      </Modal>
    </div>
  );
}
