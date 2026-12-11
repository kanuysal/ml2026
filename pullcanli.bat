@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo  MINA LIDYA // CANLIDAN GUNCEL DURUMU CEK (MAIN)
echo ==================================================

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo [HATA] Bu klasor bir Git deposu degil.
  pause
  exit /b 1
)

echo [1/3] Uzak sunucu (origin) kontrol ediliyor...
git fetch origin main
if errorlevel 1 (
  echo [HATA] origin/main alinamadi. Baglantiyi veya kimlik bilgilerini kontrol et.
  pause
  exit /b 1
)

echo [2/3] Lokal degisiklikler korunarak rebase yapiliyor...
git pull --rebase --autostash origin main
if errorlevel 1 (
  echo [DIKKAT] Rebase sirasinda cakisma cikti. Manuel kontrol gerekiyor.
  pause
  exit /b 1
)

echo [3/3] Yeni paket varsa kontrol ediliyor...
if exist package-lock.json (
  git diff --name-only HEAD@{1} HEAD 2>nul | findstr /i "package.json package-lock.json" >nul
  if not errorlevel 1 (
    echo package.json degismis, npm install calistiriliyor...
    call npm install
  )
)

echo.
echo [TAMAM] Canlidaki guncel durum basariyla indirildi.
pause