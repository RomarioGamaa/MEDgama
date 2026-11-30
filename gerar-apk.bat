@echo off
title MedGama - Gerar Instalador APK (Android)
echo ========================================================
echo   MedGama: Gerador de APK Android Independente
echo ========================================================
echo.
echo Este processo vai compilar o instalador direto (.apk)
echo para instalar no seu celular Android sem precisar do Expo Go.
echo.
echo Se ainda nao tiver feito login na sua conta gratuita do Expo,
echo digite seu e-mail e senha quando solicitado (ou crie uma em expo.dev).
echo.
set NODE_TLS_REJECT_UNAUTHORIZED=0
cd /d "C:\ProjetosFrilancers\MedGama"
npx eas build -p android --profile preview
pause
