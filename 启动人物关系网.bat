@echo off
chcp 65001 >nul
title 人物关系网

echo.
echo   书籍人物关系网
echo   ─────────────
echo.

:: 启动后端和前端
cd /d "%~dp0"
start /b cmd /c "cd backend && npm run dev"
start /b cmd /c "cd frontend && npm run dev"

:: 等待服务启动
echo   正在启动服务...
timeout /t 5 /nobreak >nul

:: 打开浏览器
start http://localhost:5173

echo.
echo   浏览器已打开，按任意键可关闭此窗口（服务继续运行）
echo.
pause >nul
