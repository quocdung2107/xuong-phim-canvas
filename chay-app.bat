@echo off
chcp 65001 >nul
title Xuong Phim Canvas
cd /d "%~dp0"

echo ============================================
echo   XUONG PHIM CANVAS - khoi dong app
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] May chua cai Node.js.
  echo Hay vao https://nodejs.org tai ban LTS, cai dat xong roi bam dup file nay lai.
  echo.
  pause
  exit /b 1
)

for /f "delims=" %%v in ('node -v') do echo Node.js: %%v
echo.

if not exist node_modules (
  echo Lan chay dau tien: dang cai thu vien, co the mat vai phut...
  echo Cu de cua so nay chay, dung tat.
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo [LOI] Cai thu vien that bai. Kiem tra ket noi mang roi chay lai.
    pause
    exit /b 1
  )
  echo Cai xong.
  echo.
)

echo Dang dung ban moi nhat va mo app...
call npm run build
if errorlevel 1 (
  echo.
  echo [LOI] Dung app that bai. Chup man hinh loi nay gui lai de sua.
  pause
  exit /b 1
)

echo Mo cua so app... (dong cua so app de thoat)
call npm start

echo.
echo App da dong. Bam phim bat ky de dong cua so nay.
pause >nul
