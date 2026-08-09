import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Select, Textarea, Spinner, useToast } from "../lib/ui";
import { render } from "../lib/render";
import { PenLine, ArrowRight, Eye } from "lucide-react";

export default function Generator() {
  const nav = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [types, setTypes] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [type, setType] = useState("");
  const [template, setTemplate] = useState(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [fields, setFields] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => { api.get("/document-types").then(({ data }) => setTypes(data)); }, []);
  useEffect(() => {
    if (!type) return;
    api.get("/templates", { params: { type, active: "true" } }).then(({ data }) => setTemplates(data));
  }, [type]);

  const selectTemplate = (t) => {
    setTemplate(t);
    const init = {};
    (t.fields || []).forEach((f) => (init[f.key] = ""));
    setFields(init);
    setTitle(t.name);
    setStep(3);
  };

  const preview = template ? render(template.content_html, fields) : "";
  const missing = template ? (template.fields || []).filter((f) => f.required && !fields[f.key]) : [];

  const generate = async () => {
    if (missing.length) { toast.error("Lengkapi semua field wajib"); return; }
    setLoading(true);
    try {
      const { data } = await api.post("/documents", {
        title, type, subject, template_id: template.id, fields, content_rendered: preview,
      });
      toast.success("Dokumen dibuat. Lanjut ke penomoran & persetujuan.");
      nav(`/documents/${data.id}`);
    } catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader title="Generator Surat" desc="Buat surat baru berbasis template dengan field dinamis." />

      {/* Stepper */}
      <div className="flex items-center gap-2 mb-6 text-sm">
        {["Jenis Surat", "Template", "Isi Data", "Pratinjau"].map((s, i) => (
          <React.Fragment key={s}>
            <div className={`flex items-center gap-2 ${step >= i + 1 ? "text-primary" : "text-[#94A3B8]"}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${step >= i + 1 ? "bg-primary text-white" : "bg-[#E2E8F0] text-[#64748B]"}`}>{i + 1}</span>
              <span className="hidden sm:inline font-medium">{s}</span>
            </div>
            {i < 3 && <div className="flex-1 h-px bg-[#E2E8F0]" />}
          </React.Fragment>
        ))}
      </div>

      {step === 1 && (
        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-4">Pilih Jenis Surat</h3>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {types.map((t) => (
              <button key={t.id} onClick={() => { setType(t.name); setStep(2); }} data-testid={`type-${t.prefix}`}
                className="text-left p-4 rounded-lg border border-[#E2E8F0] hover:border-primary hover:bg-primary-light/40 transition-colors">
                <div className="text-xs font-mono text-accent">{t.prefix}</div>
                <div className="font-medium text-navy text-sm mt-1">{t.name}</div>
              </button>
            ))}
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-semibold text-navy">Pilih Template — {type}</h3>
            <Button variant="ghost" size="sm" onClick={() => setStep(1)}>Ganti Jenis</Button>
          </div>
          {templates.length === 0 ? (
            <p className="text-sm text-[#64748B]">Belum ada template aktif untuk jenis ini. Anda tetap dapat membuat dokumen kosong.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {templates.map((t) => (
                <button key={t.id} onClick={() => selectTemplate(t)} data-testid={`template-${t.id}`}
                  className="text-left p-4 rounded-lg border border-[#E2E8F0] hover:border-primary transition-colors">
                  <div className="font-medium text-navy">{t.name}</div>
                  <div className="text-xs text-[#64748B] mt-1">{(t.fields || []).length} field dinamis</div>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      {step >= 3 && template && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5">
            <h3 className="font-heading font-semibold text-navy mb-4">Isi Data Surat</h3>
            <div className="space-y-3">
              <Input label="Judul Dokumen" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="gen-title" />
              <Input label="Perihal" value={subject} onChange={(e) => setSubject(e.target.value)} data-testid="gen-subject" />
              <div className="h-px bg-[#E2E8F0] my-1" />
              {(template.fields || []).map((f) => (
                f.type === "textarea" ? (
                  <Textarea key={f.key} label={`${f.label}${f.required ? " *" : ""}`} rows={2} value={fields[f.key] || ""}
                    onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} data-testid={`field-${f.key}`} />
                ) : (
                  <Input key={f.key} label={`${f.label}${f.required ? " *" : ""}`} type={f.type === "date" ? "date" : "text"}
                    value={fields[f.key] || ""} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} data-testid={`field-${f.key}`} />
                )
              ))}
            </div>
            <div className="flex justify-between mt-5">
              <Button variant="ghost" onClick={() => setStep(2)}>Kembali</Button>
              <Button onClick={generate} loading={loading} data-testid="gen-generate">Generate & Simpan <ArrowRight size={16} /></Button>
            </div>
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3"><Eye size={16} className="text-primary" /><h3 className="font-heading font-semibold text-navy">Pratinjau</h3></div>
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 min-h-[400px]">
              <div className="text-center border-b-2 border-navy pb-3 mb-4">
                <div className="font-heading font-bold text-navy">Klinik Pratama Rumah Hanania</div>
                <div className="text-[11px] text-[#64748B]">Kota Bogor, Jawa Barat</div>
              </div>
              <div className="text-center font-heading font-bold text-navy uppercase mb-4">{title}</div>
              <div className="text-sm text-ink whitespace-pre-wrap leading-relaxed">{preview}</div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
