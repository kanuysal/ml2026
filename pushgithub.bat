@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ==================================================
echo  MINA LIDYA // LOKAL DEGISIKLIKLERI GITHUB'A GONDER
echo ==================================================

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo [HATA] Bu klasor bir Git deposu degil.
  pause
  exit /b 1
)

echo [1/4] Once canlidaki son durum cekiliyor...
git fetch origin main
if errorlevel 1 (
  echo [HATA] origin/main erisilemedi. Islem iptal edildi.
  pause
  exit /b 1
)

git pull --rebase --autostash origin main
if errorlevel 1 (
  echo [HATA] Rebase cakismasi var. Once cakismayi coz, force push yapilmayacak.
  pause
  exit /b 1
)

echo.
echo [2/4] Degisen ve yeni dosyalar:
git status -s

git status --porcelain >nul 2>&1
if errorlevel 1 (
  echo Degisecek yeni dosya yok.
  goto CHECK_AHEAD
)

echo.
set /p COMMIT_MSG="Commit mesaji (bos birakirsan varsayilan mesaj kullanilir): "
if "%COMMIT_MSG%"=="" set COMMIT_MSG=Atelier update (%date% %time%)

git add -A
git commit -m "%COMMIT_MSG%"
if errorlevel 1 (
  echo [HATA] Commit olusturulamadi.
  pause
  exit /b 1
)

:CHECK_AHEAD
echo.
echo [3/4] Gonderilecek commitler:
git log origin/main..HEAD --oneline

echo.
set /p CONFIRM="origin/main dalina push yapilsin mi? (E/H): "
if /i not "%CONFIRM%"=="E" (
  echo Islem iptal edildi.
  pause
  exit /b 1
)

echo [4/4] GitHub'a gonderiliyor...
git push -u origin main
if errorlevel 1 (
  echo [HATA] Push basarisiz oldu.
  pause
  exit /b 1
)

echo.
echo [TAMAM] Degisiklikler basariyla GitHub'a gonderildi.
pause