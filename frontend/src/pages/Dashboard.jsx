import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { apiError } from "../lib/api";
import { Card, Spinner, ErrorState, StatusBadge } from "../lib/ui";
import { useAuth } from "../lib/auth";
import {
  FileText, Clock, CheckCircle2, PenTool, Archive as ArchiveIcon,
  PenLine, Upload, CheckSquare, Calendar,
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";

const CARD_DEFS = [
  { key: "total", label: "Total Dokumen", icon: FileText, color: "#2563EB", bg: "#EFF6FF", to: "/documents" },
  { key: "menunggu_ttd", label: "Menunggu TTD", icon: Clock, color: "#F59E0B", bg: "#FFFBEB", to: "/approval" },
  { key: "ditandatangani", label: "Telah Ditandatangani", icon: CheckCircle2, color: "#16A34A", bg: "#F0FDF4", to: "/documents?status=DITANDATANGANI" },
  { key: "revisi", label: "Revisi", icon: PenTool, color: "#DC2626", bg: "#FEF2F2", to: "/documents?status=DIREVISI" },
  { key: "arsip", label: "Arsip", icon: ArchiveIcon, color: "#8B5FBF", bg: "#F5F3F9", to: "/archive" },
];

const QUICK = [
  { label: "Buat Surat", icon: PenLine, color: "#2563EB", to: "/generator" },
  { label: "Upload PDF", icon: Upload, color: "#8B5FBF", to: "/upload" },
  { label: "Approval", icon: CheckSquare, color: "#F59E0B", to: "/approval" },
  { label: "Lihat Arsip", icon: ArchiveIcon, color: "#16A34A", to: "/archive" },
];

const PIE_COLORS = ["#2563EB", "#8B5FBF", "#16A34A", "#F59E0B", "#DC2626", "#0F1F3D", "#64748B"];

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [range, setRange] = useState(30);

  const load = async () => {
    setErr("");
    try { const { data } = await api.get("/dashboard/stats"); setData(data); }
    catch (e) { setErr(apiError(e)); }
  };
  useEffect(() => { load(); }, []);

  if (err) return <ErrorState message={err} onRetry={load} />;
  if (!data) return <Spinner />;

  const hour = new Date().getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 19 ? "Selamat sore" : "Selamat malam";
  const activity = data.activity.slice(-range);
  const today = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-navy">{greet}, {user?.name?.split(" ").slice(0, 2).join(" ")} 👋</h1>
          <p className="text-sm text-[#64748B] mt-1">Ada <b className="text-primary">{data.cards.menunggu_ttd} dokumen</b> menunggu tindakan tanda tangan.</p>
        </div>
        <div className="flex items-center gap-2 text-sm text-[#475569] bg-white border border-[#E2E8F0] rounded-lg px-3 py-2">
          <Calendar size={16} className="text-primary" />{today}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 stagger">
        {CARD_DEFS.map((c) => (
          <button key={c.key} onClick={() => nav(c.to)} data-testid={`stat-${c.key}`}
            className="text-left bg-white border border-[#E2E8F0] rounded-xl shadow-card p-5 hover:-translate-y-0.5 hover:shadow-floating transition-transform duration-200">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-3" style={{ background: c.bg }}>
              <c.icon size={20} style={{ color: c.color }} />
            </div>
            <div className="text-2xl font-heading font-bold text-navy">{data.cards[c.key]}</div>
            <div className="text-sm text-[#64748B] mt-0.5">{c.label}</div>
          </button>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {QUICK.map((q) => (
          <button key={q.label} onClick={() => nav(q.to)} data-testid={`quick-${q.label.toLowerCase().replace(/ /g, "-")}`}
            className="flex items-center gap-3 bg-white border border-[#E2E8F0] rounded-xl shadow-card p-4 hover:border-primary transition-colors">
            <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: q.color + "18" }}>
              <q.icon size={20} style={{ color: q.color }} />
            </div>
            <span className="font-medium text-navy text-sm">{q.label}</span>
          </button>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-heading font-semibold text-navy">Ringkasan Dokumen</h3>
              <p className="text-xs text-[#64748B]">{range} hari terakhir · jumlah per hari</p>
            </div>
            <div className="flex bg-[#F1F5F9] rounded-lg p-0.5">
              {[7, 14, 30].map((r) => (
                <button key={r} onClick={() => setRange(r)} data-testid={`range-${r}`}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${range === r ? "bg-primary text-white" : "text-[#64748B]"}`}>{r}H</button>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={activity}>
              <defs>
                <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563EB" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94A3B8" }} tickFormatter={(d) => d.slice(5)} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11, fill: "#94A3B8" }} allowDecimals={false} />
              <Tooltip />
              <Area type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={2} fill="url(#g1)" name="Dokumen" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-4">Distribusi Jenis</h3>
          {data.type_distribution.length === 0 ? <p className="text-sm text-[#94A3B8]">Belum ada data</p> : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={data.type_distribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} innerRadius={45}>
                  {data.type_distribution.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-5">
          <h3 className="font-heading font-semibold text-navy mb-4">Dokumen Terbaru</h3>
          <div className="divide-y divide-[#F1F5F9]">
            {data.recent_documents.map((d) => (
              <button key={d.id} onClick={() => nav(`/documents/${d.id}`)} className="w-full flex items-center gap-3 py-3 text-left hover:bg-[#F8FAFC] rounded-lg px-2 -mx-2">
                <div className="w-9 h-9 rounded-lg bg-primary-light flex items-center justify-center"><FileText size={16} className="text-primary" /></div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-navy truncate">{d.title}</div>
                  <div className="text-xs text-[#94A3B8]">{d.document_number || "Belum bernomor"} · {d.type}</div>
                </div>
                <StatusBadge status={d.status} />
              </button>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-4">Aktivitas Terbaru</h3>
          <div className="space-y-3">
            {data.recent_activities.map((a) => (
              <div key={a.id} className="flex gap-3">
                <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <div className="text-sm text-navy"><b>{a.user_name}</b> · {a.action}</div>
                  <div className="text-xs text-[#94A3B8]">{new Date(a.timestamp).toLocaleString("id-ID")}</div>
                </div>
              </div>
            ))}
            {data.recent_activities.length === 0 && <p className="text-sm text-[#94A3B8]">Belum ada aktivitas</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}
