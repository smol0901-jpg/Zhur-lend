@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Не найден Node.js. Это бесплатная программа, она нужна для запуска.
  echo  Сейчас откроется страница загрузки: скачайте версию LTS, установите
  echo  и запустите этот файл ещё раз.
  echo.
  start "" https://nodejs.org/ru/download
  pause
  exit /b 1
)
node server.js %*
echo.
echo  Сервер остановлен.
pause
