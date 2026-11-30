# Windows: liga o registro de conexões BLOQUEADAS pelo firewall (evento 5157, log Segurança) e deixa o firewall fechado na entrada.
# Rodar como administrador (ou pela tarefa assinada do PMon). Não liga "conexões permitidas" (5156) — gera volume demais.
auditpol /set /subcategory:"Filtering Platform Connection" /failure:enable /success:disable
Set-NetFirewallProfile -Profile Domain,Private,Public -Enabled True -DefaultInboundAction Block -DefaultOutboundAction Allow
# Aumenta o log Segurança para não perder os 5157 (512 MB)
wevtutil sl Security /ms:536870912
# Conferir: Get-WinEvent -FilterHashtable @{LogName='Security';Id=5157} -MaxEvents 5 | Format-List TimeCreated,Message
