@echo off
setlocal
cd /d %~dp0
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js no esta instalado o no esta en PATH.
  exit /b 1
)

if not exist "apps\api\dist\main.js" (
  echo [INFO] No existe build de API. Construyendo...
  call npm run build -w @hammock/db -w @hammock/security -w @hammock/api
  if errorlevel 1 exit /b 1
)

if not exist "apps\web\.next\standalone\apps\web\server.js" (
  echo [INFO] No existe build de Web. Construyendo...
  call npm run build -w @hammock/web
  if errorlevel 1 exit /b 1
)

echo.
echo Iniciando Hammock local...
echo API: http://127.0.0.1:4001
echo WEB: http://127.0.0.1:3002
echo.
node scripts\start-local.mjs
