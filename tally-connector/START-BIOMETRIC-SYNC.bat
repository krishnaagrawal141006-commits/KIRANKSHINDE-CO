@echo off
title FinSync Biometric & RFID Card LAN Bridge
cd /d "%~dp0"
python biometric_sync.py --ip 192.168.1.201 --port 4370
pause

