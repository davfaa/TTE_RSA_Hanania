import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { apiError } from "../lib/api";
import { Button, Input, useToast } from "../lib/ui";
import { Logo } from "../components/Logo";
import { ShieldCheck, FileSignature, Lock, Loader2, Eye, EyeOff } from "lucide-react";

const DEMO = [
  ["Administrator", "admin@rumahhanania.id", "Admin#2026"],
  ["dr. Sari (Kepala Klinik)", "sari@rumahhanania.id", "Dokter#2026"],
  ["Bidan Ratna", "ratna@rumahhanania.id", "Bidan#2026"],
  ["Staf Andi", "andi@rumahhanania.id", "Staf#2026"],
];

export default function Login() {
  const { login, user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user) { nav("/"); }

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      await login(email, password);
      toast.success("Berhasil masuk");
      nav("/");
    } catch (err) {
      setError(apiError(err));
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex">
      {/* Brand panel */}
      <div className="hidden lg:flex w-[45%] bg-navy relative flex-col justify-between p-12 text-white overflow-hidden">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center"><Logo size={30} /></div>
          <div>
            <div className="font-heading font-bold text-xl">Rumah Hanania</div>
            <div className="text-white/60 text-sm">Sistem Persuratan Digital</div>
          </div>
        </div>
        <div className="relative z-10">
          <h1 className="font-heading font-extrabold text-3xl leading-tight mb-4">Manajemen Persuratan & Tanda Tangan Digital</h1>
          <p className="text-white/70 mb-8 max-w-md">Sistem terintegrasi untuk pembuatan surat, penomoran otomatis, alur persetujuan, dan tanda tangan digital berbasis RSA + SHA-256.</p>
          <div className="space-y-3">
            {[[FileSignature, "Generator surat berbasis template"], [ShieldCheck, "Tanda tangan digital RSA + SHA-256"], [Lock, "Verifikasi integritas & audit trail"]].map(([Icon, t], i) => (
              <div key={i} className="flex items-center gap-3 text-white/85"><div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center"><Icon size={18} /></div>{t}</div>
            ))}
          </div>
        </div>
        <div className="text-white/40 text-xs">Klinik Pratama Rumah Hanania • Kota Bogor</div>
        <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-accent/20" />
        <div className="absolute right-10 top-24 w-40 h-40 rounded-full bg-primary/20" />
      </div>

      {/* Form panel */}
      <div className="flex-1 flex items-center justify-center p-6 bg-white">
        <div className="w-full max-w-md fade-in">
          <div className="lg:hidden flex items-center gap-3 mb-8">
            <div className="w-11 h-11 rounded-xl bg-navy flex items-center justify-center"><Logo size={26} light /></div>
            <div><div className="font-heading font-bold text-navy">Rumah Hanania</div><div className="text-xs text-[#64748B]">Persuratan Digital</div></div>
          </div>
          <h2 className="font-heading font-bold text-2xl text-navy mb-1">Selamat Datang</h2>
          <p className="text-sm text-[#64748B] mb-6">Masuk untuk mengakses sistem persuratan.</p>

          {error && <div className="mb-4 rounded-lg bg-[#FEF2F2] border border-[#DC2626]/20 px-4 py-3 text-sm text-[#DC2626]" data-testid="login-error">{error}</div>}

          <form onSubmit={submit} className="space-y-4">
            <Input label="Email" type="email" placeholder="nama@rumahhanania.id" value={email}
              onChange={(e) => setEmail(e.target.value)} required data-testid="login-email" />
            <div className="relative">
              <Input label="Kata Sandi" type={show ? "text" : "password"} placeholder="••••••••" value={password}
                onChange={(e) => setPassword(e.target.value)} required data-testid="login-password" />
              <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-9 text-[#94A3B8]">
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <Button type="submit" className="w-full" size="lg" loading={loading} data-testid="login-submit">
              {loading ? "Memproses..." : "Masuk"}
            </Button>
          </form>

          <div className="mt-6 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-4">
            <div className="text-xs font-semibold text-[#475569] mb-2">Akun Demo (klik untuk isi otomatis)</div>
            <div className="space-y-1.5">
              {DEMO.map(([role, em, pw]) => (
                <button key={em} onClick={() => { setEmail(em); setPassword(pw); }} data-testid={`demo-${em}`}
                  className="w-full flex items-center justify-between text-left text-xs px-3 py-2 rounded-md bg-white border border-[#E2E8F0] hover:border-primary hover:bg-primary-light/40 transition-colors">
                  <span className="font-medium text-navy">{role}</span>
                  <span className="text-[#94A3B8]">{em}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
