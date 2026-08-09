import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { ToastProvider, Spinner } from "./lib/ui";
import Layout from "./components/Layout";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Documents from "./pages/Documents";
import DocumentDetail from "./pages/DocumentDetail";
import Generator from "./pages/Generator";
import ApprovalSigning from "./pages/ApprovalSigning";
import Archive from "./pages/Archive";
import Verification from "./pages/Verification";
import Reports from "./pages/Reports";
import Templates from "./pages/Templates";
import Users from "./pages/Users";
import RolesPermissions from "./pages/RolesPermissions";
import Positions from "./pages/Positions";
import SigningAuthority from "./pages/SigningAuthority";
import Numbering from "./pages/Numbering";
import Audit from "./pages/Audit";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import Security from "./pages/Security";
import UploadPDF from "./pages/UploadPDF";

function AccessDenied() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center" data-testid="access-denied">
      <div className="w-16 h-16 rounded-full bg-[#FEF2F2] flex items-center justify-center mb-4">
        <span className="text-3xl">🔒</span>
      </div>
      <h2 className="font-heading font-bold text-navy text-xl">Akses Ditolak</h2>
      <p className="text-sm text-[#64748B] mt-1 max-w-sm">Anda tidak memiliki izin untuk mengakses halaman ini. Hubungi administrator jika ini sebuah kekeliruan.</p>
    </div>
  );
}

function Protected({ children, perm }) {
  const { user, loading, can } = useAuth();
  if (loading || user === null) return <div className="min-h-screen flex items-center justify-center"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (perm && !can(perm)) return <Layout><AccessDenied /></Layout>;
  return <Layout>{children}</Layout>;
}

const R = (el, perm) => <Protected perm={perm}>{el}</Protected>;

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={R(<Dashboard />)} />
            <Route path="/documents" element={R(<Documents />, "VIEW_DOCUMENTS")} />
            <Route path="/documents/:id" element={R(<DocumentDetail />, "VIEW_DOCUMENTS")} />
            <Route path="/generator" element={R(<Generator />, "CREATE_DOCUMENT")} />
            <Route path="/upload" element={R(<UploadPDF />, "UPLOAD_DOCUMENT")} />
            <Route path="/approval" element={R(<ApprovalSigning />, "VIEW_DOCUMENTS")} />
            <Route path="/archive" element={R(<Archive />, "VIEW_ARCHIVE")} />
            <Route path="/verification" element={R(<Verification />)} />
            <Route path="/reports" element={R(<Reports />, "GENERATE_REPORT")} />
            <Route path="/templates" element={R(<Templates />, "CREATE_TEMPLATE")} />
            <Route path="/users" element={R(<Users />, "MANAGE_USERS")} />
            <Route path="/roles" element={R(<RolesPermissions />, "MANAGE_ROLES")} />
            <Route path="/positions" element={R(<Positions />, "MANAGE_POSITIONS")} />
            <Route path="/signing-authority" element={R(<SigningAuthority />, "MANAGE_SIGNING_AUTHORITY")} />
            <Route path="/numbering" element={R(<Numbering />, "MANAGE_NUMBERING")} />
            <Route path="/audit" element={R(<Audit />, "VIEW_AUDIT")} />
            <Route path="/notifications" element={R(<Notifications />)} />
            <Route path="/profile" element={R(<Profile />)} />
            <Route path="/settings" element={R(<Settings />)} />
            <Route path="/security" element={R(<Security />)} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
