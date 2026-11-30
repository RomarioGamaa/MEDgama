@echo off
title MedGama - Versao Web / Computador
echo ========================================================
echo   MedGama: Abrindo no Navegador do Computador
echo ========================================================
set NODE_TLS_REJECT_UNAUTHORIZED=0
cd /d "C:\ProjetosFrilancers\MedGama"
npx expo start --web
pause
