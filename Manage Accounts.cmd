@echo off
cd /d "%~dp0"
"..\.venv\Scripts\python.exe" server\local.py --accounts
pause
