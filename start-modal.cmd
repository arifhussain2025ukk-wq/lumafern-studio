@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (set "PYTHON=python") else (set "PYTHON=py -3")
%PYTHON% -m venv .venv || goto failed
.venv\Scripts\python.exe -m pip install "modal==1.7.1" || goto failed
.venv\Scripts\python.exe deploy.py || goto failed
pause
exit /b 0
:failed
echo Deployment did not finish. Check the error above. Python 3.11 or 3.12 is recommended.
pause
exit /b 1
