import React, { useState } from "react";
import { useAuth } from "../lib/auth";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Button, useToast, Select } from "../lib/ui";
import { UserCircle, Briefcase } from "lucide-react";

export default function Profile() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const [pos, setPos] = useState(user?.active_position || "");
  const [busy, setBusy] = useState(false);
  const positions = user?.positions || [];

  const switchPos = async () => {
    setBusy(true);
    try { await api.post("/auth/switch-position", { position: pos }); toast.success("Jabatan aktif diperbarui"); refresh(); }
    catch (e) { toast.error(apiError(e)); } finally { setBusy(false); }
  };
  const initials = (user?.name || "?").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div>
      <PageHeader title="Profil Saya" desc="Informasi akun dan konteks jabatan aktif." />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-4xl">
        <Card className="p-6 text-center">
          <div className="w-20 h-20 rounded-full bg-accent mx-auto flex items-center justify-center text-white text-2xl font-heading font-bold mb-3">{initials}</div>
          <div className="font-heading font-bold text-navy text-lg">{user?.name}</div>
          <div className="text-sm text-[#64748B]">{user?.email}</div>
          <div className="mt-3 flex flex-wrap gap-1 justify-center">
            {(user?.roles || []).map((r) => <span key={r} className="text-xs bg-primary-light text-primary px-2 py-1 rounded-full">{r}</span>)}
          </div>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4"><Briefcase className="text-primary" size={20} /><h3 className="font-heading font-semibold text-navy">Konteks Jabatan (Signing Context)</h3></div>
          <p className="text-sm text-[#64748B] mb-4">Jabatan aktif menentukan kewenangan tanda tangan Anda. Anda dapat mengganti jabatan aktif jika memiliki lebih dari satu.</p>
          <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-4 mb-4">
            <div className="text-xs text-[#94A3B8]">Jabatan Aktif Saat Ini</div>
            <div className="font-heading font-semibold text-navy">{user?.active_position || "—"}</div>
          </div>
          <div className="space-y-3">
            <Select label="Ganti Jabatan Aktif" value={pos} onChange={(e) => setPos(e.target.value)} data-testid="switch-position">
              {positions.map((p) => <option key={p.name} value={p.name}>{p.name}{p.signing_authority ? " (Berwenang TTD)" : ""}</option>)}
            </Select>
            <Button onClick={switchPos} loading={busy} disabled={pos === user?.active_position} data-testid="save-position">Terapkan</Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
