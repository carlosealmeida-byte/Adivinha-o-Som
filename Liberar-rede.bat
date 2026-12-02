@echo off
REM Libera o jogo para outros aparelhos da rede (Wi-Fi, cabo ou Radmin VPN). Rode uma vez.
net session >nul 2>&1
if %errorlevel% neq 0 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
for %%P in (8080 8081 8082 8083) do (
  netsh http delete urlacl url=http://+:%%P/ >nul 2>&1
  netsh http add urlacl url=http://+:%%P/ sddl="D:(A;;GX;;;WD)"
)
netsh advfirewall firewall delete rule name="Adivinha o Som" >nul 2>&1
netsh advfirewall firewall add rule name="Adivinha o Som" dir=in action=allow protocol=TCP localport=8080-8083 profile=any
echo.
echo Pronto! Agora abra o Jogar.bat normalmente.
pause
