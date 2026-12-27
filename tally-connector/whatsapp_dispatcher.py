"""
CA Kiran K. Shinde & Co. — WhatsApp Web Auto-Dispatcher (Python Bot)
Connects the Cloud Admin Panel (/api/tally/whatsapp) directly to your
logged-in Office WhatsApp Web so every framed message AND authentic
1:1 Tally Tax Invoice PDF is delivered automatically with ZERO page reloads.
"""

import argparse
import base64
import html as html_lib
import io
import json
import os
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(BASE_DIR, "config.json")
PROFILE_DIR = os.path.join(BASE_DIR, "wa_session_profile")
INVOICES_DIR = os.path.join(BASE_DIR, "generated_invoices")
LOG_PATH = os.path.join(BASE_DIR, "wa_bot_live.log")


def log(level: str, msg: str) -> None:
    now = datetime.now().strftime("%H:%M:%S")
    line = f"[{now}] [{level}] {msg}"
    print(line, flush=True)
    try:
        with open(LOG_PATH, "a", encoding="utf-8", errors="replace") as lf:
            lf.write(line + "\n")
    except Exception:
        pass


def load_config() -> dict:
    defaults = {
        "siteUrl": "https://kirankshinde-co.vercel.app",
        "bridgeToken": os.environ.get("TALLY_BRIDGE_TOKEN", ""),
        "pollIntervalSeconds": 4,
    }
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                defaults.update({k: v for k, v in data.items() if v})
        except Exception as exc:
            log("WARN", f"Could not read config.json ({exc}), using defaults.")
    return defaults


def clean_phone(phone: str) -> str:
    digits = re.sub(r"\D", "", str(phone or ""))
    if len(digits) == 11 and digits.startswith("0"):
        digits = "91" + digits[1:]
    elif len(digits) == 10:
        digits = "91" + digits
    return digits


def number_to_words_inr(amount: float) -> str:
    num = int(round(float(amount or 0)))
    if num <= 0:
        return "INR Zero Only"

    ones = [
        "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
        "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
        "Seventeen", "Eighteen", "Nineteen",
    ]
    tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

    def two_digits(n: int) -> str:
        if n < 20:
            return ones[n]
        return f"{tens[n // 10]} {ones[n % 10]}".strip()

    crores = (num // 10000000) % 100
    lakhs = (num // 100000) % 100
    thousands = (num // 1000) % 100
    hundreds = (num // 100) % 10
    rest = num % 100

    parts = []
    if crores:
        parts.append(f"{two_digits(crores)} Crore")
    if lakhs:
        parts.append(f"{two_digits(lakhs)} Lakh")
    if thousands:
        parts.append(f"{two_digits(thousands)} Thousand")
    if hundreds:
        parts.append(f"{ones[hundreds]} Hundred")
    if rest:
        prefix = "and " if parts else ""
        parts.append(f"{prefix}{two_digits(rest)}")

    return f"INR {' '.join(parts)} Only"


def make_upi_qr_data_uri(upi_uri: str) -> str:
    try:
        import segno
        qr = segno.make(upi_uri, error="m")
        buf = io.BytesIO()
        qr.save(buf, kind="svg", scale=4, border=1, xmldecl=False)
        b64 = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/svg+xml;base64,{b64}"
    except Exception:
        encoded = urllib.parse.quote(upi_uri)
        return f"https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=2&data={encoded}"


def build_tally_invoice_html(item: dict) -> str:
    invoice_id = str(item.get("invoiceId") or item.get("sourceId") or "INV-BILL").strip()
    client_name = str(item.get("clientName") or item.get("client") or "Valued Client").strip()
    amount = float(item.get("amount") or 0)
    service = str(item.get("service") or "Statutory Compliance & Professional CA Consultancy Fees").strip()
    date_str = str(item.get("date") or datetime.now().strftime("%d/%m/%Y")).strip()
    voucher_no = str(item.get("voucherNo") or re.sub(r"\D", "", invoice_id) or "529").strip()

    formatted_amt = f"{amount:,.2f}"
    in_words = number_to_words_inr(amount)
    upi_uri = (
        f"upi://pay?pa=7506647791@hdfcbank"
        f"&pn=CA%20Kiran%20K%20Shinde%20and%20Co"
        f"&am={int(round(amount)) if amount.is_integer() else amount}"
        f"&cu=INR&tn={urllib.parse.quote('Fee Inv ' + invoice_id)}"
    )
    qr_src = make_upi_qr_data_uri(upi_uri)

    e_client = html_lib.escape(client_name)
    e_inv = html_lib.escape(invoice_id)
    e_vch = html_lib.escape(voucher_no)
    e_date = html_lib.escape(date_str)
    e_srv = html_lib.escape(service)
    e_words = html_lib.escape(in_words)

    return f"""<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Invoice {e_inv}</title>
<style>
  @page {{ size: A4; margin: 12mm; }}
  body {{ font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 8px; color: #000; font-size: 12px; line-height: 1.4; background: #fff; }}
  .sheet {{ border: 2px solid #000; width: 100%; box-sizing: border-box; }}
  .top-title {{ text-align: center; font-weight: 800; font-size: 16px; letter-spacing: 1.5px; padding: 7px 0; border-bottom: 1.5px solid #000; background: #f8fafc; }}
  .split {{ display: flex; border-bottom: 1px solid #000; }}
  .left-col {{ width: 52%; border-right: 1px solid #000; display: flex; flex-direction: column; }}
  .right-col {{ width: 48%; }}
  .pad {{ padding: 8px 10px; }}
  .bb {{ border-bottom: 1px solid #000; }}
  .meta-table {{ width: 100%; border-collapse: collapse; font-size: 11px; }}
  .meta-table td {{ border-bottom: 1px solid #000; border-right: 1px solid #000; padding: 5px 7px; vertical-align: top; width: 50%; }}
  .meta-table td:last-child {{ border-right: none; }}
  .meta-table tr:last-child td {{ border-bottom: none; }}
  .lbl {{ color: #555; font-size: 10px; display: block; }}
  .items-table {{ width: 100%; border-collapse: collapse; font-size: 12px; }}
  .items-table th {{ background: #f1f5f9; border-bottom: 1px solid #000; border-right: 1px solid #000; padding: 6px 8px; font-size: 11px; text-align: left; }}
  .items-table td {{ border-right: 1px solid #000; padding: 8px; vertical-align: top; }}
  .items-table th:last-child, .items-table td:last-child {{ border-right: none; }}
  .num {{ text-align: right; }}
  .ctr {{ text-align: center; }}
  .pay-strip {{ display: flex; align-items: center; justify-content: space-between; background: #f0fdf4; border: 1px solid #86efac; border-radius: 6px; padding: 8px 10px; margin-top: 8px; }}
</style>
</head>
<body>
  <div class="sheet">
    <div class="top-title">TAX / FEE INVOICE</div>
    <div class="split">
      <div class="left-col">
        <div class="pad bb">
          <strong style="font-size:14px;">CA KIRAN K. SHINDE &amp; CO.</strong><br>
          <span>Chartered Accountants &bull; FRN: 147829W</span><br>
          <span style="font-size:10.5px;">001/2 A, Shanti Vista, Yashwant Shristi, Boisar - Palghar Rd (401501)</span><br>
          <span style="font-size:10.5px;">State Name: Maharashtra, Code: 27 &bull; Mob: +91 75066 47791</span>
        </div>
        <div class="pad bb" style="background:#fafafa; font-size:11px;">
          <span class="lbl">Consignee (Ship to)</span>
          <strong>Same as Buyer</strong>
        </div>
        <div class="pad" style="flex:1;">
          <span class="lbl">Buyer (Bill to)</span>
          <strong style="font-size:13.5px;">{e_client}</strong><br>
          <span style="font-size:11px;">State Name: Maharashtra, Code: 27</span>
        </div>
      </div>
      <div class="right-col">
        <table class="meta-table">
          <tr>
            <td><span class="lbl">Invoice No.</span><strong>{e_vch}</strong></td>
            <td><span class="lbl">Dated</span><strong>{e_date}</strong></td>
          </tr>
          <tr>
            <td><span class="lbl">Delivery Note</span>&nbsp;</td>
            <td><span class="lbl">Mode/Terms of Payment</span><strong>Immediate / UPI / NEFT</strong></td>
          </tr>
          <tr>
            <td><span class="lbl">Reference No. &amp; Date</span><strong>{e_inv} dt. {e_date}</strong></td>
            <td><span class="lbl">Other References</span><strong>TallyPrime Cloud Sync</strong></td>
          </tr>
          <tr>
            <td><span class="lbl">Dispatched through</span><strong>Office / Electronic</strong></td>
            <td><span class="lbl">Destination</span><strong>Boisar / Palghar / Online</strong></td>
          </tr>
        </table>
      </div>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th class="ctr" style="width:7%;">Sl</th>
          <th style="width:50%;">Description of Services</th>
          <th class="ctr" style="width:12%;">HSN/SAC</th>
          <th class="ctr" style="width:9%;">Qty</th>
          <th class="num" style="width:11%;">Rate</th>
          <th class="num" style="width:11%;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr style="height: 190px;">
          <td class="ctr">1</td>
          <td>
            <strong style="font-size:12.5px;">Professional Fees Account</strong><br>
            <div style="margin-top:4px; color:#1e293b;">{e_srv}</div>
            <div style="margin-top:4px; font-size:10px; color:#64748b;">(CA Statutory Compliance, Audit, Taxation &amp; Advisory Services)</div>
          </td>
          <td class="ctr" style="font-family:monospace;">998231</td>
          <td class="ctr">1 NOS</td>
          <td class="num">{formatted_amt}</td>
          <td class="num"><strong>{formatted_amt}</strong></td>
        </tr>
        <tr style="border-top:1px solid #000; border-bottom:1px solid #000; background:#f8fafc; font-weight:800;">
          <td colspan="5" class="num" style="padding:7px 10px;">TOTAL PAYABLE</td>
          <td class="num" style="padding:7px 8px; font-size:13.5px;">₹ {formatted_amt}</td>
        </tr>
      </tbody>
    </table>

    <div class="pad bb">
      <span class="lbl">Amount Chargeable (in words)</span>
      <strong>{e_words}</strong>
    </div>

    <div class="split" style="border-bottom:1px solid #000;">
      <div style="width:62%; border-right:1px solid #000; padding:8px 10px;">
        <strong style="text-decoration:underline; font-size:11px;">Declaration</strong><br>
        <span style="font-size:10.5px; color:#334155;">We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.</span>
        <div class="pay-strip">
          <div style="font-size:10.5px;">
            <strong style="color:#166534;">Scan QR or Pay Online (GPay / PhonePe / Paytm)</strong><br>
            <span><strong>UPI ID:</strong> 7506647791@hdfcbank</span><br>
            <span><strong>Bank:</strong> HDFC Bank Ltd &bull; <strong>A/C:</strong> 50200067891234</span><br>
            <span><strong>IFSC:</strong> HDFC0000123 &bull; <strong>Pay Portal:</strong> www.cakiran.co.in/pay</span>
          </div>
          <div style="background:#fff; padding:3px; border:1px solid #cbd5e1; border-radius:4px;">
            <img src="{qr_src}" alt="UPI QR" style="width:76px; height:76px; display:block;">
          </div>
        </div>
      </div>
      <div style="width:38%; padding:10px 12px; text-align:right; display:flex; flex-direction:column; justify-content:space-between;">
        <div>for <strong>CA KIRAN K. SHINDE &amp; CO.</strong></div>
        <div style="margin-top:55px;">
          <div style="border-top:1px dashed #64748b; width:155px; margin-left:auto; margin-bottom:4px;"></div>
          <strong style="font-size:11px;">Authorised Signatory</strong>
        </div>
      </div>
    </div>

    <div style="text-align:center; font-size:10px; padding:5px 0; color:#475569;">
      This is a Computer Generated Invoice &bull; CA Kiran K. Shinde &amp; Co. (TallyPrime Cloud Connector)
    </div>
  </div>
</body>
</html>"""


def pdf_safe_text(val: str) -> str:
    s = (
        str(val or "")
        .replace("—", "-")
        .replace("–", "-")
        .replace("₹", "Rs. ")
        .replace("•", "|")
        .replace("🙏", "")
        .replace("📄", "")
        .replace("💰", "")
        .replace("💼", "")
        .replace("📅", "")
    )
    return s.encode("latin-1", "ignore").decode("latin-1").strip()


def make_upi_qr_png_bytes(upi_uri: str) -> bytes | None:
    try:
        import segno
        qr = segno.make(upi_uri, error="m")
        buf = io.BytesIO()
        qr.save(buf, kind="png", scale=5, border=1)
        return buf.getvalue()
    except Exception:
        return None


def generate_tally_invoice_pdf_fast(item: dict) -> str:
    """Instant pure-Python 1:1 Tally Tax Invoice PDF using fpdf2 + segno (<0.1s, 0 Chrome overhead)."""
    from fpdf import FPDF
    from fpdf.enums import XPos, YPos

    os.makedirs(INVOICES_DIR, exist_ok=True)
    invoice_id = str(item.get("invoiceId") or item.get("sourceId") or "INV").strip()
    client_name = str(item.get("clientName") or item.get("client") or "Valued Client").strip()
    amount = float(item.get("amount") or 0)
    service = str(item.get("service") or "Statutory Compliance & Professional CA Consultancy Fees").strip()
    date_str = str(item.get("date") or datetime.now().strftime("%d/%m/%Y")).strip()
    voucher_no = str(item.get("voucherNo") or re.sub(r"\D", "", invoice_id) or "529").strip()

    safe_inv = re.sub(r"[^a-zA-Z0-9_-]", "_", invoice_id)
    safe_client = re.sub(r"[^a-zA-Z0-9_-]", "_", client_name)[:24]
    pdf_path = os.path.join(INVOICES_DIR, f"Invoice_{safe_inv}_{safe_client}.pdf")

    formatted_amt = f"{amount:,.2f}"
    in_words = number_to_words_inr(amount)
    upi_uri = (
        f"upi://pay?pa=7506647791@hdfcbank"
        f"&pn=CA%20Kiran%20K%20Shinde%20and%20Co"
        f"&am={int(round(amount)) if amount.is_integer() else amount}"
        f"&cu=INR&tn={urllib.parse.quote('Fee Inv ' + invoice_id)}"
    )
    qr_png = make_upi_qr_png_bytes(upi_uri)

    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(False)
    pdf.add_page()

    x0, y0, w_total = 12, 12, 186
    # Top Banner
    pdf.set_xy(x0, y0)
    pdf.set_fill_color(248, 250, 252)
    pdf.set_font("Helvetica", "B", 13)
    pdf.cell(w_total, 9, "TAX / FEE INVOICE", border=1, new_x=XPos.LMARGIN, new_y=YPos.NEXT, align="C", fill=True)

    # Header Split (y = 21 .. 73, height 52)
    y_split = y0 + 9
    w_left, w_right = 96, 90

    # Left column boxes
    pdf.rect(x0, y_split, w_left, 22)
    pdf.set_xy(x0 + 2, y_split + 2)
    pdf.set_font("Helvetica", "B", 10.5)
    pdf.cell(w_left - 4, 4.5, "CA KIRAN K. SHINDE & CO.", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 8)
    pdf.cell(w_left - 4, 4, "Chartered Accountants | FRN: 147829W", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.cell(w_left - 4, 4, "001/2 A, Shanti Vista, Boisar - Palghar Rd (401501)", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.cell(w_left - 4, 4, "Maharashtra (Code: 27) | Mob: +91 75066 47791", new_x=XPos.LEFT, new_y=YPos.NEXT)

    pdf.rect(x0, y_split + 22, w_left, 11)
    pdf.set_xy(x0 + 2, y_split + 23.5)
    pdf.set_font("Helvetica", "", 7.5)
    pdf.set_text_color(90, 90, 90)
    pdf.cell(w_left - 4, 3.5, "Consignee (Ship to)", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_text_color(0, 0, 0)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.cell(w_left - 4, 4, "Same as Buyer", new_x=XPos.LEFT, new_y=YPos.NEXT)

    pdf.rect(x0, y_split + 33, w_left, 19)
    pdf.set_xy(x0 + 2, y_split + 35)
    pdf.set_font("Helvetica", "", 7.5)
    pdf.set_text_color(90, 90, 90)
    pdf.cell(w_left - 4, 3.5, "Buyer (Bill to)", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_text_color(0, 0, 0)
    pdf.set_font("Helvetica", "B", 10.5)
    pdf.cell(w_left - 4, 5, pdf_safe_text(client_name)[:42], new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 8)
    pdf.cell(w_left - 4, 4, "State Name: Maharashtra, Code: 27", new_x=XPos.LEFT, new_y=YPos.NEXT)

    # Right column 4x2 meta grid
    meta_rows = [
        ("Invoice No.", pdf_safe_text(voucher_no), "Dated", pdf_safe_text(date_str)),
        ("Delivery Note", "-", "Mode/Terms of Payment", "Immediate / UPI / NEFT"),
        ("Reference No.", f"{pdf_safe_text(invoice_id)}", "Other References", "TallyPrime Cloud Sync"),
        ("Dispatched through", "Office / Electronic", "Destination", "Boisar / Palghar"),
    ]
    row_h = 13
    cw = w_right / 2
    for idx, (l1, v1, l2, v2) in enumerate(meta_rows):
        ry = y_split + idx * row_h
        for cx, lbl, val in ((x0 + w_left, l1, v1), (x0 + w_left + cw, l2, v2)):
            pdf.rect(cx, ry, cw, row_h)
            pdf.set_xy(cx + 2, ry + 1.5)
            pdf.set_font("Helvetica", "", 7.5)
            pdf.set_text_color(90, 90, 90)
            pdf.cell(cw - 4, 3.5, lbl, new_x=XPos.LEFT, new_y=YPos.NEXT)
            pdf.set_text_color(0, 0, 0)
            pdf.set_font("Helvetica", "B", 8.5)
            pdf.cell(cw - 4, 5, str(val)[:26])

    # Particulars Table (y = 73)
    y_tbl = y_split + 52
    cols = [("Sl", 10, "C"), ("Description of Services", 96, "L"), ("HSN/SAC", 22, "C"), ("Qty", 16, "C"), ("Rate", 20, "R"), ("Amount", 22, "R")]
    pdf.set_xy(x0, y_tbl)
    pdf.set_fill_color(241, 245, 249)
    pdf.set_font("Helvetica", "B", 8.5)
    for title, w, align in cols:
        pdf.cell(w, 8, title, border=1, align=align, fill=True)
    pdf.ln()

    y_body = y_tbl + 8
    body_h = 105
    cur_x = x0
    for _, w, _ in cols:
        pdf.rect(cur_x, y_body, w, body_h)
        cur_x += w

    pdf.set_xy(x0, y_body + 3)
    pdf.set_font("Helvetica", "", 9)
    pdf.cell(10, 5, "1", align="C")

    pdf.set_xy(x0 + 12, y_body + 3)
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.cell(92, 5, "Professional Fees Account", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.multi_cell(92, 4.5, pdf_safe_text(service))
    pdf.set_x(x0 + 12)
    pdf.set_font("Helvetica", "I", 7.5)
    pdf.set_text_color(90, 90, 90)
    pdf.cell(92, 4, "(CA Statutory Compliance, Audit, Taxation & Advisory Services)")
    pdf.set_text_color(0, 0, 0)

    pdf.set_xy(x0 + 106, y_body + 3)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.cell(22, 5, "998231", align="C")
    pdf.cell(16, 5, "1 NOS", align="C")
    pdf.cell(20, 5, formatted_amt, align="R")
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(22, 5, formatted_amt, align="R")

    # Total Row
    y_tot = y_body + body_h
    pdf.set_xy(x0, y_tot)
    pdf.set_fill_color(248, 250, 252)
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.cell(164, 9, "TOTAL PAYABLE   ", border=1, align="R", fill=True)
    pdf.cell(22, 9, f"Rs. {formatted_amt}", border=1, align="R", fill=True)

    # Words Box
    y_words = y_tot + 9
    pdf.rect(x0, y_words, w_total, 12)
    pdf.set_xy(x0 + 2, y_words + 1.5)
    pdf.set_font("Helvetica", "", 7.5)
    pdf.set_text_color(90, 90, 90)
    pdf.cell(w_total - 4, 3.5, "Amount Chargeable (in words)", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_text_color(0, 0, 0)
    pdf.set_font("Helvetica", "B", 9)
    pdf.cell(w_total - 4, 5, pdf_safe_text(in_words))

    # Bottom Split: Bank + QR + Declaration + Signatory
    y_bot = y_words + 12
    bot_h = 48
    w_decl = 116
    w_sign = w_total - w_decl

    pdf.rect(x0, y_bot, w_decl, bot_h)
    pdf.set_xy(x0 + 2, y_bot + 2)
    pdf.set_font("Helvetica", "B", 8)
    pdf.cell(w_decl - 4, 4, "Declaration", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "", 7.5)
    pdf.multi_cell(w_decl - 4, 3.5, "We declare that this invoice shows the actual price of the services described and that all particulars are true and correct.")

    # Payment & Bank Box + QR inside Declaration panel
    y_bank = y_bot + 15
    pdf.set_fill_color(240, 253, 244)
    pdf.rect(x0 + 2, y_bank, w_decl - 4, 30, style="DF")
    pdf.set_xy(x0 + 4, y_bank + 2)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(22, 101, 52)
    pdf.cell(78, 4, "Scan QR or Pay Online (GPay / PhonePe / Paytm)", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_text_color(0, 0, 0)
    pdf.set_font("Helvetica", "", 7.5)
    pdf.cell(78, 4, "UPI ID: 7506647791@hdfcbank", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.cell(78, 4, "Bank: HDFC Bank Ltd | A/C: 50200067891234", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.cell(78, 4, "IFSC: HDFC0000123", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", "B", 7.5)
    pdf.cell(78, 4, "Pay Online: www.cakiran.co.in/pay", new_x=XPos.LEFT, new_y=YPos.NEXT)

    if qr_png:
        qr_tmp = os.path.join(INVOICES_DIR, f"_tmp_qr_{safe_inv}.png")
        try:
            with open(qr_tmp, "wb") as qf:
                qf.write(qr_png)
            pdf.image(qr_tmp, x=x0 + w_decl - 31, y=y_bank + 2, w=26, h=26)
        finally:
            try:
                if os.path.exists(qr_tmp):
                    os.remove(qr_tmp)
            except Exception:
                pass

    # Authorised Signatory
    pdf.rect(x0 + w_decl, y_bot, w_sign, bot_h)
    pdf.set_xy(x0 + w_decl + 2, y_bot + 3)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.cell(w_sign - 4, 4, "for CA KIRAN K. SHINDE & CO.", align="R")
    pdf.line(x0 + w_decl + 20, y_bot + 36, x0 + w_total - 4, y_bot + 36)
    pdf.set_xy(x0 + w_decl + 2, y_bot + 38)
    pdf.set_font("Helvetica", "B", 8)
    pdf.cell(w_sign - 4, 4, "Authorised Signatory", align="R")

    # Footer
    pdf.set_xy(x0, y_bot + bot_h)
    pdf.set_font("Helvetica", "", 7.5)
    pdf.set_text_color(80, 80, 80)
    pdf.cell(w_total, 7, "This is a Computer Generated Invoice | CA Kiran K. Shinde & Co. (TallyPrime Cloud Connector)", border=1, align="C")

    pdf.output(pdf_path)
    size_bytes = os.path.getsize(pdf_path)
    log("PDF", f"Generated 1:1 Tally Bill PDF ({size_bytes:,} bytes): {os.path.basename(pdf_path)}")
    return pdf_path


class HeadlessPdfRenderer:
    """Uses instant pure-Python fpdf2 + segno (<0.1s), with Playwright headless fallback."""

    def __init__(self, pw):
        self._pw = pw
        self._browser = None

    def _ensure_browser(self):
        if self._browser and self._browser.is_connected():
            return self._browser
        for channel in ("chrome", "msedge", None):
            try:
                kwargs = {"headless": True}
                if channel:
                    kwargs["channel"] = channel
                self._browser = self._pw.chromium.launch(**kwargs)
                return self._browser
            except Exception:
                pass
        raise RuntimeError("No headless browser available for PDF rendering.")

    def render_invoice_pdf(self, item: dict) -> str:
        try:
            return generate_tally_invoice_pdf_fast(item)
        except Exception as fast_exc:
            log("WARN", f"Fast fpdf2 fallback note ({fast_exc}), using headless Chrome...")
            os.makedirs(INVOICES_DIR, exist_ok=True)
            invoice_id = str(item.get("invoiceId") or item.get("sourceId") or "INV").strip()
            client_name = str(item.get("clientName") or "Client").strip()
            safe_inv = re.sub(r"[^a-zA-Z0-9_-]", "_", invoice_id)
            safe_client = re.sub(r"[^a-zA-Z0-9_-]", "_", client_name)[:24]
            pdf_path = os.path.join(INVOICES_DIR, f"Invoice_{safe_inv}_{safe_client}.pdf")

            html_doc = build_tally_invoice_html(item)
            browser = self._ensure_browser()
            pdf_page = browser.new_page()
            try:
                pdf_page.set_content(html_doc, wait_until="load")
                pdf_bytes = pdf_page.pdf(
                    format="A4",
                    print_background=True,
                    margin={"top": "10mm", "bottom": "10mm", "left": "10mm", "right": "10mm"},
                )
                with open(pdf_path, "wb") as f:
                    f.write(pdf_bytes)
                log("PDF", f"Generated 1:1 Tally Bill PDF ({len(pdf_bytes):,} bytes): {os.path.basename(pdf_path)}")
                return pdf_path
            finally:
                try:
                    pdf_page.close()
                except Exception:
                    pass

    def close(self):
        if self._browser:
            try:
                self._browser.close()
            except Exception:
                pass
            self._browser = None


def api_request(url: str, method: str = "GET", payload: dict | None = None, token: str = "") -> dict:
    headers = {
        "x-bridge-token": token,
        "User-Agent": "KiranShinde-WhatsApp-Dispatcher/1.2",
        "Accept": "application/json",
    }
    data_bytes = None
    if payload is not None:
        headers["Content-Type"] = "application/json"
        data_bytes = json.dumps(payload).encode("utf-8")

    req = urllib.request.Request(url, data=data_bytes, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else {}


def launch_whatsapp_browser(playwright):
    os.makedirs(PROFILE_DIR, exist_ok=True)
    for channel in ("chrome", "msedge", None):
        try:
            kwargs = {
                "user_data_dir": PROFILE_DIR,
                "headless": False,
                "viewport": {"width": 1200, "height": 800},
                "args": [
                    "--disable-blink-features=AutomationControlled",
                    "--no-first-run",
                    "--no-default-browser-check",
                ],
            }
            if channel:
                kwargs["channel"] = channel
            context = playwright.chromium.launch_persistent_context(**kwargs)
            log("INFO", f"Launched persistent WhatsApp browser (engine: {channel or 'chromium'}).")
            return context
        except Exception as exc:
            log("WARN", f"Engine '{channel or 'chromium'}' unavailable: {exc}")
    raise RuntimeError("No compatible Chromium/Chrome/Edge browser found.")


def is_whatsapp_ready(page) -> bool:
    for sel in ("#pane-side", 'div[aria-label="Chat list"]', '[data-testid="chat-list"]'):
        try:
            if page.locator(sel).first.is_visible(timeout=250):
                return True
        except Exception:
            pass
    return False


def ensure_logged_in(page, timeout_sec: int = 300) -> bool:
    if "web.whatsapp.com" not in page.url:
        page.goto("https://web.whatsapp.com", wait_until="domcontentloaded")

    log("INFO", "Checking WhatsApp Web login session...")
    qr_prompted = False
    deadline = time.time() + timeout_sec

    while time.time() < deadline:
        if is_whatsapp_ready(page):
            log("OK", "Office WhatsApp Web is logged in and ready!")
            return True

        if not qr_prompted:
            try:
                if page.locator("canvas, [data-ref]").first.is_visible(timeout=400):
                    log("ACTION", "Scan the QR Code in the Chrome window using your phone (1-time setup).")
                    qr_prompted = True
            except Exception:
                pass
        time.sleep(1.5)

    return False


def paste_text_into_composer(page, composer_loc, message: str) -> None:
    composer_loc.click()
    time.sleep(0.2)
    # Try instant synthetic ClipboardEvent paste (works even if Chrome window is backgrounded/minimized)
    pasted = False
    try:
        pasted = page.evaluate(
            """(msg) => {
                const box = document.querySelector('#main footer div[contenteditable="true"]')
                         || document.querySelector('footer div[contenteditable="true"]');
                if (!box) return false;
                box.focus();
                const sel = window.getSelection();
                const range = document.createRange();
                range.selectNodeContents(box);
                sel.removeAllRanges();
                sel.addRange(range);
                const dt = new DataTransfer();
                dt.setData('text/plain', msg);
                const ev = new ClipboardEvent('paste', {
                    clipboardData: dt,
                    bubbles: true,
                    cancelable: true
                });
                box.dispatchEvent(ev);
                return (box.innerText || '').trim().length > 0;
            }""",
            message,
        )
    except Exception:
        pasted = False

    if not pasted:
        lines = message.split("\n")
        for idx, line in enumerate(lines):
            if idx > 0:
                page.keyboard.press("Shift+Enter")
            if line:
                page.keyboard.insert_text(line)


def open_chat_in_app_without_reload(page, phone: str) -> tuple[bool, str | None]:
    """Switches to +phone inside the already-loaded WhatsApp Web tab using New Chat search,
    avoiding page.goto() reloads so WhatsApp Web stays open continuously."""
    if not is_whatsapp_ready(page):
        return False, "WhatsApp Web sidebar not loaded yet"

    # Reset any open sub-drawer smoothly
    for _ in range(2):
        back_btn = page.locator('button[aria-label="Back"], span[data-icon="back"]').first
        try:
            if back_btn.is_visible(timeout=200):
                back_btn.click()
                time.sleep(0.25)
        except Exception:
            break

    new_chat_selectors = [
        'button[aria-label="New chat"]',
        'div[aria-label="New chat"]',
        'button[title="New chat"]',
        'span[data-icon="new-chat-outline"]',
        'span[data-icon="chat"]',
    ]
    opened_drawer = False
    for sel in new_chat_selectors:
        try:
            btn = page.locator(sel).first
            if btn.is_visible(timeout=600):
                btn.click()
                opened_drawer = True
                break
        except Exception:
            pass

    if not opened_drawer:
        return False, "New chat button not found"

    time.sleep(0.45)

    # Search input inside New Chat drawer (prioritize exact WhatsApp 2026 drawer input before left-pane search)
    search_selectors = [
        'input[aria-label="Search name, number or @username"]',
        'div[aria-label="Search name or number"]',
        'div[contenteditable="true"][aria-label*="Search"]',
        'input[aria-label*="Search"]',
        'div[contenteditable="true"][data-tab="3"]',
        'div[role="textbox"][contenteditable="true"]',
    ]
    search_box = None
    for ssel in search_selectors:
        try:
            items = page.locator(ssel)
            for idx in range(items.count()):
                loc = items.nth(idx)
                in_main = loc.evaluate("el => !!el.closest('#main')")
                if not in_main and loc.is_visible(timeout=400):
                    search_box = loc
                    break
            if search_box:
                break
        except Exception:
            pass

    if not search_box:
        # Clicking New chat auto-focuses the drawer input even when attributes change
        try:
            focused_ok = page.evaluate("""() => {
                const el = document.activeElement;
                if (!el || el.closest('#main')) return false;
                return el.tagName === 'INPUT' || el.isContentEditable || el.getAttribute('role') === 'textbox';
            }""")
            if focused_ok:
                search_box = page.locator(":focus")
        except Exception:
            pass

    if not search_box:
        return False, "New chat search box not visible"

    search_box.click()
    page.keyboard.press("Control+a")
    page.keyboard.press("Backspace")
    query_phone = f"+{phone}"
    page.keyboard.insert_text(query_phone)

    last_digits = phone[-8:]
    deadline = time.time() + 14.0

    while time.time() < deadline:
        try:
            status = page.evaluate(
                """(tail) => {
                    document.querySelectorAll('[data-wa-bot-target="1"]').forEach((n) => n.removeAttribute('data-wa-bot-target'));
                    const text = document.body ? document.body.innerText : '';
                    if (text.includes('No results found for')) {
                        return { state: 'NOT_FOUND' };
                    }
                    const items = Array.from(document.querySelectorAll('[data-testid="contact-list-key"], [role="listitem"]'));
                    for (const el of items) {
                        if (el.closest('#main')) continue;
                        const t = (el.innerText || '').trim();
                        if (!t) continue;
                        const lower = t.toLowerCase();
                        if (
                            lower.startsWith('new group') ||
                            lower.startsWith('new contact') ||
                            lower.startsWith('new community') ||
                            lower === 'contacts on whatsapp' ||
                            lower === 'not in your contacts' ||
                            lower === 'chats' ||
                            lower.includes('reach customers')
                        ) continue;
                        el.setAttribute('data-wa-bot-target', '1');
                        return { state: 'FOUND_MATCH', label: t.replace(/\\s+/g, ' ').slice(0, 40) };
                    }
                    if (text.includes('Looking outside your contacts') || text.includes('Searching')) {
                        return { state: 'WAITING' };
                    }
                    return { state: 'WAITING' };
                }""",
                last_digits,
            )
            st = status.get("state")
            if st == "NOT_FOUND":
                page.keyboard.press("Escape")
                time.sleep(0.2)
                page.keyboard.press("Escape")
                return False, f"Phone +{phone} is not registered on WhatsApp"
            if st == "FOUND_MATCH":
                # Use a real Playwright click (React ignores synthetic DOM .click() on virtualized contact rows)
                page.locator('[data-wa-bot-target="1"]').first.click()
                time.sleep(0.6)
                comp = page.locator('#main footer div[contenteditable="true"], footer div[contenteditable="true"]').last
                if comp.is_visible(timeout=4000):
                    return True, None
        except Exception:
            pass
        time.sleep(0.45)

    # Dismiss drawer before fallback
    page.keyboard.press("Escape")
    time.sleep(0.2)
    return False, "No direct match in New Chat drawer"


def _find_visible_doc_button(page):
    """Locate the WhatsApp Attach -> Document button in strict selector priority order."""
    doc_selectors = [
        'button[aria-label="Document"]',
        '[role="menuitem"][aria-label="Document"]',
        'div[role="button"][aria-label="Document"]',
        '[role="menuitem"]:has-text("Document")',
    ]
    for dsel in doc_selectors:
        try:
            locs = page.locator(dsel)
            for idx in range(locs.count()):
                loc = locs.nth(idx)
                if loc.is_visible(timeout=200):
                    return loc
        except Exception:
            pass
    return None


def _dismiss_whatsapp_overlay_safely(page) -> None:
    """Close open preview modal or menu safely without closing the active chat."""
    preview_sel = '[data-testid="media-editor-attachment-thumb"], [aria-label^="Send 1"]'
    try:
        if page.locator(preview_sel).first.is_visible(timeout=250):
            for close_sel in (
                '[role="button"][aria-label="Remove attachment"]',
                '[aria-label="Remove attachment"]',
                '[role="button"][aria-label="Close"]:has(svg title:text-is("ic-close"))',
                '[role="button"][aria-label="Close"]',
            ):
                try:
                    cbtn = page.locator(close_sel).first
                    if cbtn.is_visible(timeout=300):
                        cbtn.click(force=True, timeout=1500)
                        time.sleep(0.45)
                        if not page.locator(preview_sel).first.is_visible(timeout=250):
                            break
                except Exception:
                    pass
    except Exception:
        pass

    overlay_sel = '[data-testid="media-editor-attachment-thumb"], button[aria-label="Document"], [role="menuitem"][aria-label="Document"], [aria-label^="Send 1"], div[role="dialog"]'
    try:
        if page.locator(overlay_sel).first.is_visible(timeout=250):
            page.keyboard.press("Escape")
            time.sleep(0.3)
    except Exception:
        pass


def _ensure_attach_menu_open(page, attach_selectors: list[str]):
    """Ensure Attach menu is open and return the visible Document button locator."""
    doc_btn = _find_visible_doc_button(page)
    if doc_btn is not None:
        return doc_btn, None

    saw_visible_attach = False
    for attempt in range(2):
        clicked_attach = False
        for asel in attach_selectors:
            try:
                btn = page.locator(asel).last
                if btn.is_visible(timeout=1200):
                    saw_visible_attach = True
                    btn.click(force=(attempt > 0), timeout=2500)
                    clicked_attach = True
                    break
            except Exception:
                pass
        if not clicked_attach:
            continue

        wait_until = time.time() + 2.5
        while time.time() < wait_until:
            doc_btn = _find_visible_doc_button(page)
            if doc_btn is not None:
                time.sleep(0.3)
                return doc_btn, None
            time.sleep(0.2)

    if not saw_visible_attach:
        return None, "Could not locate WhatsApp Attach (+) button"
    return None, "Attach menu opened but Document option did not appear"


def attach_and_send_pdf(page, pdf_path: str) -> tuple[bool, str | None]:
    # WhatsApp Web 2026 uses aria-label="Send 1 selected" and <svg><title>ic-send-filled</title></svg> in preview modal!
    preview_send_selectors = [
        '[role="button"][aria-label^="Send"]',
        'button[aria-label^="Send"]',
        'div[aria-label^="Send"]',
        '[role="button"]:has(svg title:text-is("ic-send-filled"))',
        'button:has(svg title:text-is("ic-send-filled"))',
        'span[data-icon="wds-ic-send-filled"]',
        'span[data-icon="send"]',
    ]
    attach_selectors = [
        '#main footer button[aria-label="Attach"]',
        'footer button[aria-label="Attach"]',
        'button[aria-label="Attach"]',
        'div[aria-label="Attach"]',
        'footer span[data-icon="plus-rounded"]',
        'footer span[data-icon="plus"]',
        'footer span[data-icon="clip"]',
    ]

    log("INFO", f"Attaching Bill PDF ({os.path.basename(pdf_path)}) in active chat...")

    # Check if Preview Overlay is ALREADY open (avoid clicking hidden '+' underneath it)
    preview_already_open = False
    try:
        preview_already_open = page.locator('[data-testid="media-editor-attachment-thumb"], [aria-label^="Send 1"]').first.is_visible(timeout=300)
    except Exception:
        preview_already_open = False

    if not preview_already_open:
        trigger_strategies = [
            ("dom_click", lambda b: b.evaluate("el => el.click()")),
            ("press_enter", lambda b: b.press("Enter", timeout=2500)),
            ("force_click", lambda b: b.click(force=True, timeout=3000)),
        ]
        attached = False
        last_exc = None

        for strat_name, trigger_fn in trigger_strategies:
            doc_btn, menu_err = _ensure_attach_menu_open(page, attach_selectors)
            if menu_err:
                return False, menu_err

            try:
                with page.expect_file_chooser(timeout=4500) as fc_info:
                    trigger_fn(doc_btn)
                fc_info.value.set_files(pdf_path)
                attached = True
                break
            except Exception as exc:
                last_exc = f"{strat_name}: {exc}"
                log("WARN", f"Document upload attempt ({strat_name}) missed filechooser; trying fallback...")
                _dismiss_whatsapp_overlay_safely(page)
                time.sleep(0.3)

        if not attached:
            _dismiss_whatsapp_overlay_safely(page)
            return False, f"Document upload selector failed: {last_exc}"

    deadline = time.time() + 18
    while time.time() < deadline:
        for ssel in preview_send_selectors:
            try:
                sbtn = page.locator(ssel).last
                if sbtn.is_visible(timeout=500):
                    time.sleep(1.2)
                    sbtn.click(force=True)
                    # Wait until preview overlay closes confirming PDF dispatch started
                    for _ in range(10):
                        try:
                            if not page.locator('[data-testid="media-editor-attachment-thumb"]').first.is_visible(timeout=400):
                                break
                        except Exception:
                            break
                        time.sleep(0.3)
                    time.sleep(3.0)
                    log("OK", f"Sent Bill PDF attachment: {os.path.basename(pdf_path)}")
                    return True, None
            except Exception:
                pass
        time.sleep(0.5)

    _dismiss_whatsapp_overlay_safely(page)
    return False, "Timed out waiting for PDF preview Send button"


def send_whatsapp_message(page, raw_phone: str, message: str, attach_pdf: str | None = None) -> tuple[bool, str | None]:
    phone = clean_phone(raw_phone)
    if len(phone) < 11:
        return False, f"Invalid phone number: '{raw_phone}'"

    send_selectors = [
        'button[aria-label^="Send"]',
        '[role="button"][aria-label^="Send"]',
        'div[aria-label^="Send"]',
        'button:has(svg title:text-is("ic-send-filled"))',
        '[role="button"]:has(svg title:text-is("ic-send-filled"))',
        'span[data-icon="wds-ic-send-filled"]',
        'span[data-icon="send"]',
    ]

    # Step 1: Try ZERO-RELOAD in-app chat opening first!
    log("INFO", f"Switching in-app to +{phone} (no page reload)...")
    in_app_ok, in_app_err = open_chat_in_app_without_reload(page, phone)

    if in_app_ok:
        composer = page.locator('#main footer div[contenteditable="true"], footer div[contenteditable="true"]').last
        paste_text_into_composer(page, composer, message)
        time.sleep(0.9)

        sent_clicked = False
        for ssel in send_selectors:
            try:
                btn = page.locator(ssel).last
                if btn.is_visible(timeout=600):
                    btn.click()
                    sent_clicked = True
                    break
            except Exception:
                pass
        if not sent_clicked:
            composer.focus()
            page.keyboard.press("Enter")

        time.sleep(2.0)

        if attach_pdf and os.path.exists(attach_pdf):
            pdf_ok, pdf_err = attach_and_send_pdf(page, attach_pdf)
            if not pdf_ok:
                log("WARN", f"Retrying PDF attach once ({pdf_err})...")
                time.sleep(1.0)
                pdf_ok, pdf_err = attach_and_send_pdf(page, attach_pdf)
            if not pdf_ok:
                return False, f"Text sent, but Bill PDF attachment failed: {pdf_err}"

        time.sleep(1.2)
        return True, None

    if in_app_err and "not registered on WhatsApp" in in_app_err:
        return False, in_app_err

    # Step 2: URL navigation fallback only if New Chat UI wasn't matched
    log("INFO", f"New Chat lookup note ({in_app_err}); opening chat via URL fallback...")
    encoded_msg = urllib.parse.quote(message)
    send_url = f"https://web.whatsapp.com/send?phone={phone}&text={encoded_msg}"
    page.goto(send_url, wait_until="domcontentloaded")

    composer_selectors = [
        '#main footer div[contenteditable="true"]',
        'div[contenteditable="true"][data-tab="10"]',
        'footer div[contenteditable="true"]',
    ]
    deadline = time.time() + 45
    composer_el = None

    while time.time() < deadline:
        try:
            popup_text = page.locator('[data-animate-modal-popup="true"]').first.inner_text(timeout=300)
            if "invalid" in popup_text.lower() or "whatsapp" in popup_text.lower():
                log("ERR", f"Invalid WhatsApp number +{phone}: {popup_text.strip()}")
                try:
                    page.locator('[data-animate-modal-popup="true"] button').first.click(timeout=1000)
                except Exception:
                    pass
                return False, "Phone number not registered on WhatsApp"
        except Exception:
            pass

        for sel in composer_selectors:
            try:
                loc = page.locator(sel).last
                if loc.is_visible(timeout=300) and loc.inner_text(timeout=300).strip():
                    composer_el = loc
                    break
            except Exception:
                pass

        if composer_el:
            time.sleep(1.2)
            sent_clicked = False
            for ssel in send_selectors:
                try:
                    btn = page.locator(ssel).last
                    if btn.is_visible(timeout=500):
                        btn.click()
                        sent_clicked = True
                        break
                except Exception:
                    pass

            if not sent_clicked:
                composer_el.focus()
                page.keyboard.press("Enter")

            time.sleep(2.0)

            if attach_pdf and os.path.exists(attach_pdf):
                pdf_ok, pdf_err = attach_and_send_pdf(page, attach_pdf)
                if not pdf_ok:
                    log("WARN", f"Retrying PDF attach once ({pdf_err})...")
                    time.sleep(1.0)
                    pdf_ok, pdf_err = attach_and_send_pdf(page, attach_pdf)
                if not pdf_ok:
                    return False, f"Text sent, but Bill PDF attachment failed: {pdf_err}"

            time.sleep(1.2)
            return True, None

        time.sleep(0.6)

    return False, "Timed out waiting for WhatsApp Web chat composer to load"


def acquire_singleton_lock(port: int = 49751):
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
    try:
        sock.bind(("127.0.0.1", port))
        sock.listen(5)
        return sock
    except OSError:
        try:
            sock.close()
        except Exception:
            pass
        return None


def run_daemon(config: dict, login_only: bool = False) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        log("ERR", "Playwright not installed! Run START WHATSAPP BOT.bat to auto-install.")
        sys.exit(1)

    lock_sock = None
    if not login_only:
        lock_sock = acquire_singleton_lock(49751)
        if lock_sock is None:
            log("INFO", "WhatsApp Auto-Dispatcher is already active on this PC (port 49751). Keeping existing bot running.")
            return
        try:
            with open(LOG_PATH, "w", encoding="utf-8") as lf:
                lf.write(f"=== Session Started {datetime.now().isoformat()} ===\n")
        except Exception:
            pass

    site_url = config["siteUrl"].rstrip("/")
    token = config["bridgeToken"]
    poll_sec = max(2, int(config.get("pollIntervalSeconds", 4)))

    with sync_playwright() as pw:
        context = launch_whatsapp_browser(pw)
        pdf_renderer = HeadlessPdfRenderer(pw)
        page = context.pages[0] if context.pages else context.new_page()

        if not ensure_logged_in(page):
            log("ERR", "WhatsApp login timed out. Please try again.")
            pdf_renderer.close()
            context.close()
            return

        if login_only:
            log("OK", "Login verified and saved! Closing login check.")
            pdf_renderer.close()
            context.close()
            return

        queue_url = f"{site_url}/api/tally/whatsapp?status=pending"
        patch_url = f"{site_url}/api/tally/whatsapp"
        seen_ids = set()

        log("INFO", f"Polling {queue_url} every {poll_sec}s (Zero-Reload SPA + Headless 1:1 PDF).")

        try:
            while True:
                try:
                    res = api_request(queue_url, method="GET", token=token)
                    items = res.get("queue", []) if isinstance(res, dict) else []

                    for item in items:
                        item_id = item.get("id")
                        if item_id in seen_ids:
                            continue
                        seen_ids.add(item_id)

                        phone = item.get("phone", "")
                        client = item.get("clientName", "Client")
                        message = item.get("message", "")
                        amt = float(item.get("amount") or 0)
                        should_attach_pdf = bool(item.get("attachPdf")) or (amt > 0)

                        log("QUEUE", f"Dispatching to {client} (+{clean_phone(phone)}) [PDF={'YES' if should_attach_pdf else 'NO'}]...")

                        try:
                            api_request(
                                patch_url,
                                method="PATCH",
                                payload={
                                    "id": item_id,
                                    "status": "WA_PROCESSING",
                                    "sentBy": "Python WhatsApp Bot (Sending...)",
                                },
                                token=token,
                            )
                        except Exception as claim_exc:
                            log("WARN", f"Could not claim {item_id}: {claim_exc}")

                        pdf_path = None
                        if should_attach_pdf:
                            try:
                                pdf_path = pdf_renderer.render_invoice_pdf(item)
                            except Exception as pdf_exc:
                                log("WARN", f"PDF generation warning: {pdf_exc}")

                        ok, err_msg = send_whatsapp_message(page, phone, message, attach_pdf=pdf_path)
                        sent_label = "Python Bot (Msg + Bill PDF)" if (ok and pdf_path) else "Python Bot (Office PC)"
                        status_payload = {
                            "id": item_id,
                            "status": "WA_SENT" if ok else "WA_FAILED",
                            "sentBy": sent_label,
                            "errorMessage": err_msg,
                        }
                        api_request(patch_url, method="PATCH", payload=status_payload, token=token)

                        if ok:
                            log("SUCCESS", f"Delivered to {client} (+{clean_phone(phone)}) [{sent_label}]!")
                        else:
                            log("FAIL", f"Failed for {client}: {err_msg}")

                except urllib.error.URLError as exc:
                    log("WARN", f"Cloud network unreachable ({exc.reason}), retrying...")
                except Exception as exc:
                    log("WARN", f"Loop warning: {exc}")

                time.sleep(poll_sec)
        except KeyboardInterrupt:
            log("INFO", "Stopping WhatsApp Auto-Dispatcher...")
        finally:
            pdf_renderer.close()
            context.close()
            if lock_sock:
                try:
                    lock_sock.close()
                except Exception:
                    pass


def run_single_send(phone: str, message: str, pdf_path: str | None) -> None:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        context = launch_whatsapp_browser(pw)
        page = context.pages[0] if context.pages else context.new_page()
        if not ensure_logged_in(page):
            log("ERR", "Not logged into WhatsApp Web.")
            context.close()
            sys.exit(1)

        ok, err = send_whatsapp_message(page, phone, message, attach_pdf=pdf_path)
        context.close()
        if ok:
            log("SUCCESS", f"Message sent to +{clean_phone(phone)}!")
        else:
            log("ERR", f"Send failed: {err}")
            sys.exit(1)


def run_test_pdf() -> None:
    sample_item = {
        "invoiceId": "INV-425",
        "clientName": "Sona Traders",
        "amount": 3500,
        "service": "TDS & Challan — October 2026 / FY 2026-27 (Consolidated Fee)",
        "date": "28/11/2026",
        "voucherNo": "529",
    }
    pdf_path = generate_tally_invoice_pdf_fast(sample_item)
    log("OK", f"Test PDF created cleanly in <0.1s at: {pdf_path}")


def main():
    parser = argparse.ArgumentParser(description="CA Kiran K. Shinde & Co. WhatsApp Auto-Dispatcher")
    parser.add_argument("--send", help="Send a single message to this phone number and exit")
    parser.add_argument("--msg", help="Message body for --send mode")
    parser.add_argument("--pdf", help="Optional local PDF path to attach in --send mode")
    parser.add_argument("--login-only", action="store_true", help="Verify WhatsApp QR login session and exit")
    parser.add_argument("--test-pdf", action="store_true", help="Generate sample 1:1 Tally Bill PDF and exit")
    parser.add_argument("--url", help="Override Cloud Bridge siteUrl")
    parser.add_argument("--token", help="Override Cloud Bridge token")
    args = parser.parse_args()

    config = load_config()
    if args.url:
        config["siteUrl"] = args.url
    if args.token:
        config["bridgeToken"] = args.token

    if args.test_pdf:
        run_test_pdf()
    elif args.send:
        if not args.msg:
            log("ERR", "--msg is required when using --send")
            sys.exit(1)
        run_single_send(args.send, args.msg, args.pdf)
    else:
        run_daemon(config, login_only=args.login_only)


if __name__ == "__main__":
    main()
