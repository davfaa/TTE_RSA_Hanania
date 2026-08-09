import React, { useEffect, useState, useCallback } from "react";
import api from "../lib/api";
import { PageHeader, Card, Spinner, EmptyState, Input } from "../lib/ui";
import { ScrollText } from "lucide-react";

export default function Audit() {
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const load = useCallback(async () => {
    const { data } = await api.get("/audit", { params: { q, page, page_size: 30 } });
    setData(data);
  }, [q, page]);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <PageHeader title="Audit Trail" desc="Catatan aktivitas sistem. Tidak dapat diubah melalui antarmuka." />
      <Card className="p-4 mb-4">
        <Input placeholder="Cari pengguna / aksi / resource..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} data-testid="audit-search" />
      </Card>
      {!data ? <Spinner /> : data.items.length === 0 ? <Card><EmptyState title="Belum ada log" icon={ScrollText} /></Card> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F8FAFC] text-[#475569]"><tr>{["Waktu", "Pengguna", "Aksi", "Resource", "Hasil"].map((h) => <th key={h} className="text-left font-semibold px-4 py-3">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {data.items.map((a) => (
                <tr key={a.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-2.5 text-[#64748B] whitespace-nowrap">{new Date(a.timestamp).toLocaleString("id-ID")}</td>
                  <td className="px-4 py-2.5 font-medium text-navy">{a.user_name}</td>
                  <td className="px-4 py-2.5"><span className="text-xs font-mono bg-primary-light text-primary px-2 py-0.5 rounded">{a.action}</span></td>
                  <td className="px-4 py-2.5 text-[#64748B]">{a.resource}</td>
                  <td className="px-4 py-2.5"><span className={`text-xs px-2 py-0.5 rounded-full ${a.result === "success" ? "bg-[#F0FDF4] text-[#16A34A]" : "bg-[#FEF2F2] text-[#DC2626]"}`}>{a.result}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
