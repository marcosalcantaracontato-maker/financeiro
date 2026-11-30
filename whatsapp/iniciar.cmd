@echo off
rem Roda o robô do WhatsApp e reinicia se cair (para se o celular desconectou: código 3; ou se já estava rodando: 0)
cd /d "%~dp0"
:de_novo
node robo.mjs >> robo-saida.log 2>&1
if %errorlevel%==0 exit /b
if %errorlevel%==3 exit /b
timeout /t 30 /nobreak >nul
goto de_novo
