@echo off
title Knightfall Groq Edition 8 Material
echo Opening Knightfall Groq Edition 8 Material. Look for Groq Edition 8 Material next to Knightfall.
cd /d "%~dp0"
py -3 --version >nul 2>nul
if errorlevel 1 (
 python knightfall.py
) else (
 py -3 knightfall.py
)
pause
