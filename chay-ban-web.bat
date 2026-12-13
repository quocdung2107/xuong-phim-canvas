@echo off
chcp 65001 >nul
title Xuong Phim Canvas - ban web
cd /d "%~dp0"
echo Ban web tam thoi (khong can Electron).
echo Du lieu luu trong trinh duyet + xuat/nhap JSON du an.
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] May chua cai Node.js. Vao https://nodejs.org tai ban LTS.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Lan chay dau tien: dang cai thu vien...
  call npm install --no-audit --no-fund
)
call npm run build
if errorlevel 1 (
  echo [LOI] Dung app that bai. Chup man hinh loi nay gui lai.
  pause
  exit /b 1
)
echo Dang mo trinh duyet tai http://localhost:4173 ...
start "" http://localhost:4173
call npx vite preview --port 4173
pause
