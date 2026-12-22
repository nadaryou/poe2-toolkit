@echo off
chcp 65001 > nul
cd /d "%~dp0"
title PoE2 Toolkit - Discord通知設定（代表者用）

if not exist "node_modules" (
  echo 先に「1_SETUP.bat」を実行してください。
  pause
  exit /b 1
)

call npm run setup:discord
echo.
pause
