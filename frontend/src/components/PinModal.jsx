import React, { useState } from "react";
import { Modal, Button } from "../lib/ui";
import { ShieldCheck } from "lucide-react";

export default function PinModal({ open, onClose, onConfirm, signer, position, authority }) {
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (pin.length !== 6) { setError("PIN harus 6 digit"); return; }
    setLoading(true); setError("");
    try { await onConfirm(pin); setPin(""); }
    catch (e) { setError(e.message || "PIN salah"); }
    finally { setLoading(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Konfirmasi Tanda Tangan" size="sm"
      footer={<><Button variant="outline" onClick={onClose}>Batal</Button>
        <Button onClick={submit} loading={loading} data-testid="pin-confirm">Tanda Tangani</Button></>}>
      <div className="text-center mb-4">
        <div className="w-14 h-14 rounded-full bg-primary-light mx-auto flex items-center justify-center mb-3">
          <ShieldCheck className="text-primary" size={26} />
        </div>
        <p className="text-sm text-[#475569]">Anda akan menandatangani dokumen secara digital (RSA + SHA-256).</p>
      </div>
      <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-sm mb-4 space-y-1">
        <div className="flex justify-between"><span className="text-[#64748B]">Penanda tangan</span><b className="text-navy">{signer}</b></div>
        <div className="flex justify-between"><span className="text-[#64748B]">Jabatan aktif</span><b className="text-navy">{position}</b></div>
        <div className="flex justify-between"><span className="text-[#64748B]">Kewenangan</span>
          <b className={authority ? "text-[#16A34A]" : "text-[#DC2626]"}>{authority ? "Berwenang" : "Tidak berwenang"}</b></div>
      </div>
      <label className="block text-sm font-medium text-[#475569] mb-1.5">Masukkan PIN (6 digit)</label>
      <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
        inputMode="numeric" maxLength={6} data-testid="pin-input"
        className="w-full text-center tracking-[0.5em] text-xl font-heading font-bold rounded-md border border-[#E2E8F0] px-3 py-3 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
        placeholder="______" />
      {error && <p className="text-xs text-[#DC2626] mt-2" data-testid="pin-error">{error}</p>}
    </Modal>
  );
}
