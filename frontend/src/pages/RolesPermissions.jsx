import React, { useEffect, useState } from "react";
import api, { apiError } from "../lib/api";
import { PageHeader, Card, Spinner, useToast, Button } from "../lib/ui";
import { Check, X } from "lucide-react";

export default function RolesPermissions() {
  const toast = useToast();
  const [perms, setPerms] = useState([]);
  const [roles, setRoles] = useState(null);
  const [dirty, setDirty] = useState({});

  const load = async () => {
    const [{ data: p }, { data: r }] = await Promise.all([api.get("/permissions"), api.get("/roles")]);
    setPerms(p.permissions);
    const map = {}; r.forEach((role) => (map[role.name] = new Set(role.permissions)));
    setRoles(map);
  };
  useEffect(() => { load(); }, []);

  const toggle = (role, perm) => {
    setRoles((prev) => {
      const s = new Set(prev[role]); s.has(perm) ? s.delete(perm) : s.add(perm);
      return { ...prev, [role]: s };
    });
    setDirty((d) => ({ ...d, [role]: true }));
  };
  const save = async (role) => {
    try { await api.post("/roles", { name: role, permissions: [...roles[role]] }); toast.success(`Peran ${role} disimpan`); setDirty((d) => ({ ...d, [role]: false })); }
    catch (e) { toast.error(apiError(e)); }
  };

  if (!roles) return <Spinner />;
  const roleNames = Object.keys(roles);

  return (
    <div>
      <PageHeader title="Role & Permission" desc="Matriks izin per peran. Perubahan dicatat di audit trail." />
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F8FAFC]"><tr>
            <th className="text-left font-semibold px-4 py-3 text-[#475569] sticky left-0 bg-[#F8FAFC]">Permission</th>
            {roleNames.map((r) => <th key={r} className="px-3 py-3 text-[#475569] font-semibold text-xs whitespace-nowrap">{r}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {perms.map((p) => (
              <tr key={p} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-2.5 font-mono text-xs text-navy sticky left-0 bg-white">{p}</td>
                {roleNames.map((r) => (
                  <td key={r} className="px-3 py-2.5 text-center">
                    <button onClick={() => toggle(r, p)} data-testid={`perm-${r}-${p}`}
                      className={`w-6 h-6 rounded-md inline-flex items-center justify-center ${roles[r].has(p) ? "bg-[#16A34A] text-white" : "bg-[#F1F5F9] text-[#CBD5E1]"}`}>
                      {roles[r].has(p) ? <Check size={14} /> : <X size={14} />}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
            <tr><td className="px-4 py-3 sticky left-0 bg-white"></td>
              {roleNames.map((r) => <td key={r} className="px-3 py-3 text-center">{dirty[r] && <Button size="sm" onClick={() => save(r)} data-testid={`save-role-${r}`}>Simpan</Button>}</td>)}
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}
