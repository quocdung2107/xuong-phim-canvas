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

echo Dang kiem tra thu vien (lan dau co the mat vai phut)...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo [LOI] Cai thu vien that bai. Kiem tra ket noi mang roi chay lai.
  pause
  exit /b 1
)
echo.

rem --- Tu sua loi Electron chua tai duoc file chay (electron.exe) ---
if not exist "node_modules\electron\dist\electron.exe" (
  echo Phat hien Electron chua tai duoc file chay. Dang tai lai...
  call node "node_modules\electron\install.js"
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Tai truc tiep chua duoc, thu lai qua may chu du phong...
  set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"
  if exist "node_modules\electron\path.txt" del /q "node_modules\electron\path.txt"
  call node "node_modules\electron\install.js"
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Van chua duoc, cai lai rieng goi Electron...
  rmdir /s /q "node_modules\electron"
  call npm install --no-audit --no-fund
  call node "node_modules\electron\install.js"
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo.
  echo [LOI] Van chua tai duoc Electron sau 3 cach thu.
  echo Thuong do mang chan tai file tu GitHub hoac phan mem diet virus chan.
  echo Ban co the dung tam ban web: bam dup file chay-ban-web.bat
  echo Hoac chup man hinh nay gui lai de sua tiep.
  echo.
  pause
  exit /b 1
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
