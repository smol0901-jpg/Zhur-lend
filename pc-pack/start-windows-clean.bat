@echo off
chcp 65001 >nul
cd /d "%~dp0"
call start-windows.bat --clean
