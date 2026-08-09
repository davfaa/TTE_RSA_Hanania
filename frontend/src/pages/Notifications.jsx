import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { PageHeader, Card, Spinner, EmptyState, Button } from "../lib/ui";
import { Bell } from "lucide-react";

export default function Notifications() {
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const load = async () => { const { data } = await api.get("/notifications"); setData(data); };
  useEffect(() => { load(); }, []);
  const markAll = async () => { await api.post("/notifications/read-all"); load(); };

  if (!data) return <Spinner />;
  return (
    <div>
      <PageHeader title="Notifikasi" desc={`${data.unread} notifikasi belum dibaca`}
        actions={<Button variant="outline" onClick={markAll} data-testid="mark-all">Tandai semua dibaca</Button>} />
      {data.items.length === 0 ? <Card><EmptyState title="Tidak ada notifikasi" icon={Bell} /></Card> : (
        <Card className="divide-y divide-[#F1F5F9]">
          {data.items.map((it) => (
            <button key={it.id} onClick={async () => { await api.post(`/notifications/${it.id}/read`); if (it.document_id) nav(`/documents/${it.document_id}`); else load(); }}
              className={`w-full text-left px-5 py-4 hover:bg-[#F8FAFC] flex gap-3 ${!it.read ? "bg-primary-light/30" : ""}`}>
              <div className="w-9 h-9 rounded-lg bg-primary-light flex items-center justify-center shrink-0"><Bell size={16} className="text-primary" /></div>
              <div className="flex-1"><div className="text-sm font-medium text-navy">{it.title}</div>
                <div className="text-sm text-[#64748B]">{it.message}</div>
                <div className="text-xs text-[#94A3B8] mt-0.5">{new Date(it.created_at).toLocaleString("id-ID")}</div></div>
              {!it.read && <span className="w-2 h-2 rounded-full bg-primary mt-2" />}
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
