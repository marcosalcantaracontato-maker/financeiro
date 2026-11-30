"""Transcreve um áudio (ogg/opus do WhatsApp) em português, localmente. Uso: python transcrever.py arquivo.ogg
O áudio é decodificado pelo ffmpeg (o PyAV instalado não é compatível com esta versão do faster-whisper)."""
import subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
pcm = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-i", sys.argv[1], "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
                     capture_output=True, check=True).stdout
audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768.0
modelo = WhisperModel("small", device="cpu", compute_type="int8")
partes, _ = modelo.transcribe(audio, language="pt", vad_filter=True)
sys.stdout.reconfigure(encoding="utf-8")
print(" ".join(p.text.strip() for p in partes).strip())
