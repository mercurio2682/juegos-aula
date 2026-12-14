@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo   PUBLICANDO JUEGOS DE CLASE EN GITHUB...
echo ============================================
echo.

node scripts\build-catalog.mjs
if errorlevel 1 (
    echo [ERROR] No se pudo generar el catalogo.
    pause
    exit /b 1
)

git add -A
git diff --cached --quiet
if not errorlevel 1 (
    echo No hay cambios nuevos que publicar.
    pause
    exit /b 0
)

for /f "tokens=1-3 delims=/ " %%a in ('date /t') do set FECHA=%%a-%%b-%%c
git commit -m "Actualizar juegos de clase (%FECHA%)"
git push origin main

if errorlevel 1 (
    echo.
    echo [ERROR] No se pudo subir a GitHub. Revisa tu conexion o sesion de git.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   LISTO! En ~30 segundos estara online.
echo ============================================
pause
