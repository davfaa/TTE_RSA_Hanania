"""PDF generation with ReportLab: Rumah Hanania letterhead + document body + signature/stamp."""
import io
import os
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable, Image,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT

from core.config import CLINIC, STORAGE_ROOT

NAVY = colors.HexColor("#0F1F3D")
PRIMARY = colors.HexColor("#2563EB")
LILAC = colors.HexColor("#8B5FBF")
GRAY = colors.HexColor("#475569")


def _styles():
    ss = getSampleStyleSheet()
    ss.add(ParagraphStyle("ClinicName", fontName="Helvetica-Bold", fontSize=16, textColor=NAVY, leading=20))
    ss.add(ParagraphStyle("ClinicAddr", fontName="Helvetica", fontSize=8.5, textColor=GRAY, leading=12))
    ss.add(ParagraphStyle("DocTitle", fontName="Helvetica-Bold", fontSize=13, textColor=NAVY, alignment=TA_CENTER, leading=16, spaceBefore=6, spaceAfter=2))
    ss.add(ParagraphStyle("DocNum", fontName="Helvetica", fontSize=9.5, textColor=GRAY, alignment=TA_CENTER, spaceAfter=8))
    ss.add(ParagraphStyle("Body2", fontName="Helvetica", fontSize=10.5, textColor=colors.HexColor("#172033"), leading=16))
    ss.add(ParagraphStyle("Label", fontName="Helvetica", fontSize=10, textColor=GRAY))
    return ss


def build_document_pdf(doc: dict, version: dict, signatures=None) -> bytes:
    signatures = signatures or []
    buf = io.BytesIO()
    pdf = SimpleDocTemplate(buf, pagesize=A4, topMargin=18 * mm, bottomMargin=18 * mm,
                            leftMargin=22 * mm, rightMargin=22 * mm, title=doc.get("title", "Dokumen"))
    ss = _styles()
    story = []

    # Letterhead
    logo_path = os.path.join(STORAGE_ROOT, "logo.png")
    header_cells = []
    if os.path.exists(logo_path):
        header_cells.append(Image(logo_path, width=20 * mm, height=20 * mm))
    else:
        header_cells.append(Paragraph("RH", ss["ClinicName"]))
    header_cells.append(Paragraph(
        f"<b>{CLINIC['name']}</b><br/><font size=8.5 color='#475569'>{CLINIC['address']}<br/>"
        f"Telp: {CLINIC['phone']} &nbsp;•&nbsp; {CLINIC['email']}</font>", ss["ClinicName"]))
    t = Table([header_cells], colWidths=[24 * mm, None])
    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story.append(t)
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", thickness=2, color=NAVY, spaceAfter=2))
    story.append(HRFlowable(width="100%", thickness=0.8, color=LILAC, spaceAfter=10))

    # Title + number
    story.append(Paragraph((doc.get("title") or "DOKUMEN").upper(), ss["DocTitle"]))
    if doc.get("document_number"):
        story.append(Paragraph(f"Nomor: {doc['document_number']}", ss["DocNum"]))
    story.append(Spacer(1, 6))

    # Body: rendered content lines
    content = version.get("content_rendered") or version.get("content_html") or ""
    for line in content.replace("<br>", "\n").replace("<br/>", "\n").split("\n"):
        line = line.strip()
        if line:
            story.append(Paragraph(line, ss["Body2"]))
        else:
            story.append(Spacer(1, 6))

    story.append(Spacer(1, 24))

    # Signature area
    date_str = datetime.now().strftime("%d %B %Y")
    sig_lines = [[Paragraph(f"Kota Bogor, {date_str}", ss["Body2"])]]
    if signatures:
        s = signatures[-1]
        block = (f"<b>{s.get('position','')}</b><br/><br/>"
                 f"<font color='#16A34A'>✔ Ditandatangani secara digital (RSA/SHA-256)</font><br/>"
                 f"<font size=8 color='#475569'>ID: {s.get('public_key_id','')[:16]}<br/>"
                 f"{s.get('timestamp','')}</font><br/><br/><b>{s.get('signer_name','')}</b>")
    else:
        block = "Penanda Tangan,<br/><br/><br/><br/><br/>(............................)"
    sig_lines.append([Paragraph(block, ss["Body2"])])
    st = Table(sig_lines, colWidths=[None])
    st.hAlign = "RIGHT"
    st.setStyle(TableStyle([("ALIGN", (0, 0), (-1, -1), "RIGHT"), ("LEFTPADDING", (0, 0), (-1, -1), 0)]))
    story.append(st)

    story.append(Spacer(1, 20))
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#CBD5E1")))
    story.append(Paragraph(
        f"<font size=7 color='#94A3B8'>Dokumen ini dihasilkan oleh Sistem Persuratan Digital Rumah Hanania. "
        f"Versi v{version.get('version', 1)}. Prototipe tanda tangan RSA/SHA-256 — bukan TTE tersertifikasi.</font>",
        ss["Label"]))

    pdf.build(story)
    return buf.getvalue()
