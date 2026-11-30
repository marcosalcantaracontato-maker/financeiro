' Abre o robo do WhatsApp sem janela (copiado para a pasta Inicializar do Windows)
Set sh = CreateObject("WScript.Shell")
sh.Run """" & sh.ExpandEnvironmentStrings("%USERPROFILE%") & "\financeiro\whatsapp\iniciar.cmd""", 0, False
