@echo off
setlocal
where node >nul 2>nul || (echo Install Node.js LTS first.& pause & exit /b 1)
if "%~1"=="" (set /p "SRC=Unity WebGL build folder (full path): ") else (set "SRC=%~1")
set "SRC=%SRC:"=%"
if not defined SRC (echo No input folder.& pause & exit /b 1)
for %%I in ("%SRC%") do set "DST=%%~dpI%%~nxI_Verse8"
node "%~dp0convert.mjs" "%SRC%" "%DST%"
if errorlevel 1 (pause & exit /b 1)
echo Output: "%DST%"
pause
