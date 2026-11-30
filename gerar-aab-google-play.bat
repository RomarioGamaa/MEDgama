@echo off
title MedGama - Gerar Pacote para Google Play Store (.aab)
echo ========================================================
echo   MedGama: Gerador de Pacote Google Play Store (.aab)
echo ========================================================
echo.
echo Este processo vai compilar o Android App Bundle (.aab)
echo assinado para publicacao oficial na Google Play Store.
echo.
set NODE_TLS_REJECT_UNAUTHORIZED=0
cd /d "C:\ProjetosFrilancers\MedGama"
npx eas build -p android --profile production
pause
