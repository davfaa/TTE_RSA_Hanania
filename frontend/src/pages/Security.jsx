import React, { useState } from "react";
import api, { apiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { PageHeader, Card, Button, Input, useToast } from "../lib/ui";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";

export default function Security() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [cur, setCur] = useState("");
  const [np, setNp] = useState("");
  const [b1, setB1] = useState(false);
  const [b2, setB2] = useState(false);

  const savePin = async () => {
    if (pin.length !== 6) { toast.error("PIN harus 6 digit"); return; }
    if (pin !== pin2) { toast.error("Konfirmasi PIN tidak cocok"); return; }
    setB1(true);
    try { await api.post("/auth/pin", { pin }); toast.success("PIN berhasil disimpan"); setPin(""); setPin2(""); refresh(); }
    catch (e) { toast.error(apiError(e)); } finally { setB1(false); }
  };
  const savePw = async () => {
    setB2(true);
    try { await api.post("/auth/password", { current_password: cur, new_password: np }); toast.success("Kata sandi diperbarui"); setCur(""); setNp(""); }
    catch (e) { toast.error(apiError(e)); } finally { setB2(false); }
  };

  return (
    <div>
      <PageHeader title="Keamanan & PIN" desc="Kelola PIN tanda tangan dan kata sandi akun Anda." />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-1"><ShieldCheck className="text-primary" size={20} /><h3 className="font-heading font-semibold text-navy">PIN Tanda Tangan</h3></div>
          <p className="text-sm text-[#64748B] mb-4">PIN 6 digit digunakan untuk konfirmasi setiap tanda tangan digital. {user?.has_pin ? "Status: PIN aktif." : "Status: PIN belum diatur."}</p>
          <div className="space-y-3">
            <Input label="PIN Baru (6 digit)" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} data-testid="pin-new" />
            <Input label="Konfirmasi PIN" inputMode="numeric" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 6))} data-testid="pin-confirm2" />
            <Button onClick={savePin} loading={b1} data-testid="save-pin"><KeyRound size={16} /> Simpan PIN</Button>
          </div>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-1"><Lock className="text-primary" size={20} /><h3 className="font-heading font-semibold text-navy">Ubah Kata Sandi</h3></div>
          <p className="text-sm text-[#64748B] mb-4">Perbarui kata sandi akun Anda secara berkala.</p>
          <div className="space-y-3">
            <Input label="Kata Sandi Saat Ini" type="password" value={cur} onChange={(e) => setCur(e.target.value)} data-testid="pw-current" />
            <Input label="Kata Sandi Baru" type="password" value={np} onChange={(e) => setNp(e.target.value)} data-testid="pw-new" />
            <Button onClick={savePw} loading={b2} data-testid="save-pw"><Lock size={16} /> Perbarui Sandi</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
