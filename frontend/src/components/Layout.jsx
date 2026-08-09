import React, { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  LayoutDashboard, FileText, PenLine, CheckSquare, Archive, BarChart3, Users,
  LayoutTemplate, Hash, ScrollText, Settings, Bell, Search, LogOut, Menu, X,
  Home, Plus, ShieldCheck, Briefcase, KeyRound, UserCircle, ChevronDown, BadgeCheck,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { LogoMark } from "./Logo";
import { Modal, Button } from "../lib/ui";
import api from "../lib/api";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, perm: null },
  { to: "/documents", label: "Dokumen", icon: FileText, perm: "VIEW_DOCUMENTS" },
  { to: "/generator", label: "Generator Surat", icon: PenLine, perm: "CREATE_DOCUMENT" },
  { to: "/approval", label: "Approval & Signing", icon: CheckSquare, perm: "VIEW_DOCUMENTS", badge: true },
  { to: "/archive", label: "Arsip", icon: Archive, perm: "VIEW_ARCHIVE" },
  { to: "/verification", label: "Verifikasi", icon: BadgeCheck, perm: null },
  { to: "/reports", label: "Laporan", icon: BarChart3, perm: "GENERATE_REPORT" },
  { to: "/templates", label: "Template Surat", icon: LayoutTemplate, perm: "CREATE_TEMPLATE" },
  { to: "/users", label: "Pengguna", icon: Users, perm: "MANAGE_USERS" },
  { to: "/roles", label: "Role & Permission", icon: ShieldCheck, perm: "MANAGE_ROLES" },
  { to: "/positions", label: "Jabatan", icon: Briefcase, perm: "MANAGE_POSITIONS" },
  { to: "/signing-authority", label: "Signing Authority", icon: KeyRound, perm: "MANAGE_SIGNING_AUTHORITY" },
  { to: "/numbering", label: "Nomor Surat", icon: Hash, perm: "MANAGE_NUMBERING" },
  { to: "/audit", label: "Audit Trail", icon: ScrollText, perm: "VIEW_AUDIT" },
  { to: "/settings", label: "Pengaturan", icon: Settings, perm: null },
];

const MOBILE_NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/documents", label: "Dokumen", icon: FileText },
  { to: "/generator", label: "Buat", icon: Plus },
  { to: "/approval", label: "Approval", icon: CheckSquare },
  { to: "/profile", label: "Profil", icon: UserCircle },
];

export default function Layout({ children }) {
  const { user, logout, can } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [notif, setNotif] = useState({ items: [], unread: 0 });
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenu, setUserMenu] = useState(false);

  const loadNotif = async () => {
    try { const { data } = await api.get("/notifications"); setNotif(data); } catch {}
  };
  useEffect(() => { loadNotif(); const t = setInterval(loadNotif, 30000); return () => clearInterval(t); }, []);
  useEffect(() => { setDrawer(false); }, [loc.pathname]);

  const items = NAV.filter((n) => !n.perm || can(n.perm));
  const initials = (user?.name || "?").split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();

  const doLogout = async () => { await logout(); nav("/login"); };
  const markAll = async () => { await api.post("/notifications/read-all"); loadNotif(); };

  const SidebarInner = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-white/10"><LogoMark light /></div>
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
        {items.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === "/"} data-testid={`nav-${n.label.toLowerCase().replace(/[^a-z]/g, "-")}`}
            className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200
              ${isActive ? "bg-white/10 text-white border-l-2 border-primary" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
            <n.icon size={18} />
            <span>{n.label}</span>
            {n.badge && notif.unread > 0 && (
              <span className="ml-auto bg-[#F59E0B] text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">{notif.unread}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="p-3 border-t border-white/10">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-white text-xs font-bold">{initials}</div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-white truncate">{user?.name}</div>
            <div className="text-xs text-white/50 truncate">{user?.active_position}</div>
          </div>
          <button onClick={() => setLogoutOpen(true)} className="text-white/60 hover:text-white" data-testid="sidebar-logout"><LogOut size={18} /></button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F1F5F9]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-72 bg-navy fixed inset-y-0 left-0 z-40">{SidebarInner}</aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-72 bg-navy h-full" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setDrawer(false)} className="absolute right-3 top-4 text-white/70" data-testid="drawer-close"><X size={22} /></button>
            {SidebarInner}
          </div>
          <div className="flex-1 bg-navy/40" onClick={() => setDrawer(false)} />
        </div>
      )}

      <div className="flex-1 lg:ml-72 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#E2E8F0] h-16 flex items-center gap-3 px-4 lg:px-8">
          <button className="lg:hidden text-navy" onClick={() => setDrawer(true)} data-testid="hamburger"><Menu size={24} /></button>
          <div className="hidden sm:flex items-center gap-2 bg-[#F1F5F9] rounded-lg px-3 py-2 w-72">
            <Search size={16} className="text-[#94A3B8]" />
            <input placeholder="Cari dokumen..." data-testid="topbar-search"
              onKeyDown={(e) => { if (e.key === "Enter" && e.target.value) nav(`/documents?q=${encodeURIComponent(e.target.value)}`); }}
              className="bg-transparent text-sm outline-none w-full text-ink placeholder:text-[#94A3B8]" />
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <div className="relative">
              <button onClick={() => setNotifOpen((v) => !v)} className="relative p-2 text-[#475569] hover:text-navy" data-testid="notif-bell">
                <Bell size={20} />
                {notif.unread > 0 && <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#DC2626] rounded-full" />}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-dropdown border border-[#E2E8F0] z-50 scale-in" data-testid="notif-dropdown">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#E2E8F0]">
                    <span className="font-heading font-semibold text-navy text-sm">Notifikasi</span>
                    <button onClick={markAll} className="text-xs text-primary hover:underline">Tandai semua dibaca</button>
                  </div>
                  <div className="max-h-80 overflow-y-auto">
                    {notif.items.length === 0 && <div className="px-4 py-8 text-center text-sm text-[#94A3B8]">Tidak ada notifikasi</div>}
                    {notif.items.map((it) => (
                      <button key={it.id} onClick={async () => { await api.post(`/notifications/${it.id}/read`); loadNotif(); if (it.document_id) nav(`/documents/${it.document_id}`); setNotifOpen(false); }}
                        className={`w-full text-left px-4 py-3 border-b border-[#F1F5F9] hover:bg-[#F8FAFC] ${!it.read ? "bg-primary-light/40" : ""}`}>
                        <div className="text-sm font-medium text-navy">{it.title}</div>
                        <div className="text-xs text-[#64748B] truncate">{it.message}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="relative">
              <button onClick={() => setUserMenu((v) => !v)} className="flex items-center gap-2" data-testid="user-chip">
                <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-white text-xs font-bold">{initials}</div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-sm font-semibold text-navy">{user?.name}</div>
                  <div className="text-xs text-[#64748B]">{user?.active_position}</div>
                </div>
                <ChevronDown size={16} className="text-[#94A3B8] hidden sm:block" />
              </button>
              {userMenu && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-dropdown border border-[#E2E8F0] z-50 scale-in py-1">
                  <button onClick={() => { nav("/profile"); setUserMenu(false); }} className="w-full text-left px-4 py-2.5 text-sm text-ink hover:bg-[#F8FAFC] flex items-center gap-2"><UserCircle size={16} /> Profil</button>
                  <button onClick={() => { nav("/security"); setUserMenu(false); }} className="w-full text-left px-4 py-2.5 text-sm text-ink hover:bg-[#F8FAFC] flex items-center gap-2"><KeyRound size={16} /> Keamanan & PIN</button>
                  <button onClick={() => setLogoutOpen(true)} className="w-full text-left px-4 py-2.5 text-sm text-[#DC2626] hover:bg-[#FEF2F2] flex items-center gap-2" data-testid="menu-logout"><LogOut size={16} /> Keluar</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 pb-24 lg:pb-8 fade-in">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E2E8F0] flex justify-around py-2" style={{ boxShadow: "0 -4px 16px rgba(0,0,0,0.05)" }}>
        {MOBILE_NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === "/"} data-testid={`mnav-${n.label.toLowerCase()}`}
            className={({ isActive }) => `flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] ${isActive ? "text-primary" : "text-[#64748B]"}`}>
            <n.icon size={20} />{n.label}
          </NavLink>
        ))}
      </nav>

      <Modal open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Konfirmasi Keluar" size="sm"
        footer={<><Button variant="outline" onClick={() => setLogoutOpen(false)}>Batal</Button>
          <Button variant="danger" onClick={doLogout} data-testid="confirm-logout">Keluar</Button></>}>
        <p className="text-sm text-[#475569]">Anda yakin ingin keluar dari sistem?</p>
      </Modal>
    </div>
  );
}
