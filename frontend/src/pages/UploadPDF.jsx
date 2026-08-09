import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Select, useToast } from "../lib/ui";
import { Upload, FileUp } from "lucide-react";

const TYPES = ["Surat Keputusan", "Surat Tugas", "Surat Rujukan", "Standar Operasional Prosedur", "Laporan Internal Klinik", "Surat Undangan"];

export default function UploadPDF() {
  const nav = useNavigate();
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [type, setType] = useState(TYPES[0]);
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!file || !title) { toast.error("Judul dan file PDF wajib diisi"); return; }
    const fd = new FormData();
    fd.append("file", file); fd.append("title", title); fd.append("type", type); fd.append("subject", subject);
    setLoading(true);
    try { const { data } = await api.post("/documents/upload", fd); toast.success("PDF diunggah"); nav(`/documents/${data.id}`); }
    catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader title="Upload Dokumen PDF" desc="Unggah dokumen PDF yang sudah ada untuk dikelola dalam sistem." />
      <Card className="p-6 max-w-2xl">
        <div className="space-y-4">
          <label className="block border-2 border-dashed border-[#CBD5E1] rounded-xl p-8 text-center cursor-pointer hover:border-primary transition-colors" data-testid="upload-dropzone">
            <FileUp className="mx-auto text-primary mb-2" size={32} />
            <div className="text-sm font-medium text-navy">{file ? file.name : "Klik untuk memilih file PDF"}</div>
            <div className="text-xs text-[#94A3B8] mt-1">Maks. 15MB · format .pdf</div>
            <input type="file" accept="application/pdf" className="hidden" onChange={(e) => setFile(e.target.files[0])} />
          </label>
          <Input label="Judul Dokumen *" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="upload-title" />
          <Select label="Jenis Dokumen" value={type} onChange={(e) => setType(e.target.value)} data-testid="upload-type">
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </Select>
          <Input label="Perihal" value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Button onClick={submit} loading={loading} className="w-full" data-testid="upload-submit"><Upload size={16} /> Unggah Dokumen</Button>
        </div>
      </Card>
    </div>
  );
}
