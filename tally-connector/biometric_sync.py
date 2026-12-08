"""
FinSync OS — Office Biometric (Thumbprint & RFID Card) LAN Bridge
Connects to eSSL / ZKTeco TCP Port 4370 biometric attendance machines on the Office LAN
and pushes every punch (IN/OUT) in real time to FinSync Cloud (/api/pms?action=biometric-punch).

Install once on Office PC / RDP:
  pip install pyzk requests
Run:
  python biometric_sync.py --ip 192.168.1.201 --port 4370
"""

import argparse
import os
import time
import requests

try:
    from zk import ZK
except ImportError:
    ZK = None


def push_punches(site_url: str, bridge_token: str, punches: list):
    if not punches:
        return
    url = f"{site_url.rstrip('/')}/api/pms?action=biometric-punch"
    res = requests.post(
        url,
        headers={"Content-Type": "application/json", "x-bridge-token": bridge_token},
        json={"punches": punches},
        timeout=15,
    )
    print(f"[BIO-SYNC] Pushed {len(punches)} punch(es) -> HTTP {res.status_code}: {res.text[:200]}")


def main():
    parser = argparse.ArgumentParser(description="FinSync Biometric & RFID Card LAN Bridge")
    parser.add_argument("--ip", default=os.environ.get("BIOMETRIC_IP", "192.168.1.201"), help="Biometric machine LAN IP")
    parser.add_argument("--port", type=int, default=int(os.environ.get("BIOMETRIC_PORT", "4370")), help="TCP port (default 4370)")
    parser.add_argument("--site", default=os.environ.get("FINSYNC_SITE_URL", "https://kirankshinde-co.vercel.app"))
    parser.add_argument("--token", default=os.environ.get("TALLY_BRIDGE_TOKEN", "ks_tally_secret_2026"))
    parser.add_argument("--device", default="Office Thumb & RFID Machine")
    args = parser.parse_args()

    if ZK is None:
        print("ERROR: 'pyzk' library not installed. Run: pip install pyzk requests")
        return

    seen = set()
    print(f"[BIO-SYNC] Connecting to Biometric Machine at {args.ip}:{args.port} ...")
    while True:
        zk = ZK(args.ip, port=args.port, timeout=10, password=0, force_udp=False, ommit_ping=False)
        conn = None
        try:
            conn = zk.connect()
            print("[BIO-SYNC] Connected! Listening for Thumbprint & RFID Card taps...")
            for att in conn.live_capture(new_timeout=15):
                if att is None:
                    continue
                key = f"{att.user_id}_{att.timestamp.isoformat()}"
                if key in seen:
                    continue
                seen.add(key)
                source = "RFID_CARD" if getattr(att, "status", 0) in (3, 4) else "BIOMETRIC_THUMB"
                direction = "OUT" if getattr(att, "punch", 0) in (1, 5) else "AUTO"
                push_punches(
                    args.site,
                    args.token,
                    [{
                        "biometricUserId": str(att.user_id),
                        "punchedAt": att.timestamp.isoformat(),
                        "direction": direction,
                        "source": source,
                        "deviceName": args.device,
                    }],
                )
        except Exception as exc:
            print(f"[BIO-SYNC] Reconnecting in 5s ({exc})...")
            time.sleep(5)
        finally:
            if conn:
                try:
                    conn.disconnect()
                except Exception:
                    pass


if __name__ == "__main__":
    main()

