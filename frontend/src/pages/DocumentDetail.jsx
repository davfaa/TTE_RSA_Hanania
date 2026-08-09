import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { apiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Card, Button, Spinner, ErrorState, StatusBadge, Modal, Textarea, Input, useToast, EmptyState } from "../lib/ui";
import PdfPreview from "../components/PdfPreview";
import PinModal from "../components/PinModal";
import {
  Hash, Send, PenTool, CheckCircle2, XCircle, Archive as ArchiveIcon, History, Paperclip,
  ArrowLeft, ShieldCheck, Upload, Trash2, RotateCcw, BadgeCheck, Users as UsersIcon,
} from "lucide-react";

const TABS = [["detail", "Detail"], ["preview", "Pratinjau PDF"], ["versions", "Versi"], ["attachments", "Lampiran"], ["verify", "Verifikasi"]];

export default function DocumentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user, can } = useAuth();
  const toast = useToast();
  const [doc, setDoc] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("detail");
  const [pinOpen, setPinOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reviseOpen, setReviseOpen] = useState(false);
  const [reviseText, setReviseText] = useState("");
  const [signersOpen, setSignersOpen] = useState(false);
  const [allUsers, setAllUsers] = useState([]);
  const [chosen, setChosen] = useState([]);
  const [verify, setVerify] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setErr("");
    try { const { data } = await api.get(`/documents/${id}`); setDoc(data); }
    catch (e) { setErr(apiError(e)); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); await load(); }
    catch (e) { toast.error(apiError(e)); throw e; }
    finally { setBusy(false); }
  };

  const assignNumber = () => act(() => api.post(`/documents/${id}/assign-number`), "Nomor surat diberikan");
  const submit = () => act(() => api.post(`/documents/${id}/submit`), "Dikirim untuk persetujuan");
  const approve = () => act(() => api.post(`/documents/${id}/approve`, { note: "Disetujui" }), "Dokumen disetujui");
  const finalize = () => act(() => api.post(`/documents/${id}/finalize`), "Dokumen difinalisasi");
  const archive = () => act(() => api.post(`/documents/${id}/archive`), "Dokumen diarsipkan");
  const restore = () => act(() => api.post(`/documents/${id}/restore`), "Dokumen dipulihkan");

  const doReject = () => act(() => api.post(`/documents/${id}/reject`, { reason }), "Dokumen ditolak").then(() => { setRejectOpen(false); setReason(""); });
  const doRevise = () => act(() => api.post(`/documents/${id}/revise`, { change_description: reviseText || "Revisi", content_rendered: doc.versions[doc.versions.length - 1].content_rendered }), "Versi revisi dibuat").then(() => { setReviseOpen(false); setReviseText(""); });

  const openSigners = async () => {
    const { data } = await api.get("/users").catch(() => ({ data: [] }));
    setAllUsers(data.filter((u) => u.status === "active"));
    setChosen(doc.signers.map((s) => ({ user_id: s.user_id, name: s.name, position: s.position })));
    setSignersOpen(true);
  };
  const saveSigners = () => act(() => api.post(`/documents/${id}/signers`, { signers: chosen.map((c, i) => ({ ...c, sequence: i + 1 })) }), "Penanda tangan diperbarui").then(() => setSignersOpen(false));

  const doSign = async (pin) => {
    try {
      const { data } = await api.post(`/documents/${id}/sign`, { pin, position: user.active_position });
      toast.success("Dokumen berhasil ditandatangani");
      setPinOpen(false); await load(); setTab("verify");
      runVerify();
    } catch (e) { throw new Error(apiError(e)); }
  };

  const runVerify = async () => {
    setVerify(null);
    try { const { data } = await api.get(`/documents/${id}/verify`); setVerify(data); }
    catch (e) { toast.error(apiError(e)); }
  };
  useEffect(() => { if (tab === "verify") runVerify(); /* eslint-disable-next-line */ }, [tab]);

  if (err) return <ErrorState message={err} onRetry={load} />;
  if (!doc) return <Spinner />;

  const activePos = doc && (user.positions || []).find((p) => p.name === user.active_position);
  const hasAuthority = activePos?.signing_authority || (doc.signers || []).some((s) => s.user_id === user.id);
  const isMySignTurn = doc.status === "MENUNGGU_TTD" && can("SIGN_DOCUMENT");
  const version = doc.versions[doc.versions.length - 1];

  const meta = [
    ["Nomor Surat", doc.document_number || "Belum bernomor"],
    ["Jenis", doc.type], ["Perihal", doc.subject || "—"],
    ["Pembuat", doc.creator_name], ["Versi Saat Ini", `v${doc.current_version}`],
    ["Dibuat", new Date(doc.created_at).toLocaleString("id-ID")],
  ];

  return (
    <div>
      <button onClick={() => nav(-1)} className="flex items-center gap-1.5 text-sm text-[#64748B] hover:text-navy mb-4"><ArrowLeft size={16} /> Kembali</button>

      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-heading font-bold text-navy">{doc.title}</h1>
            <StatusBadge status={doc.status} />
          </div>
          <p className="text-sm text-[#64748B] mt-1 font-mono">{doc.document_number || "Belum bernomor"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!doc.document_number && can("CREATE_DOCUMENT") && <Button variant="outline" onClick={assignNumber} loading={busy} data-testid="assign-number"><Hash size={15} /> Beri Nomor</Button>}
          {can("EDIT_DOCUMENT") && ["DRAFT", "DIREVISI"].includes(doc.status) && <Button variant="outline" onClick={openSigners} data-testid="set-signers"><UsersIcon size={15} /> Penanda Tangan</Button>}
          {can("CREATE_DOCUMENT") && ["DRAFT", "DIREVISI"].includes(doc.status) && <Button onClick={submit} loading={busy} data-testid="submit-approval"><Send size={15} /> Kirim Approval</Button>}
          {isMySignTurn && <Button variant="success" onClick={() => setPinOpen(true)} data-testid="sign-btn"><PenTool size={15} /> Tanda Tangani</Button>}
          {can("APPROVE_DOCUMENT") && doc.status === "MENUNGGU_TTD" && <Button variant="outline" onClick={approve} loading={busy} data-testid="approve-btn"><CheckCircle2 size={15} /> Setujui</Button>}
          {can("REJECT_DOCUMENT") && doc.status === "MENUNGGU_TTD" && <Button variant="outline" onClick={() => setRejectOpen(true)} data-testid="reject-btn"><XCircle size={15} /> Tolak</Button>}
          {doc.status === "DITANDATANGANI" && can("SIGN_DOCUMENT") && <Button onClick={finalize} loading={busy} data-testid="finalize-btn"><BadgeCheck size={15} /> Finalisasi</Button>}
          {can("EDIT_DOCUMENT") && ["FINAL", "DITANDATANGANI", "DITOLAK"].includes(doc.status) && <Button variant="outline" onClick={() => setReviseOpen(true)} data-testid="revise-btn"><RotateCcw size={15} /> Buat Revisi</Button>}
          {can("ARCHIVE_DOCUMENT") && !doc.archived && ["FINAL", "DITANDATANGANI"].includes(doc.status) && <Button variant="ghost" onClick={archive} loading={busy} data-testid="archive-btn"><ArchiveIcon size={15} /> Arsipkan</Button>}
          {can("ARCHIVE_DOCUMENT") && doc.archived && <Button variant="ghost" onClick={restore} loading={busy}><RotateCcw size={15} /> Pulihkan</Button>}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#E2E8F0] mb-5 overflow-x-auto">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} data-testid={`tab-${k}`}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab === k ? "border-primary text-primary" : "border-transparent text-[#64748B] hover:text-navy"}`}>{l}</button>
        ))}
      </div>

      {tab === "detail" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-5">
            <h3 className="font-heading font-semibold text-navy mb-4">Isi Dokumen (v{doc.current_version})</h3>
            <div className="rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] p-5 text-sm whitespace-pre-wrap leading-relaxed text-ink min-h-[200px]">
              {version.content_rendered || "—"}
            </div>
          </Card>
          <div className="space-y-6">
            <Card className="p-5">
              <h3 className="font-heading font-semibold text-navy mb-3">Metadata</h3>
              <div className="space-y-2 text-sm">
                {meta.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><span className="text-[#64748B]">{k}</span><span className="text-navy font-medium text-right">{v}</span></div>)}
              </div>
            </Card>
            <Card className="p-5">
              <h3 className="font-heading font-semibold text-navy mb-3">Penanda Tangan</h3>
              {(doc.signers || []).length === 0 ? <p className="text-sm text-[#94A3B8]">Belum ditentukan</p> : (
                <div className="space-y-2">
                  {doc.signers.map((s, i) => (
                    <div key={i} className="flex items-center gap-3 text-sm">
                      <span className="w-6 h-6 rounded-full bg-[#F1F5F9] flex items-center justify-center text-xs font-bold text-[#64748B]">{i + 1}</span>
                      <div className="flex-1"><div className="font-medium text-navy">{s.name}</div><div className="text-xs text-[#94A3B8]">{s.position}</div></div>
                      {s.status === "completed" ? <CheckCircle2 size={16} className="text-[#16A34A]" /> : <span className="text-xs text-[#F59E0B]">Menunggu</span>}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === "preview" && <Card className="p-5"><PdfPreview documentId={id} /></Card>}

      {tab === "versions" && (
        <Card className="p-5">
          <h3 className="font-heading font-semibold text-navy mb-4 flex items-center gap-2"><History size={18} /> Riwayat Versi</h3>
          <div className="space-y-3">
            {doc.versions.slice().reverse().map((v) => (
              <div key={v.version} className="flex gap-4 p-4 rounded-lg border border-[#E2E8F0]">
                <div className="w-10 h-10 rounded-lg bg-primary-light flex items-center justify-center font-heading font-bold text-primary shrink-0">v{v.version}</div>
                <div className="flex-1">
                  <div className="font-medium text-navy">{v.change_description}</div>
                  <div className="text-xs text-[#94A3B8]">{v.created_by_name} · {new Date(v.created_at).toLocaleString("id-ID")}</div>
                  <div className="mt-1"><StatusBadge status={v.status} /> {v.signature_status === "signed" && <span className="text-xs text-[#16A34A] ml-2">✔ Ditandatangani</span>}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "attachments" && <AttachmentsTab doc={doc} id={id} reload={load} can={can} toast={toast} />}

      {tab === "verify" && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-semibold text-navy flex items-center gap-2"><ShieldCheck size={18} /> Verifikasi Tanda Tangan & Integritas</h3>
            <Button variant="outline" size="sm" onClick={runVerify}>Verifikasi Ulang</Button>
          </div>
          {!verify ? <Spinner label="Memverifikasi..." /> : verify.results.length === 0 ? (
            <EmptyState title="Belum ditandatangani" desc="Dokumen ini belum memiliki tanda tangan digital." icon={ShieldCheck} />
          ) : (
            <div>
              <div className={`rounded-lg p-4 mb-4 flex items-center gap-3 ${verify.signature_valid ? "bg-[#F0FDF4] border border-[#16A34A]/20" : "bg-[#FEF2F2] border border-[#DC2626]/20"}`} data-testid="verify-result">
                {verify.signature_valid ? <CheckCircle2 className="text-[#16A34A]" size={24} /> : <XCircle className="text-[#DC2626]" size={24} />}
                <div>
                  <div className={`font-heading font-semibold ${verify.signature_valid ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                    {verify.signature_valid ? "Tanda Tangan Valid" : "Tanda Tangan Tidak Valid"}
                  </div>
                  <div className="text-sm text-[#475569]">{verify.integrity_verified ? "Integritas dokumen terverifikasi" : "Pemeriksaan integritas gagal — dokumen mungkin telah diubah"}</div>
                </div>
              </div>
              {verify.results.map((r, i) => (
                <div key={i} className="rounded-lg border border-[#E2E8F0] p-4 mb-2 text-sm grid grid-cols-2 gap-y-2">
                  <div><span className="text-[#94A3B8]">Penanda tangan</span><div className="font-medium text-navy">{r.signer}</div></div>
                  <div><span className="text-[#94A3B8]">Jabatan</span><div className="font-medium text-navy">{r.position}</div></div>
                  <div><span className="text-[#94A3B8]">Algoritma</span><div className="font-medium text-navy">{r.algorithm} / {r.hash_algorithm}</div></div>
                  <div><span className="text-[#94A3B8]">Versi</span><div className="font-medium text-navy">v{r.version}</div></div>
                  <div><span className="text-[#94A3B8]">Waktu</span><div className="font-medium text-navy">{new Date(r.timestamp).toLocaleString("id-ID")}</div></div>
                  <div><span className="text-[#94A3B8]">Public Key ID</span><div className="font-mono text-xs text-navy break-all">{r.public_key_id}</div></div>
                  <div className="col-span-2 flex gap-4">
                    <span className={r.signature_valid ? "text-[#16A34A]" : "text-[#DC2626]"}>● Signature {r.signature_valid ? "Valid" : "Invalid"}</span>
                    <span className={r.integrity_verified ? "text-[#16A34A]" : "text-[#DC2626]"}>● Integrity {r.integrity_verified ? "Verified" : "Failed"}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <PinModal open={pinOpen} onClose={() => setPinOpen(false)} onConfirm={doSign}
        signer={user.name} position={user.active_position} authority={hasAuthority} />

      <Modal open={rejectOpen} onClose={() => setRejectOpen(false)} title="Tolak Dokumen" size="sm"
        footer={<><Button variant="outline" onClick={() => setRejectOpen(false)}>Batal</Button><Button variant="danger" onClick={doReject} loading={busy} data-testid="confirm-reject">Tolak</Button></>}>
        <Textarea label="Alasan penolakan" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} data-testid="reject-reason" />
      </Modal>

      <Modal open={reviseOpen} onClose={() => setReviseOpen(false)} title="Buat Versi Revisi" size="sm"
        footer={<><Button variant="outline" onClick={() => setReviseOpen(false)}>Batal</Button><Button onClick={doRevise} loading={busy} data-testid="confirm-revise">Buat Revisi</Button></>}>
        <p className="text-sm text-[#64748B] mb-3">Versi baru akan dibuat. Versi lama tetap tersimpan dan tidak dihapus.</p>
        <Input label="Deskripsi perubahan" value={reviseText} onChange={(e) => setReviseText(e.target.value)} data-testid="revise-desc" />
      </Modal>

      <Modal open={signersOpen} onClose={() => setSignersOpen(false)} title="Tentukan Penanda Tangan"
        footer={<><Button variant="outline" onClick={() => setSignersOpen(false)}>Batal</Button><Button onClick={saveSigners} loading={busy} data-testid="save-signers">Simpan</Button></>}>
        <p className="text-sm text-[#64748B] mb-3">Pilih pengguna berwenang beserta jabatan aktifnya. Urutan sesuai pemilihan.</p>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {allUsers.map((u) => {
            const sel = chosen.find((c) => c.user_id === u.id);
            return (
              <label key={u.id} className="flex items-center gap-3 p-2 rounded-md border border-[#E2E8F0] cursor-pointer hover:bg-[#F8FAFC]">
                <input type="checkbox" checked={!!sel} data-testid={`signer-${u.id}`}
                  onChange={(e) => {
                    if (e.target.checked) setChosen([...chosen, { user_id: u.id, name: u.name, position: u.active_position || (u.positions?.[0]?.name) }]);
                    else setChosen(chosen.filter((c) => c.user_id !== u.id));
                  }} />
                <div className="flex-1"><div className="text-sm font-medium text-navy">{u.name}</div><div className="text-xs text-[#94A3B8]">{u.active_position}</div></div>
              </label>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}

function AttachmentsTab({ doc, id, reload, can, toast }) {
  const [uploading, setUploading] = useState(false);
  const upload = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    setUploading(true);
    try { await api.post(`/documents/${id}/attachments`, fd); toast.success("Lampiran diunggah"); reload(); }
    catch (err) { toast.error(apiError(err)); }
    finally { setUploading(false); e.target.value = ""; }
  };
  const del = async (aid) => { try { await api.delete(`/documents/${id}/attachments/${aid}`); toast.success("Lampiran dihapus"); reload(); } catch (e) { toast.error(apiError(e)); } };
  const download = async (aid) => {
    const res = await api.get(`/documents/${id}/attachments/${aid}`, { responseType: "blob" });
    const url = URL.createObjectURL(res.data); const a = document.createElement("a"); a.href = url; a.download = aid; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-semibold text-navy flex items-center gap-2"><Paperclip size={18} /> Lampiran</h3>
        {can("UPLOAD_DOCUMENT") && (
          <label className="inline-flex items-center gap-2 text-sm bg-primary text-white rounded-md px-4 py-2.5 cursor-pointer hover:bg-primary-hover" data-testid="upload-attachment">
            <Upload size={15} /> {uploading ? "Mengunggah..." : "Unggah"}
            <input type="file" className="hidden" onChange={upload} disabled={uploading} />
          </label>
        )}
      </div>
      {(doc.attachments || []).length === 0 ? <EmptyState title="Belum ada lampiran" icon={Paperclip} /> : (
        <div className="divide-y divide-[#F1F5F9]">
          {doc.attachments.map((a) => (
            <div key={a.id} className="flex items-center gap-3 py-3">
              <Paperclip size={16} className="text-[#94A3B8]" />
              <div className="flex-1 min-w-0"><div className="text-sm font-medium text-navy truncate">{a.filename}</div>
                <div className="text-xs text-[#94A3B8]">{(a.size / 1024).toFixed(0)} KB · {a.uploaded_by} · {new Date(a.uploaded_at).toLocaleString("id-ID")}</div></div>
              <Button variant="ghost" size="sm" onClick={() => download(a.id)}>Unduh</Button>
              {can("UPLOAD_DOCUMENT") && <Button variant="ghost" size="sm" onClick={() => del(a.id)}><Trash2 size={15} className="text-[#DC2626]" /></Button>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
