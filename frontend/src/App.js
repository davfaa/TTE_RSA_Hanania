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

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading || user === null) return <div className="min-h-screen flex items-center justify-center"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

const R = (el) => <Protected>{el}</Protected>;

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={R(<Dashboard />)} />
            <Route path="/documents" element={R(<Documents />)} />
            <Route path="/documents/:id" element={R(<DocumentDetail />)} />
            <Route path="/generator" element={R(<Generator />)} />
            <Route path="/upload" element={R(<UploadPDF />)} />
            <Route path="/approval" element={R(<ApprovalSigning />)} />
            <Route path="/archive" element={R(<Archive />)} />
            <Route path="/verification" element={R(<Verification />)} />
            <Route path="/reports" element={R(<Reports />)} />
            <Route path="/templates" element={R(<Templates />)} />
            <Route path="/users" element={R(<Users />)} />
            <Route path="/roles" element={R(<RolesPermissions />)} />
            <Route path="/positions" element={R(<Positions />)} />
            <Route path="/signing-authority" element={R(<SigningAuthority />)} />
            <Route path="/numbering" element={R(<Numbering />)} />
            <Route path="/audit" element={R(<Audit />)} />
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
