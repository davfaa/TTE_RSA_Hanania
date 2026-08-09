import React, { useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, Input, Spinner, useToast } from "../lib/ui";
import { BadgeCheck, CheckCircle2, XCircle, Search } from "lucide-react";

export default function Verification() {
  const toast = useToast();
  const [number, setNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const verify = async () => {
    if (!number) return;
    setLoading(true); setResult(null);
    try {
      const { data } = await api.get(`/documents/verify/by-number/${encodeURIComponent(number)}`);
      setResult(data);
    } catch (e) { toast.error(apiError(e)); }
    finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader title="Verifikasi Dokumen" desc="Periksa keaslian tanda tangan digital dan integritas dokumen berdasarkan nomor surat." />
      <Card className="p-5 mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search size={16} className="absolute left-3 top-3.5 text-[#94A3B8]" />
            <input value={number} onChange={(e) => setNumber(e.target.value)} onKeyDown={(e) => e.key === "Enter" && verify()}
              placeholder="Masukkan nomor surat, mis. SK/0018/RH/VIII/2026" data-testid="verify-number"
              className="w-full rounded-md border border-[#E2E8F0] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary" />
          </div>
          <Button onClick={verify} loading={loading} data-testid="verify-btn"><BadgeCheck size={16} /> Verifikasi</Button>
        </div>
      </Card>

      {loading && <Spinner label="Memverifikasi..." />}
      {result && (
        <Card className="p-6">
          <div className={`rounded-lg p-4 mb-5 flex items-center gap-3 ${result.signature_valid ? "bg-[#F0FDF4] border border-[#16A34A]/20" : "bg-[#FEF2F2] border border-[#DC2626]/20"}`} data-testid="verify-result">
            {result.signature_valid ? <CheckCircle2 className="text-[#16A34A]" size={28} /> : <XCircle className="text-[#DC2626]" size={28} />}
            <div>
              <div className={`font-heading font-bold text-lg ${result.signature_valid ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                {result.signature_valid ? "Signature Valid" : "Signature Invalid"}
              </div>
              <div className="text-sm text-[#475569]">{result.integrity_verified ? "Integrity Verified" : (result.message || "Integrity Check Failed")}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-y-3 text-sm mb-4">
            <div><span className="text-[#94A3B8]">Dokumen</span><div className="font-medium text-navy">{result.document.title}</div></div>
            <div><span className="text-[#94A3B8]">Nomor</span><div className="font-medium text-navy font-mono">{result.document.number || "—"}</div></div>
          </div>
          {result.results.map((r, i) => (
            <div key={i} className="rounded-lg border border-[#E2E8F0] p-4 text-sm grid grid-cols-2 gap-y-2">
              <div><span className="text-[#94A3B8]">Signer</span><div className="font-medium text-navy">{r.signer}</div></div>
              <div><span className="text-[#94A3B8]">Position</span><div className="font-medium text-navy">{r.position}</div></div>
              <div><span className="text-[#94A3B8]">Algorithm</span><div className="font-medium text-navy">{r.algorithm} / {r.hash_algorithm}</div></div>
              <div><span className="text-[#94A3B8]">Version</span><div className="font-medium text-navy">v{r.version}</div></div>
              <div><span className="text-[#94A3B8]">Timestamp</span><div className="font-medium text-navy">{new Date(r.timestamp).toLocaleString("id-ID")}</div></div>
              <div><span className="text-[#94A3B8]">Public Key ID</span><div className="font-mono text-xs text-navy break-all">{r.public_key_id}</div></div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
