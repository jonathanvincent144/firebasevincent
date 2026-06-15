import React, { useState, useEffect, useRef } from "react";
import { Mic, MicOff, Send, History, Keyboard, Info, CheckCircle2, AlertTriangle, MessageSquare, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SpeechLogEntry } from "../types";

interface VoiceAssistantProps {
  onTriggerCommand: (actionType: 'relay' | 'all' | 'variasi', index: number | null, value: boolean | number) => void;
  suhuValue: number;
  kelembapanValue: number;
}

// Extend Window interface for Web Speech API in TypeScript
declare global {
  interface Window {
    SpeechRecognition?: any;
    webkitSpeechRecognition?: any;
  }
}

export default function VoiceAssistant({ onTriggerCommand, suhuValue, kelembapanValue }: VoiceAssistantProps) {
  const [isListening, setIsListening] = useState(false);
  const [typedCommand, setTypedCommand] = useState("");
  const [transcript, setTranscript] = useState("");
  const [isKeyboardMode, setIsKeyboardMode] = useState(false);
  const [logs, setLogs] = useState<SpeechLogEntry[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [browserSupported, setBrowserSupported] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const recognitionRef = useRef<any>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setBrowserSupported(false);
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = "id-ID"; // Set to Indonesian

    rec.onstart = () => {
      setIsListening(true);
      setTranscript("Mendengarkan...");
      setErrorMessage("");
    };

    rec.onerror = (event: any) => {
      console.error("Speech recognition error", event.error);
      setIsListening(false);
      if (event.error === "not-allowed") {
        setErrorMessage("Izin mikrofon ditolak.");
      } else {
        setErrorMessage(`Galat suara: ${event.error}`);
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    rec.onresult = (event: any) => {
      const resultText = event.results[0][0].transcript;
      setTranscript(resultText);
      processCommandText(resultText);
    };

    recognitionRef.current = rec;
  }, []);

  const toggleListening = () => {
    if (!browserSupported) {
      setErrorMessage("Speech Recognition tidak didukung di browser ini.");
      setIsKeyboardMode(true);
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      try {
        setTranscript("");
        recognitionRef.current?.start();
      } catch (err) {
        console.error(err);
        setErrorMessage("Gagal mengaktifkan mikrofon.");
      }
    }
  };

  // Central Command Parser
  const processCommandText = (text: string) => {
    if (!text.trim()) return;

    const lower = text.toLowerCase().trim();
    let actionName = "";
    let isUnderstood = false;

    // 1. All Relays Controls
    if (
      lower.includes("hidupkan semua") || 
      lower.includes("nyalakan semua") || 
      lower.includes("semua hidup") || 
      lower.includes("semua on") || 
      lower.includes("aktifkan semua")
    ) {
      onTriggerCommand('all', null, true);
      actionName = "Menghidupkan semua relay";
      isUnderstood = true;
    } 
    else if (
      lower.includes("matikan semua") || 
      lower.includes("semua mati") || 
      lower.includes("semua off") || 
      lower.includes("nonaktifkan semua")
    ) {
      onTriggerCommand('all', null, false);
      actionName = "Mematikan semua relay";
      isUnderstood = true;
    }
    // 2. Variations Controls
    else if (
      lower.includes("variasi satu") || 
      lower.includes("variasi 1") || 
      lower.includes("pola satu") || 
      lower.includes("pola 1")
    ) {
      onTriggerCommand('variasi', null, 1);
      actionName = "Mengaktifkan pola Variasi 1";
      isUnderstood = true;
    }
    else if (
      lower.includes("variasi dua") || 
      lower.includes("variasi 2") || 
      lower.includes("pola dua") || 
      lower.includes("pola 2")
    ) {
      onTriggerCommand('variasi', null, 2);
      actionName = "Mengaktifkan pola Variasi 2";
      isUnderstood = true;
    }
    else if (
      lower.includes("matikan variasi") || 
      lower.includes("variasi mati") || 
      lower.includes("hentikan variasi") || 
      lower.includes("variasi off") ||
      lower.includes("reset variasi") ||
      lower.includes("normal")
    ) {
      onTriggerCommand('variasi', null, 0);
      actionName = "Menghentikan variasi (Kembali normal)";
      isUnderstood = true;
    }
    // 3. Simple Environmental Checks
    else if (
      lower.includes("suhu") || 
      lower.includes("berapa suhu") || 
      lower.includes("temperatur")
    ) {
      actionName = `Suhu sensor saat ini adalah ${suhuValue.toFixed(2)} °C`;
      isUnderstood = true;
      // Synthesize audio feedback if possible
      speakText(`Suhu saat ini adalah ${suhuValue.toFixed(1)} derajat Celcius.`);
    }
    else if (
      lower.includes("kelembapan") || 
      lower.includes("kelembaban") || 
      lower.includes("berapa kelembaban")
    ) {
      actionName = `Kelembapan saat ini adalah ${kelembapanValue.toFixed(2)} %`;
      isUnderstood = true;
      speakText(`Kelembaban saat ini adalah ${kelembapanValue.toFixed(0)} persen.`);
    }
    // 4. Individual Relay Controls
    else {
      // Find relay target index (1 to 4)
      let relayIndex: number | null = null;
      if (lower.includes("relay 1") || lower.includes("relay satu") || lower.includes("saklar 1") || lower.includes("saklar satu")) {
        relayIndex = 1;
      } else if (lower.includes("relay 2") || lower.includes("relay dua") || lower.includes("saklar 2") || lower.includes("saklar dua")) {
        relayIndex = 2;
      } else if (lower.includes("relay 3") || lower.includes("relay tiga") || lower.includes("saklar 3") || lower.includes("saklar tiga")) {
        relayIndex = 3;
      } else if (lower.includes("relay 4") || lower.includes("relay empat") || lower.includes("saklar 4") || lower.includes("saklar empat")) {
        relayIndex = 4;
      }

      if (relayIndex !== null) {
        const isTurningOn = 
          lower.includes("hidup") || 
          lower.includes("nyala") || 
          lower.includes("on") || 
          lower.includes("aktif") || 
          lower.includes("jalankan");

        const isTurningOff = 
          lower.includes("mati") || 
          lower.includes("off") || 
          lower.includes("nonaktif") || 
          lower.includes("padam");

        if (isTurningOn) {
          onTriggerCommand('relay', relayIndex, true);
          actionName = `Menghidupkan Relay ${relayIndex}`;
          isUnderstood = true;
        } else if (isTurningOff) {
          onTriggerCommand('relay', relayIndex, false);
          actionName = `Mematikan Relay ${relayIndex}`;
          isUnderstood = true;
        } else {
          actionName = `Perintah Relay ${relayIndex} kurang jelas (sebutkan "nyalakan" atau "matikan")`;
        }
      }
    }

    if (!isUnderstood && !actionName) {
      actionName = 'Perintah tidak dikenali. Silakan coba perintah lain.';
    }

    // Append to logs
    const newLog: SpeechLogEntry = {
      id: Math.random().toString(),
      text,
      status: isUnderstood ? 'understood' : 'ignored',
      action: actionName,
      timestamp: new Date()
    };

    setLogs(prev => [newLog, ...prev].slice(0, 15)); // Keep last 15 entries
  };

  const speakText = (msg: string) => {
    if ('speechSynthesis' in window) {
      const speech = new SpeechSynthesisUtterance(msg);
      speech.lang = "id-ID";
      speech.volume = 1;
      speech.rate = 1;
      speech.pitch = 1;
      window.speechSynthesis.speak(speech);
    }
  };

  const handleKeyboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedCommand.trim()) return;
    setTranscript(typedCommand);
    processCommandText(typedCommand);
    setTypedCommand("");
  };

  return (
    <div className="bg-brand-card rounded-2xl p-5 border border-brand-teal/30 shadow-[0_0_20px_rgba(102,252,241,0.05)] flex flex-col items-stretch">
      <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#0B0C10]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-brand-cyan/10 flex items-center justify-center text-brand-cyan">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] text-brand-teal font-bold uppercase tracking-wider">Voice Assistant System</p>
            <h3 className="font-bold text-white text-xs uppercase tracking-tight">Pengendali Suara Pintar</h3>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setIsKeyboardMode(!isKeyboardMode)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${isKeyboardMode ? 'bg-[#66FCF1]/20 text-brand-cyan' : 'text-slate-400 hover:bg-white/5'}`}
            title={isKeyboardMode ? "Gunakan suara" : "Gunakan keyboard"}
          >
            <Keyboard className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowLogs(!showLogs)}
            className={`p-1.5 rounded-lg transition-colors relative cursor-pointer ${showLogs ? 'bg-[#45A29E]/20 text-brand-teal' : 'text-slate-400 hover:bg-white/5'}`}
            title="Riwayat Perintah"
          >
            <History className="w-4 h-4" />
            {logs.length > 0 && (
              <span className="absolute top-0 right-0 w-2 h-2 bg-brand-cyan rounded-full animate-ping" />
            )}
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 text-[11px] text-orange-300 flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Voice controls with soundwaves */}
      <AnimatePresence mode="wait">
        {!isKeyboardMode ? (
          <motion.div
            key="mic-mode"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center py-3 gap-3"
          >
            <div className="relative">
              {isListening && (
                <>
                  <span className="absolute -inset-4 bg-brand-cyan/20 rounded-full animate-ping" />
                  <span className="absolute -inset-8 bg-brand-cyan/5 rounded-full animate-pulse" />
                </>
              )}
              <motion.button
                onClick={toggleListening}
                whileTap={{ scale: 0.95 }}
                className={`w-16 h-16 rounded-full flex items-center justify-center border transition-all cursor-pointer ${
                  isListening 
                    ? 'bg-red-500/15 border-red-500 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]' 
                    : 'bg-brand-cyan/10 border-brand-teal/40 text-brand-cyan hover:bg-brand-cyan/20 shadow-[0_0_12px_rgba(102,252,241,0.05)]'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-7 h-7" />
                ) : (
                  <Mic className="w-7 h-7 animate-pulse" />
                )}
              </motion.button>
            </div>

            <div className="flex items-center gap-3">
              <p className="text-xs text-brand-text font-medium text-center">
                {isListening ? "Silakan bicara sekarang..." : "Tekan tombol untuk memberi instruksi suara"}
              </p>
              
              {/* Telemetry wave bar indicators from design draft */}
              <div className="flex gap-0.5 items-center px-1">
                <span className={`w-0.5 h-2.5 bg-brand-cyan rounded-full ${isListening ? 'animate-bounce' : 'opacity-40'}`}></span>
                <span className={`w-0.5 h-4 bg-brand-cyan rounded-full ${isListening ? 'animate-play' : 'opacity-40'}`} style={{ animationDelay: '0.1s' }}></span>
                <span className={`w-0.5 h-2 bg-brand-cyan rounded-full ${isListening ? 'animate-bounce' : 'opacity-40'}`} style={{ animationDelay: '0.2s' }}></span>
                <span className={`w-0.5 h-5 bg-brand-cyan rounded-full ${isListening ? 'animate-play' : 'opacity-40'}`} style={{ animationDelay: '0.3s' }}></span>
              </div>
            </div>

            {transcript && (
              <div className="w-full text-center px-4 mt-1">
                <p className="text-[10px] text-brand-teal uppercase font-bold tracking-wider mb-1">Hasil Deteksi:</p>
                <div className="bg-brand-bg border border-brand-teal/10 rounded-xl px-3 py-2 text-xs text-white inline-block font-mono">
                  &ldquo;{transcript}&rdquo;
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.form
            key="keyboard-mode"
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            onSubmit={handleKeyboardSubmit}
            className="space-y-3"
          >
            <div className="relative flex items-center">
              <input
                type="text"
                placeholder="Contoh: 'nyalakan semua' atau 'matikan relay 2'"
                value={typedCommand}
                onChange={(e) => setTypedCommand(e.target.value)}
                className="w-full py-2.5 pl-3.5 pr-12 bg-brand-bg border border-brand-teal/10 rounded-xl text-xs text-white placeholder-slate-500 outline-none focus:border-brand-cyan/50 focus:ring-1 focus:ring-brand-cyan/25"
              />
              <button
                type="submit"
                className="absolute right-2 p-1.5 bg-brand-cyan text-brand-bg hover:brightness-110 rounded-lg transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            {transcript && (
              <div className="text-center">
                <span className="text-[9px] text-[#45A29E] uppercase font-bold tracking-wider">Instruksi Terakhir: </span>
                <span className="text-xs font-mono text-brand-cyan">"{transcript}"</span>
              </div>
            )}
          </motion.form>
        )}
      </AnimatePresence>

      <InfoPanel />
      {/* Commands History overlay */}
      <AnimatePresence>
        {showLogs && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-[#0B0C10] mt-3 pt-3 flex flex-col"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-brand-text">Log Respon Suara</span>
              <button 
                onClick={() => setLogs([])} 
                className="text-[10px] text-brand-teal hover:text-red-400 transition-colors cursor-pointer"
              >
                Hapus Log
              </button>
            </div>

            <div className="max-h-40 overflow-y-auto space-y-2 pr-1 text-xs">
              {logs.length === 0 ? (
                <div className="text-center py-4 text-brand-text/50 text-[11px]">
                  <MessageSquare className="w-5 h-5 mx-auto mb-1 opacity-40 text-brand-teal" />
                  Belum ada log perintah yang dijalankan
                </div>
              ) : (
                logs.map(log => (
                  <div key={log.id} className="p-2 rounded-xl bg-brand-bg/80 border border-brand-teal/10 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-brand-cyan truncate max-w-[180px]">"{log.text}"</span>
                      <span className="text-[9px] text-zinc-500">
                        {log.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      {log.status === 'understood' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      )}
                      <span className={log.status === 'understood' ? 'text-emerald-300' : 'text-zinc-400'}>
                        {log.action}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function InfoPanel() {
  return (
    <div className="mt-4 p-3 bg-brand-bg/60 border border-brand-teal/15 rounded-2xl flex gap-2.5 items-start">
      <Info className="w-4 h-4 text-brand-cyan shrink-0 mt-0.5" />
      <div className="text-[10px] leading-relaxed text-brand-text">
        <p className="font-semibold text-white mb-0.5">Daftar Contoh Perintah (ID):</p>
        <ul className="list-disc pl-3.5 space-y-1 text-brand-text/90">
          <li>&ldquo;Nyalakan relay dua&rdquo; / &ldquo;Nyalakan relay 2&rdquo;</li>
          <li>&ldquo;Matikan relay satu&rdquo; / &ldquo;Matikan relay 1&rdquo;</li>
          <li>&ldquo;Nyalakan semua&rdquo; / &ldquo;Matikan semua&rdquo;</li>
          <li>&ldquo;Aktifkan variasi 1&rdquo; / &ldquo;Hentikan variasi&rdquo;</li>
          <li>&ldquo;Berapa suhu saat ini?&rdquo; / &ldquo;Suhu&rdquo;</li>
        </ul>
      </div>
    </div>
  );
}

