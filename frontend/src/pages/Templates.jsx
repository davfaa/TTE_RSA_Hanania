import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Textarea, Select, Modal, Spinner, EmptyState, useToast } from "../lib/ui";
import { render } from "../lib/render";
import { LayoutTemplate, Plus, Copy, Power, Trash2, Edit3, Eye } from "lucide-react";

const emptyTpl = { name: "", type: "", content_html: "", fields: [], active: true };
const TYPES = ["Surat Keterangan Sakit", "Surat Keterangan Kelahiran", "Surat Tugas", "Surat Keputusan", "Surat Rujukan", "Standar Operasional Prosedur", "Surat Undangan", "Surat Imunisasi"];

export default function Templates() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyTpl);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => { const { data } = await api.get("/templates"); setItems(data); };
  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setForm(emptyTpl); setOpen(true); };
  const openEdit = (t) => { setEditing(t.id); setForm({ name: t.name, type: t.type, content_html: t.content_html, fields: t.fields || [], active: t.active }); setOpen(true); };

  const save = async () => {
    setBusy(true);
    try {
      if (editing) await api.put(`/templates/${editing}`, form);
      else await api.post("/templates", form);
      toast.success("Template disimpan"); setOpen(false); load();
    } catch (e) { toast.error(apiError(e)); } finally { setBusy(false); }
  };
  const dup = async (id) => { await api.post(`/templates/${id}/duplicate`); toast.success("Template diduplikasi"); load(); };
  const toggle = async (id) => { await api.post(`/templates/${id}/toggle`); load(); };
  const del = async (id) => { await api.delete(`/templates/${id}`); toast.success("Template dihapus"); load(); };

  const addField = () => setForm((f) => ({ ...f, fields: [...f.fields, { key: "", label: "", type: "text", required: true }] }));
  const updField = (i, k, v) => setForm((f) => ({ ...f, fields: f.fields.map((x, idx) => (idx === i ? { ...x, [k]: v } : x)) }));
  const rmField = (i) => setForm((f) => ({ ...f, fields: f.fields.filter((_, idx) => idx !== i) }));

  return (
    <div>
      <PageHeader title="Template Surat" desc="Kelola template dengan field dinamis. Placeholder ditulis dalam kurung kurawal, mis. {nama_pasien}."
        actions={<Button onClick={openNew} data-testid="new-template"><Plus size={16} /> Template Baru</Button>} />
      {!items ? <Spinner /> : items.length === 0 ? <Card><EmptyState title="Belum ada template" icon={LayoutTemplate} action={<Button onClick={openNew}><Plus size={16} /> Buat</Button>} /></Card> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((t) => (
            <Card key={t.id} className="p-5">
              <div className="flex items-start justify-between mb-2">
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center"><LayoutTemplate size={20} className="text-accent" /></div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${t.active ? "bg-[#F0FDF4] text-[#16A34A]" : "bg-[#F1F5F9] text-[#64748B]"}`}>{t.active ? "Aktif" : "Nonaktif"}</span>
              </div>
              <h3 className="font-heading font-semibold text-navy">{t.name}</h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">{t.type} · {(t.fields || []).length} field · v{(t.versions || []).length || 1}</p>
              <div className="flex gap-1 mt-4 flex-wrap">
                <Button variant="outline" size="sm" onClick={() => openEdit(t)} data-testid={`edit-tpl-${t.id}`}><Edit3 size={14} /> Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => setPreview(t)}><Eye size={14} /></Button>
                <Button variant="ghost" size="sm" onClick={() => dup(t.id)}><Copy size={14} /></Button>
                <Button variant="ghost" size="sm" onClick={() => toggle(t.id)}><Power size={14} /></Button>
                <Button variant="ghost" size="sm" onClick={() => del(t.id)}><Trash2 size={14} className="text-[#DC2626]" /></Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? "Edit Template" : "Template Baru"} size="lg"
        footer={<><Button variant="outline" onClick={() => setOpen(false)}>Batal</Button><Button onClick={save} loading={busy} data-testid="save-template">Simpan</Button></>}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nama Template" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} data-testid="tpl-name" />
            <Select label="Jenis Dokumen" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} data-testid="tpl-type">
              <option value="">Pilih jenis...</option>{TYPES.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </div>
          <Textarea label="Konten (gunakan {placeholder})" rows={6} value={form.content_html} onChange={(e) => setForm({ ...form, content_html: e.target.value })} data-testid="tpl-content" />
          <div>
            <div className="flex items-center justify-between mb-2"><span className="text-sm font-medium text-[#475569]">Field Dinamis</span>
              <Button variant="outline" size="sm" onClick={addField} data-testid="add-field"><Plus size={14} /> Field</Button></div>
            <div className="space-y-2">
              {form.fields.map((f, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <input placeholder="key" value={f.key} onChange={(e) => updField(i, "key", e.target.value)} className="col-span-3 rounded-md border border-[#E2E8F0] px-2 py-1.5 text-sm" />
                  <input placeholder="Label" value={f.label} onChange={(e) => updField(i, "label", e.target.value)} className="col-span-4 rounded-md border border-[#E2E8F0] px-2 py-1.5 text-sm" />
                  <select value={f.type} onChange={(e) => updField(i, "type", e.target.value)} className="col-span-3 rounded-md border border-[#E2E8F0] px-2 py-1.5 text-sm">
                    <option value="text">text</option><option value="date">date</option><option value="textarea">textarea</option>
                  </select>
                  <label className="col-span-1 flex items-center"><input type="checkbox" checked={f.required} onChange={(e) => updField(i, "required", e.target.checked)} /></label>
                  <button className="col-span-1 text-[#DC2626]" onClick={() => rmField(i)}><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Pratinjau Template" size="lg">
        {preview && (
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-6">
            <div className="text-center border-b-2 border-navy pb-2 mb-4 font-heading font-bold text-navy">Klinik Pratama Rumah Hanania</div>
            <div className="text-sm whitespace-pre-wrap leading-relaxed text-ink">{render(preview.content_html, {})}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
