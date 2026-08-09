import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { PageHeader, Card, Button, Input, useToast } from "../lib/ui";
import { Building2, ShieldAlert } from "lucide-react";

export default function Settings() {
  const { can } = useAuth();
  const toast = useToast();
  const [clinic, setClinic] = useState(null);
  const [settings, setSettings] = useState({});

  useEffect(() => {
    api.get("/clinic").then(({ data }) => setClinic(data));
    api.get("/settings").then(({ data }) => setSettings(data || {}));
  }, []);

  const save = async () => {
    try { await api.put("/settings", settings); toast.success("Pengaturan disimpan"); }
    catch (e) { toast.error(apiError(e)); }
  };

  return (
    <div>
      <PageHeader title="Pengaturan" desc="Informasi klinik dan konfigurasi sistem." />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4"><Building2 className="text-primary" size={20} /><h3 className="font-heading font-semibold text-navy">Identitas Klinik</h3></div>
          {clinic && (
            <div className="space-y-2 text-sm">
              <Row label="Nama" value={clinic.name} />
              <Row label="Alamat" value={clinic.address} />
              <Row label="Telepon" value={clinic.phone} />
              <Row label="Email" value={clinic.email} />
            </div>
          )}
          <p className="text-xs text-[#94A3B8] mt-3">Data identitas bersumber dari dokumen proposal klinik.</p>
        </Card>
        <Card className="p-6">
          <h3 className="font-heading font-semibold text-navy mb-4">Preferensi Sistem</h3>
          <div className="space-y-3">
            <Input label="Kota Penerbitan Surat" value={settings.city || "Kota Bogor"} onChange={(e) => setSettings({ ...settings, city: e.target.value })} data-testid="setting-city" />
            <Input label="Penandatangan Default" value={settings.default_signer || ""} onChange={(e) => setSettings({ ...settings, default_signer: e.target.value })} />
            {can("SYSTEM_SETTINGS") && <Button onClick={save} data-testid="save-settings">Simpan Pengaturan</Button>}
          </div>
          <div className="mt-5 rounded-lg bg-[#FFFBEB] border border-[#F59E0B]/30 p-3 flex gap-2">
            <ShieldAlert className="text-[#F59E0B] shrink-0" size={18} />
            <p className="text-xs text-[#92400E]">Tanda tangan digital pada sistem ini adalah <b>prototipe teknis RSA + SHA-256</b>, bukan Tanda Tangan Elektronik tersertifikasi.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return <div className="flex justify-between gap-3"><span className="text-[#64748B]">{label}</span><span className="text-navy font-medium text-right">{value}</span></div>;
}
