import React, { createContext, useContext, useState, useCallback } from "react";
import { X, CheckCircle2, AlertCircle, Loader2, Inbox } from "lucide-react";

// ---------------- Toast ----------------
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = "success") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  const toast = {
    success: (m) => push(m, "success"),
    error: (m) => push(m, "error"),
    info: (m) => push(m, "info"),
  };
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="fixed top-4 right-4 z-[100] space-y-2" data-testid="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`scale-in flex items-center gap-2 rounded-lg px-4 py-3 shadow-floating text-sm font-medium max-w-sm
            ${t.type === "success" ? "bg-white border border-[#16A34A]/30 text-[#16A34A]" :
              t.type === "error" ? "bg-white border border-[#DC2626]/30 text-[#DC2626]" :
              "bg-white border border-[#2563EB]/30 text-[#2563EB]"}`}>
            {t.type === "error" ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <span className="text-ink">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------------- Button ----------------
export function Button({ variant = "primary", size = "md", className = "", children, loading, ...props }) {
  const base = "inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-primary/30";
  const sizes = { sm: "text-sm px-3 py-1.5", md: "text-sm px-4 py-2.5", lg: "text-base px-5 py-3" };
  const variants = {
    primary: "bg-primary text-white hover:bg-primary-hover",
    accent: "bg-accent text-white hover:bg-accent-hover",
    outline: "border border-[#E2E8F0] bg-white text-ink hover:bg-[#F8FAFC]",
    ghost: "text-[#475569] hover:bg-[#F1F5F9]",
    danger: "bg-[#DC2626] text-white hover:bg-[#B91C1C]",
    success: "bg-[#16A34A] text-white hover:bg-[#15803D]",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

// ---------------- Card ----------------
export function Card({ className = "", children, ...p }) {
  return <div className={`bg-white border border-[#E2E8F0] rounded-xl shadow-card ${className}`} {...p}>{children}</div>;
}

// ---------------- Inputs ----------------
export function Input({ label, error, className = "", ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-[#475569] mb-1.5">{label}</span>}
      <input className={`w-full rounded-md border ${error ? "border-[#DC2626]" : "border-[#E2E8F0]"} bg-white px-3 py-2.5 text-sm text-ink
        placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${className}`} {...props} />
      {error && <span className="mt-1 block text-xs text-[#DC2626]">{error}</span>}
    </label>
  );
}

export function Textarea({ label, className = "", ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-[#475569] mb-1.5">{label}</span>}
      <textarea className={`w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-ink
        focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${className}`} {...props} />
    </label>
  );
}

export function Select({ label, children, className = "", ...props }) {
  return (
    <label className="block">
      {label && <span className="block text-sm font-medium text-[#475569] mb-1.5">{label}</span>}
      <select className={`w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2.5 text-sm text-ink
        focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary ${className}`} {...props}>
        {children}
      </select>
    </label>
  );
}

// ---------------- Status Badge ----------------
const STATUS_MAP = {
  DRAFT: ["#64748B", "#F1F5F9", "Draft"],
  MENUNGGU_REVIEW: ["#F59E0B", "#FFFBEB", "Menunggu Review"],
  MENUNGGU_TTD: ["#2563EB", "#EFF6FF", "Menunggu TTD"],
  DITANDATANGANI: ["#16A34A", "#F0FDF4", "Ditandatangani"],
  DITOLAK: ["#DC2626", "#FEF2F2", "Ditolak"],
  DIREVISI: ["#8B5FBF", "#F5F3F9", "Direvisi"],
  DIARSIPKAN: ["#0F1F3D", "#E2E8F0", "Diarsipkan"],
  FINAL: ["#16A34A", "#F0FDF4", "Final"],
};
export function StatusBadge({ status }) {
  const [color, bg, label] = STATUS_MAP[status] || ["#64748B", "#F1F5F9", status];
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ color, backgroundColor: bg }} data-testid={`status-${status}`}>{label}</span>
  );
}

// ---------------- Modal ----------------
export function Modal({ open, onClose, title, children, footer, size = "md" }) {
  if (!open) return null;
  const w = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-navy/40 p-0 sm:p-4" onClick={onClose}>
      <div className={`scale-in bg-white w-full ${w} rounded-t-2xl sm:rounded-xl shadow-floating max-h-[92vh] overflow-hidden flex flex-col`}
        onClick={(e) => e.stopPropagation()} data-testid="modal">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
          <h3 className="font-heading font-semibold text-navy">{title}</h3>
          <button onClick={onClose} className="text-[#94A3B8] hover:text-ink" data-testid="modal-close"><X size={20} /></button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-[#E2E8F0] flex justify-end gap-2 bg-[#F8FAFC]">{footer}</div>}
      </div>
    </div>
  );
}

// ---------------- States ----------------
export function Spinner({ label = "Memuat..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-[#64748B]" data-testid="loading-state">
      <Loader2 className="animate-spin mb-3 text-primary" size={28} />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ title = "Belum ada data", desc, action, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="empty-state">
      <div className="w-14 h-14 rounded-full bg-[#F1F5F9] flex items-center justify-center mb-3">
        <Icon className="text-[#94A3B8]" size={26} />
      </div>
      <p className="font-heading font-semibold text-navy">{title}</p>
      {desc && <p className="text-sm text-[#64748B] mt-1 max-w-sm">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="error-state">
      <AlertCircle className="text-[#DC2626] mb-3" size={28} />
      <p className="text-sm text-[#475569]">{message || "Gagal memuat data"}</p>
      {onRetry && <Button variant="outline" className="mt-4" onClick={onRetry}>Coba Lagi</Button>}
    </div>
  );
}

export function PageHeader({ title, desc, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-navy tracking-tight">{title}</h1>
        {desc && <p className="text-sm text-[#64748B] mt-1">{desc}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
