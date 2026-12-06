@echo off
cd /d "%~dp0"
if not exist "..\.venv\Scripts\python.exe" (
  echo Follow the PostgreSQL setup instructions in README.md first.
  pause
  exit /b 1
)
echo Open http://127.0.0.1:8080 once the server starts.
"..\.venv\Scripts\python.exe" server\local.py
pause
