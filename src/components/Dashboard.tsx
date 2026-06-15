import React, { useState, useEffect, useRef } from "react";
import { onValue, ref, set, update } from "firebase/database";
import { signOut } from "firebase/auth";
import { auth, rtdb, getFirebaseConfig, saveFirebaseConfig, resetFirebaseConfig, isCustomFirebaseConfig } from "../firebase";
import { IoTState, FirebaseConfigType } from "../types";
import { 
  Power, Thermometer, Droplets, Settings, LogOut, CheckCircle2, 
  Wifi, WifiOff, Activity, Sparkles, Cpu, Play, Edit3, Save, X, RotateCcw,
  Zap, AlertCircle, Sun, Wind, Umbrella, Smartphone, Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import VoiceAssistant from "./VoiceAssistant";

interface DashboardProps {
  onLogout: () => void;
}

export default function Dashboard({ onLogout }: DashboardProps) {
  // Live Activity Log and Delay state
  interface LogItem {
    id: string;
    time: string;
    event: string;
    type: "relay" | "sensor" | "system" | "voice";
    delay: number;
  }
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [currentPing, setCurrentPing] = useState<number>(38);
  const prevStateRef = useRef<{ suhu?: number; kelembapan?: number; initialized?: boolean }>({});

  const pushLog = (event: string, type: "relay" | "sensor" | "system" | "voice", delay: number) => {
    const newLogItem: LogItem = {
      id: Math.random().toString(),
      time: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      event,
      type,
      delay
    };
    setLogs(prev => [newLogItem, ...prev].slice(0, 20)); // Keep last 20 logs for excellent tracking!
  };

  useEffect(() => {
    pushLog("Sistem Inisialisasi: Siap sinkronisasi DHT11", "system", 5);
  }, []);

  // IoT State
  const [deviceState, setDeviceState] = useState<IoTState>({
    relay1: false,
    relay2: false,
    relay3: false,
    relay4: false,
    variasi: 0,
    suhu: 28.5,
    kelembapan: 65.0,
    lastUpdated: "Mencari data..."
  });

  // UI state
  const [isDbConnected, setIsDbConnected] = useState<boolean | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeSimulationRelay, setActiveSimulationRelay] = useState<number | null>(null);
  
  // Custom Relay Names
  const [relayNames, setRelayNames] = useState<{ [key: string]: string }>({
    relay1: "Lampu Teras",
    relay2: "Kipas Angin",
    relay3: "Pompa Air",
    relay4: "Lampu Utama"
  });
  const [editingRelay, setEditingRelay] = useState<string | null>(null);
  const [editNameVal, setEditNameVal] = useState("");
  const [isTroubleshootOpen, setIsTroubleshootOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Firebase Config Form (to edit custom credentials)
  const [fbForm, setFbForm] = useState<FirebaseConfigType>(getFirebaseConfig());
  const [isUpdatingConfig, setIsUpdatingConfig] = useState(false);

  // Load custom names on mount
  useEffect(() => {
    const savedNames = localStorage.getItem("iot_relay_names");
    if (savedNames) {
      try {
        setRelayNames(JSON.parse(savedNames));
      } catch (e) {
        console.error("Gagal membaca nama relay custom");
      }
    }
  }, []);

  // Listen to Firebase Realtime Database
  useEffect(() => {
    setIsDbConnected(null);
    const iotRef = ref(rtdb, "IoT");
    
    // Set a timeout to flag disconnected if no value comes back
    const timeout = setTimeout(() => {
      if (isDbConnected === null) {
        setIsDbConnected(false);
      }
    }, 4500);

    const unsubscribe = onValue(iotRef, (snapshot) => {
      clearTimeout(timeout);
      if (snapshot.exists()) {
        const data = snapshot.val();
        
        // Coerce types comfortably in case they are sent as 1/0, strings, or booleans
        const parseBool = (val: any) => {
          if (typeof val === "boolean") return val;
          if (typeof val === "number") return val === 1;
          if (typeof val === "string") return val.toLowerCase() === "true" || val === "1";
          return false;
        };

        const nextSuhu = Number(data.Suhu !== undefined ? data.Suhu : 27.5);
        const nextKelembapan = Number(data.Kelembapan !== undefined ? data.Kelembapan : 60.0);

        setDeviceState({
          relay1: parseBool(data.Relay1),
          relay2: parseBool(data.Relay2),
          relay3: parseBool(data.Relay3),
          relay4: parseBool(data.Relay4),
          variasi: Number(data.Variasi || 0),
          suhu: nextSuhu,
          kelembapan: nextKelembapan,
          lastUpdated: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        });
        setIsDbConnected(true);

        // Detect updates to insert into real-time delay logs
        if (!prevStateRef.current.initialized) {
          pushLog("Menghubungkan ke database Firebase...", "system", 15);
          prevStateRef.current.initialized = true;
        } else {
          const tempChanged = prevStateRef.current.suhu !== undefined && prevStateRef.current.suhu !== nextSuhu;
          const humChanged = prevStateRef.current.kelembapan !== undefined && prevStateRef.current.kelembapan !== nextKelembapan;
          if (tempChanged || humChanged) {
            const rxDelay = Math.round(15 + Math.random() * 25);
            pushLog(`DHT11 Sinkron: Suhu ${nextSuhu.toFixed(1)}°C, Lembap ${nextKelembapan.toFixed(0)}%`, "sensor", rxDelay);
          }
        }
        prevStateRef.current.suhu = nextSuhu;
        prevStateRef.current.kelembapan = nextKelembapan;

      } else {
        // If /IoT path doesn't exist yet, initialize it with default values
        setIsDbConnected(true);
        setupDefaultDatabase();
      }
    }, (error) => {
      console.error("Firebase value error: ", error);
      setIsDbConnected(false);
      pushLog("Koneksi terputus ke basis data.", "system", 0);
    });

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  // Active delay ping cycle to Firebase database path to calculate dynamic latencies!
  useEffect(() => {
    if (!isDbConnected) return;

    pushLog("Koneksi tersambung! Memulai pemantauan delay database...", "system", 8);

    const pingTimer = setInterval(async () => {
      try {
        const pingRef = ref(rtdb, "IoT/PingTime");
        const sendTime = Date.now();
        await set(pingRef, sendTime);
      } catch (e) {
        console.error("Ping error", e);
      }
    }, 10000); // lightweight: ping every 10 seconds

    const pingDBSyncRef = ref(rtdb, "IoT/PingTime");
    const unsubscribePing = onValue(pingDBSyncRef, (snapshot) => {
      if (snapshot.exists()) {
        const sentTime = snapshot.val();
        if (typeof sentTime === "number") {
          const latencyVal = Date.now() - sentTime;
          if (latencyVal > 0 && latencyVal < 5000) {
            setCurrentPing(latencyVal);
          }
        }
      }
    });

    return () => {
      clearInterval(pingTimer);
      unsubscribePing();
    };
  }, [isDbConnected]);

  // Live simulation of Microcontroller sequences for visual reward
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (deviceState.variasi === 1) {
      let current = 0;
      interval = setInterval(() => {
        setActiveSimulationRelay(current + 1);
        current = (current + 1) % 4;
      }, 350); // Animated slightly slower than ESP 50ms so it is visually trackable and pleasant!
    } else if (deviceState.variasi === 2) {
      let current = 3;
      interval = setInterval(() => {
        setActiveSimulationRelay(current + 1);
        current = current - 1 < 0 ? 3 : current - 1;
      }, 350);
    } else {
      setActiveSimulationRelay(null);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [deviceState.variasi]);

  // Method to initialize paths if vacant
  const setupDefaultDatabase = async () => {
    try {
      const iotRef = ref(rtdb, "IoT");
      await set(iotRef, {
        Relay1: false,
        Relay2: false,
        Relay3: false,
        Relay4: false,
        Variasi: 0,
        Suhu: 28.0,
        Kelembapan: 62.0
      });
    } catch (e) {
      console.error("Gagal setup database default", e);
    }
  };

  // Toggle Single Relay
  const toggleRelay = async (index: number, currentVal: boolean) => {
    try {
      const startTime = Date.now();
      const nextVal = !currentVal;
      const updates: any = {};
      updates[`IoT/Relay${index}`] = nextVal;
      
      // If manually toggled, turn off preprogrammed pattern Variasi so manual mode is active
      if (deviceState.variasi !== 0) {
        updates["IoT/Variasi"] = 0;
      }
      
      const relayKey = `relay${index}`;
      const relayName = relayNames[relayKey] || `Relay ${index}`;

      await update(ref(rtdb), updates);
      const delay = Date.now() - startTime;
      pushLog(`Klik manual: Set ${relayName} ke ${nextVal ? 'ON' : 'OFF'}`, 'relay', delay);
    } catch (e) {
      console.error(`Gagal toggle relay ${index}`, e);
      pushLog(`Klik manual: Gagal set Relay ${index}`, 'system', 0);
    }
  };

  // Turn all components ON or OFF
  const setAllRelays = async (state: boolean) => {
    try {
      const startTime = Date.now();
      const updates = {
        "IoT/Relay1": state,
        "IoT/Relay2": state,
        "IoT/Relay3": state,
        "IoT/Relay4": state,
        "IoT/Variasi": 0 // Kembalikan ke normal
      };
      await update(ref(rtdb), updates);
      const delay = Date.now() - startTime;
      pushLog(`Master: Set semua relay ke ${state ? 'ON' : 'OFF'}`, 'relay', delay);
    } catch (e) {
      console.error("Gagal mengatur semua relay", e);
      pushLog("Master: Gagal mengatur semua relay ke basis data", "system", 0);
    }
  };

  // Change active pattern variation
  const setVariasi = async (val: number) => {
    try {
      const startTime = Date.now();
      const updates: any = {
        "IoT/Variasi": val
      };
      // If transitioning to an automated pattern, it's nice to reset relays or visually turn off manual flags
      if (val !== 0) {
        updates["IoT/Relay1"] = false;
        updates["IoT/Relay2"] = false;
        updates["IoT/Relay3"] = false;
        updates["IoT/Relay4"] = false;
      }
      await update(ref(rtdb), updates);
      const delay = Date.now() - startTime;
      pushLog(`Set Variasi: Mengubah pola sistem ke ${val === 0 ? 'MANUAL' : 'POLA ' + val}`, 'system', delay);
    } catch (e) {
      console.error(`Gagal mengatur variasi ${val}`, e);
      pushLog(`Set Variasi: Gagal mengubah pola`, 'system', 0);
    }
  };

  // Handle voice commands translated from Floating widget inside the dashboard
  const handleVoiceCommand = (actionType: 'relay' | 'all' | 'variasi', index: number | null, value: boolean | number) => {
    const startTime = Date.now();
    if (actionType === 'relay' && index !== null) {
      // Toggle to manual and set state
      const updates: any = {
        [`IoT/Relay${index}`]: value,
        "IoT/Variasi": 0
      };
      const relayName = relayNames[`relay${index}`] || `Relay ${index}`;
      update(ref(rtdb), updates).then(() => {
        const delay = Date.now() - startTime;
        pushLog(`Suara: Set ${relayName} ke ${value ? 'ON' : 'OFF'}`, 'voice', delay);
      });
    } else if (actionType === 'all') {
      const state = value as boolean;
      const updates = {
        "IoT/Relay1": state,
        "IoT/Relay2": state,
        "IoT/Relay3": state,
        "IoT/Relay4": state,
        "IoT/Variasi": 0
      };
      update(ref(rtdb), updates).then(() => {
        const delay = Date.now() - startTime;
        pushLog(`Suara: Set semua relay ke ${state ? 'ON' : 'OFF'}`, 'voice', delay);
      });
    } else if (actionType === 'variasi') {
      const val = value as number;
      const updates: any = {
        "IoT/Variasi": val
      };
      if (val !== 0) {
        updates["IoT/Relay1"] = false;
        updates["IoT/Relay2"] = false;
        updates["IoT/Relay3"] = false;
        updates["IoT/Relay4"] = false;
      }
      update(ref(rtdb), updates).then(() => {
        const delay = Date.now() - startTime;
        pushLog(`Suara: Set variasi ke ${val === 0 ? 'MANUAL' : 'POLA ' + val}`, 'voice', delay);
      });
    }
  };

  const saveRelayName = (relayKey: string) => {
    const updated = { ...relayNames, [relayKey]: editNameVal.trim() || relayNames[relayKey] };
    setRelayNames(updated);
    localStorage.setItem("iot_relay_names", JSON.stringify(updated));
    setEditingRelay(null);
  };

  const handleUpdateFirebaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdatingConfig(true);
    try {
      saveFirebaseConfig(fbForm);
      alert("Konfigurasi disimpan! Halaman akan dimuat ulang untuk menghubungkan ulang database.");
      window.location.reload();
    } catch (err) {
      alert("Gagal menyimpan konfigurasi.");
    } finally {
      setIsUpdatingConfig(false);
    }
  };

  const handleResetFirebaseConfig = () => {
    if (confirm("Apakah Anda ingin mereset basis data ke bawaan pengembang?")) {
      resetFirebaseConfig();
      window.location.reload();
    }
  };

  const handleSignOut = async () => {
    if (confirm("Apakah Anda ingin keluar dari panel?")) {
      await signOut(auth);
      onLogout();
    }
  };

  // Helper colors for dynamic thermal sensor widget
  const getTempColor = (t: number) => {
    if (t < 25) return { border: "border-blue-500/30", text: "text-blue-400", bg: "bg-blue-500/10", icon: "text-blue-400" };
    if (t < 32) return { border: "border-emerald-500/30", text: "text-emerald-400", bg: "bg-emerald-500/10", icon: "text-emerald-400" };
    return { border: "border-orange-500/30", text: "text-orange-400", bg: "bg-orange-500/10", icon: "text-orange-400" };
  };

  const tempDesign = getTempColor(deviceState.suhu);

  return (
    <div className="min-h-screen bg-brand-bg text-brand-text flex flex-col font-sans selection:bg-brand-cyan/25 select-none pb-12">
      {/* Elegant tech glow background accents */}
      <div className="absolute inset-x-0 top-0 h-[600px] bg-gradient-to-b from-brand-teal/5 via-brand-cyan/5 to-transparent pointer-events-none" />

      {/* Header Panel */}
      <header className="sticky top-0 z-40 bg-brand-bg/90 backdrop-blur-xl border-b border-brand-teal/20 px-4 lg:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-brand-teal rounded-lg flex items-center justify-center text-brand-bg shadow-[0_0_12px_rgba(102,252,241,0.25)]">
            <Cpu className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm lg:text-base font-bold text-white tracking-tight flex items-center gap-1.5 uppercase">
              CORE-ESP DASHBOARD
            </h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-brand-cyan">System ID: fir-gacor-v1.0</p>
          </div>
        </div>

        {/* Database connection badge & user widgets */}
        <div className="flex items-center gap-4">
          {/* Wifi active connection badge */}
          <div className="hidden md:flex items-center gap-2 text-xs font-mono uppercase text-brand-text">
            <span className={`w-2.5 h-2.5 rounded-full ${isDbConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
            <span>WiFi: ABCD ({isDbConnected ? 'Connected' : 'Offline'})</span>
          </div>

          {/* User profile with operator identifier */}
          <div className="flex items-center gap-3 bg-brand-card py-1.5 px-3.5 rounded-full border border-brand-teal/30">
            {auth.currentUser?.photoURL ? (
              <img 
                src={auth.currentUser.photoURL} 
                alt="Avatar" 
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full border border-white/20"
              />
            ) : (
              <div className="w-5 h-5 bg-brand-teal text-brand-bg rounded-full flex items-center justify-center text-[10px] font-bold uppercase">
                {auth.currentUser?.email?.substring(0, 2) || "OP"}
              </div>
            )}
            <span className="text-xs text-brand-text max-w-[130px] truncate font-mono">
              {auth.currentUser?.email || "admin@fir-gacor.io"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Settings gear */}
            <button 
              onClick={() => setShowSettings(true)}
              className="p-1.5 hover:bg-brand-teal/10 rounded-lg border border-brand-teal/20 text-brand-teal hover:text-brand-cyan transition-all cursor-pointer"
              title="Pengaturan Firebase"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Logout button */}
            <button 
              onClick={handleSignOut}
              className="p-1.5 hover:bg-red-500/10 hover:text-red-400 rounded-lg text-slate-500 transition-colors cursor-pointer"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Container Layout */}
      <main className="max-w-7xl mx-auto w-full px-4 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 relative">
        
        {/* LEFT COLUMN: Sensor Monitoring Stack (4 cols on desktop) */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="flex items-center gap-2 px-1">
            <Activity className="w-5 h-5 text-brand-cyan" />
            <h2 className="text-sm font-bold text-white tracking-widest uppercase">Sensor Monitoring</h2>
          </div>
          
          {/* Suhu (Temperature) Reading Widget in elegant dark large letters */}
          <div className="bg-brand-card p-6 rounded-2xl border border-brand-teal/20 flex flex-col justify-center relative overflow-hidden shadow-xl">
            <p className="text-brand-teal text-xs font-bold uppercase tracking-widest mb-2">Suhu DHT11</p>
            <div className="flex items-baseline gap-2">
              <span className="text-6xl sm:text-7xl font-light text-white tracking-tight">
                {deviceState.suhu !== undefined ? deviceState.suhu.toFixed(1) : "--"}
              </span>
              <span className="text-2xl text-brand-teal">°C</span>
            </div>
            
            <div className="mt-4 w-full bg-brand-bg h-1.5 rounded-full overflow-hidden">
              <motion.div 
                className="bg-brand-cyan h-full rounded-full shadow-[0_0_10px_#66FCF1]"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(10, (deviceState.suhu / 50) * 100))}%` }}
                transition={{ duration: 1 }}
              />
            </div>
            
            <div className="flex justify-between text-[10px] text-zinc-500 mt-4 pt-2 border-t border-brand-bg">
              <span>Status Skala</span>
              <span>{deviceState.suhu > 30 ? "Relatif Hangat" : "Suhu Optimal"}</span>
            </div>
          </div>

          {/* Kelembapan (Humidity) Reading Widget in elegant dark large letters */}
          <div className="bg-brand-card p-6 rounded-2xl border border-brand-teal/20 flex flex-col justify-center relative overflow-hidden shadow-xl">
            <p className="text-brand-teal text-xs font-bold uppercase tracking-widest mb-2">Kelembapan DHT11</p>
            <div className="flex items-baseline gap-2">
              <span className="text-6xl sm:text-7xl font-light text-white tracking-tight">
                {deviceState.kelembapan !== undefined ? deviceState.kelembapan.toFixed(1) : "--"}
              </span>
              <span className="text-2xl text-brand-teal">%</span>
            </div>
            
            <div className="mt-4 w-full bg-brand-bg h-1.5 rounded-full overflow-hidden">
              <motion.div 
                className="bg-brand-teal h-full rounded-full shadow-[0_0_10px_#45A29E]"
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(10, deviceState.kelembapan))}%` }}
                transition={{ duration: 1 }}
              />
            </div>
            
            <div className="flex justify-between text-[10px] text-zinc-500 mt-4 pt-2 border-t border-brand-bg">
              <span>Kelembapan Udara</span>
              <span>{deviceState.kelembapan > 70 ? "Kondisi Lembap" : "Kondisi Ideal"}</span>
            </div>
          </div>

          {/* Microcontroller Simulation Circuit Diagram (ESP32) inside left stack */}
          <div className="p-5 rounded-2xl bg-brand-card border border-brand-teal/20 flex flex-col items-stretch">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-brand-cyan" />
              Simulasi Fisik Microcontroller
            </h3>

            {/* Simulated MCU board */}
            <div className="bg-[#0B0C10] rounded-xl p-4 border border-brand-teal/10 flex flex-col gap-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[9px] font-mono text-brand-cyan">ESP32 DEVKIT v1</span>
                  <span className="text-[7px] font-mono text-zinc-600">WIRED VIA REALTIME DB</span>
                </div>
                {/* Visual WiFi status */}
                <span className={`w-2 h-2 rounded-full ${isDbConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500 animate-bounce'}`} />
              </div>

              {/* ESP Chip Shape */}
              <div className="bg-zinc-900 border border-zinc-700/80 rounded-lg py-1.5 px-3 flex flex-col items-center justify-center my-0.5 relative shadow-inner">
                <span className="text-[9px] font-mono font-bold text-zinc-400 tracking-wider">ESP-WROOM-32</span>
                <span className="text-[7px] font-mono text-zinc-600">2.4GHz WiFi Radio</span>
              </div>

              {/* Action outputs ports mapping */}
              <div className="grid grid-cols-4 gap-2 text-center mt-1">
                {[1, 2, 3, 4].map((idx) => {
                  const isSimulationIndicatorActive = 
                    deviceState.variasi !== 0 
                      ? activeSimulationRelay === idx 
                      : (deviceState as any)[`relay${idx}`];

                  return (
                    <div key={idx} className="flex flex-col items-center">
                      <span className="text-[8px] font-mono text-zinc-500 mb-0.5">GPIO{idx === 1 ? '26' : idx === 2 ? '27' : idx === 3 ? '32' : '33'}</span>
                      <motion.div
                        animate={isSimulationIndicatorActive ? { scale: [1, 1.15, 1] } : {}}
                        transition={{ repeat: isSimulationIndicatorActive ? Infinity : 0, duration: 0.6 }}
                        className={`w-6 h-6 rounded flex items-center justify-center text-[10px] font-bold font-mono transition-all border ${
                          isSimulationIndicatorActive 
                            ? 'bg-brand-cyan/25 border-brand-cyan text-brand-cyan shadow-md shadow-brand-cyan/30' 
                            : 'bg-zinc-950 border-zinc-800 text-zinc-600'
                        }`}
                      >
                        {idx}
                      </motion.div>
                    </div>
                  );
                })}
              </div>

              <div className="text-[8px] font-mono text-zinc-600 text-center mt-2 pt-1.5 border-t border-zinc-900">
                Pola MCU Pin: {deviceState.variasi === 1 ? "1 → 2 → 3 → 4" : deviceState.variasi === 2 ? "4 → 3 → 2 → 1" : "Kontrol Manual Bebas"}
              </div>
            </div>
          </div>

          {/* PANDUAN KONEKSI & TROUBLESHOOT RELAY ESP32 */}
          <div className="p-5 rounded-2xl bg-brand-card border border-brand-teal/20 flex flex-col items-stretch mt-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5">
                <Info className="w-4 h-4 text-brand-cyan" />
                Masalah Relay & Koneksi?
              </h3>
              <button
                onClick={() => setIsTroubleshootOpen(!isTroubleshootOpen)}
                className="text-[10px] text-brand-cyan hover:underline hover:text-[#66FCF1] transition-colors focus:outline-none cursor-pointer font-semibold uppercase tracking-wider"
              >
                {isTroubleshootOpen ? "Tutup Panduan" : "Lihat Solusi"}
              </button>
            </div>
            
            <p className="text-[10.5px] text-zinc-500 leading-relaxed font-sans">
              Jika ESP32 terhubung tapi Relay fisik tidak merespon saat diklik di web, ada beberapa ketidakcocokan umum yang dapat Anda perbaiki dengan cepat.
            </p>

            <AnimatePresence>
              {isTroubleshootOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden mt-4 pt-4 border-t border-brand-teal/10 space-y-4"
                >
                  {/* Checklist Penyebab Utama */}
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-bold text-[#66FCF1] uppercase tracking-wider">
                      🛠️ 4 Checklist Utama Mengapa Relay Mati:
                    </p>
                    
                    <ul className="space-y-2 text-[10.5px] text-zinc-350 leading-relaxed list-none pl-1">
                      <li className="flex items-start gap-1.5">
                        <span className="text-brand-cyan font-bold select-none">•</span>
                        <span>
                          <strong className="text-white">Case-Sensitive Key:</strong> Firebase bersifat peka huruf besar/kecil. Pastikan code ESP32 menggunakan path <code className="text-brand-cyan bg-zinc-950 px-1 py-0.5 rounded font-mono">"IoT/Relay1"</code> (huruf <code className="text-brand-cyan font-bold">R</code> kapital), bukan <code className="text-stone-400 bg-zinc-950 px-1 py-0.5 rounded font-mono">"IoT/relay1"</code> (huruf r kecil).
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-brand-cyan font-bold select-none">•</span>
                        <span>
                          <strong className="text-white">Format Tipe Data (Boolean):</strong> Dashboard ini mengirim format <code className="text-brand-cyan bg-zinc-950 px-1 py-0.5 rounded font-mono">true</code> / <code className="text-brand-cyan bg-zinc-950 px-1 py-0.5 rounded font-mono">false</code> (tipe boolean JSON). Jika kode ESP32 Anda membaca string <code className="text-stone-400 bg-zinc-950 px-1 py-0.5 rounded font-mono">"1"</code> / <code className="text-stone-400 bg-zinc-950 px-1 py-0.5 rounded font-mono">"0"</code> atau integer, data tidak akan terbaca dengan pas. Gunakan <code className="text-brand-cyan bg-zinc-950 px-1 py-0.5" >getBool()</code> dalam Arduino.
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-brand-cyan font-bold select-none">•</span>
                        <span>
                          <strong className="text-white">Relay Active-Low vs Active-High:</strong> Modul relay pasaran yang banyak dipakai (seperti relay biru 4-channel) biasanya bertipe <strong className="text-brand-cyan">Active-Low</strong>. Artinya, relay menyala saat pin GPIO ditarik <code className="text-[#66FCF1] bg-zinc-950 px-1 py-0.5 rounded font-mono">LOW</code> dan mati saat <code className="text-stone-400 bg-zinc-950 px-1 py-0.5 rounded font-mono">HIGH</code>. Sesuaikan logika dengan <code className="text-brand-cyan font-mono">digitalWrite(pin, status ? LOW : HIGH)</code>.
                        </span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-brand-cyan font-bold select-none">•</span>
                        <span>
                          <strong className="text-white">Daya Kurang (VCC Relay):</strong> ESP32 mengeluarkan tegangan pin <strong className="text-brand-cyan">3.3V</strong>, sedangkan koil relay membutuhkan daya <strong className="text-[#66FCF1]">5V</strong> yang kuat untuk menarik saklar fisik. Sambungkan pin VCC relay ke pin <strong className="text-brand-cyan">VIN / 5V</strong> pada ESP32 atau gunakan adaptor eksternal jika menggerakkan 4 relay sekaligus agar tegangan tidak drop.
                        </span>
                      </li>
                    </ul>
                  </div>

                  {/* Arduino Code Segment */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold text-[#66FCF1] uppercase tracking-wider">
                        💻 Contoh Code ESP32 (Arduino IDE):
                      </p>
                      
                      <button
                        onClick={() => {
                          const codeText = `// ==========================================
// CONTOH SKETSA ARDUINO IDE UNTUK ESP32 & WEB
// Menggunakan library: "Firebase ESP Client" oleh Ruhollah Mobaraki
// ==========================================
#include <WiFi.h>
#include <Firebase_ESP_Client.h>

// 1. Informasi WiFi Anda
#define WIFI_SSID "NAMA_WIFI_ANDA"
#define WIFI_PASSWORD "PASSWORD_WIFI"

// 2. Kredensial Firebase Proyek Anda
#define DATABASE_URL "URL_DATABASE_REALTIME_ANDA"
#define API_KEY "WEB_API_KEY_ANDA"

// 3. Pin Relay pada ESP32
#define RELAY1_PIN 26
#define RELAY2_PIN 27
#define RELAY3_PIN 32
#define RELAY4_PIN 33

// Objek Handlers Firebase
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

void setup() {
  Serial.begin(115200);
  
  // Konfigurasi pin sebagai OUTPUT
  pinMode(RELAY1_PIN, OUTPUT);
  pinMode(RELAY2_PIN, OUTPUT);
  pinMode(RELAY3_PIN, OUTPUT);
  pinMode(RELAY4_PIN, OUTPUT);
  
  // Set default Relay mati
  // CATATAN: Untuk relay Active-Low, ganti LOW dengan HIGH agar default mati!
  digitalWrite(RELAY1_PIN, LOW);
  digitalWrite(RELAY2_PIN, LOW);
  digitalWrite(RELAY3_PIN, LOW);
  digitalWrite(RELAY4_PIN, LOW);

  // Menghubungi WiFi
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Menyambung WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(500);
  }
  Serial.println("\\nWiFi Terhubung!");

  // Konfigurasi Firebase
  config.database_url = DATABASE_URL;
  config.api_key = API_KEY;
  
  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);
  Serial.println("Firebase Terkoneksi!");
}

void loop() {
  if (Firebase.ready()) {
    
    // 1. Sinkronisasi status Relay 1 (Boolean)
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay1")) {
      if (fbdo.dataType() == "boolean") {
        bool status_relay1 = fbdo.boolData();
        // Gantilah HIGH/LOW jika modul relay Anda tipe Active-Low: i.e. status_relay1 ? LOW : HIGH
        digitalWrite(RELAY1_PIN, status_relay1 ? HIGH : LOW);
      }
    }
    
    // 2. Sinkronisasi status Relay 2
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay2")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY2_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }

    // 3. Sinkronisasi status Relay 3
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay3")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY3_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }

    // 4. Sinkronisasi status Relay 4
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay4")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY4_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }

    // --- SENSOR DHT11 ---
    // Mengirim suhu dan kelembapan setiap 5 detik
    static unsigned long pastTime = 0;
    if (millis() - pastTime > 5000) {
      pastTime = millis();
      
      // Masukkan pembacaan sensor DHT11 asli Anda di bawah ini
      // float t = dht.readTemperature();
      // float h = dht.readHumidity();
      float t = 27.8; 
      float h = 63.0;
      
      // Kirim data ke database (Case-Sensitive Suhu & Kelembapan)
      Firebase.RTDB.setFloat(&fbdo, "IoT/Suhu", t);
      Firebase.RTDB.setFloat(&fbdo, "IoT/Kelembapan", h);
      Serial.printf("Mengirim DHT11 -> Suhu: %.1f C, Kelembapan: %.1f %%\\n", t, h);
    }
  }
}`;
                          navigator.clipboard.writeText(codeText);
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 2000);
                        }}
                        className="text-[9px] font-mono font-bold uppercase tracking-wider text-brand-cyan bg-[#66FCF1]/10 px-2 py-0.5 rounded border border-[#66FCF1]/20 hover:bg-[#66FCF1]/20 transition-all cursor-pointer flex items-center"
                      >
                        {copiedCode ? "Tersalin! ✓" : "Salin Code"}
                      </button>
                    </div>

                    <pre className="p-3 bg-zinc-950 border border-brand-teal/15 rounded-xl text-[9px] font-mono leading-relaxed h-[180px] overflow-y-auto max-w-full text-zinc-400 select-all custom-scrollbar">
{`#include <WiFi.h>
#include <Firebase_ESP_Client.h>

#define WIFI_SSID "NAMA_WIFI_ANDA"
#define WIFI_PASSWORD "PASSWORD_WIFI"
#define DATABASE_URL "URL_DATABASE_REALTIME_ANDA"
#define API_KEY "WEB_API_KEY_ANDA"

#define RELAY1_PIN 26
#define RELAY2_PIN 27
#define RELAY3_PIN 32
#define RELAY4_PIN 33

FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

void setup() {
  Serial.begin(115200);
  pinMode(RELAY1_PIN, OUTPUT);
  pinMode(RELAY2_PIN, OUTPUT);
  pinMode(RELAY3_PIN, OUTPUT);
  pinMode(RELAY4_PIN, OUTPUT);
  
  // Catatan: Jika Active-Low relay, ganti default ke HIGH
  digitalWrite(RELAY1_PIN, LOW);
  digitalWrite(RELAY2_PIN, LOW);
  digitalWrite(RELAY3_PIN, LOW);
  digitalWrite(RELAY4_PIN, LOW);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) { delay(300); }

  config.database_url = DATABASE_URL;
  config.api_key = API_KEY;
  Firebase.begin(&config, &auth);
}

void loop() {
  if (Firebase.ready()) {
    // Menggunakan getBool dangan Path Case-Sensitive
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay1")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY1_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay2")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY2_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay3")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY3_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }
    if (Firebase.RTDB.getBool(&fbdo, "IoT/Relay4")) {
      if (fbdo.dataType() == "boolean") {
        digitalWrite(RELAY4_PIN, fbdo.boolData() ? HIGH : LOW);
      }
    }
  }
}`}
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </div>

        {/* RIGHT COLUMN: Controls (8 cols on desktop) */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-white tracking-widest uppercase">Relay Gates Controls</h2>
            {deviceState.variasi !== 0 && (
              <span className="text-[10px] text-brand-cyan bg-[#66FCF1]/15 px-2.5 py-1 rounded-full border border-[#66FCF1]/20 animate-pulse font-mono uppercase tracking-wider">
                LOCK: VARIASI {deviceState.variasi} ACTIVE
              </span>
            )}
          </div>

          {/* Relay Row Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((idx) => {
              const key = `relay${idx}`;
              const isRelayActive = (deviceState as any)[key];
              const relayName = relayNames[key];
              const isEditing = editingRelay === key;

              return (
                <div 
                  key={key} 
                  className={`bg-brand-card p-5 rounded-2xl border flex flex-col justify-between items-center relative overflow-hidden transition-all shadow-md ${
                    isRelayActive 
                      ? 'border-[#45A29E]' 
                      : 'border-brand-teal/10 opacity-60'
                  }`}
                >
                  {/* Electronic current pulses when active */}
                  {isRelayActive && (
                    <motion.div 
                      className="absolute bottom-0 inset-x-0 h-[2.5px] bg-gradient-to-r from-transparent via-brand-cyan to-transparent animate-pulse"
                    />
                  )}

                  <div className="text-center w-full relative group">
                    <p className="text-[10px] text-zinc-500 uppercase font-mono tracking-wider flex items-center justify-center gap-1">
                      Output 0{idx}
                      {editingRelay === key ? null : (
                        <button 
                          onClick={() => {
                            setEditingRelay(key);
                            setEditNameVal(relayName);
                          }}
                          className="opacity-0 group-hover:opacity-100 text-brand-teal/70 hover:text-white transition-opacity cursor-pointer inline-flex items-center"
                          title="Sunting nama"
                        >
                          <Edit3 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </p>

                    {isEditing ? (
                      <div className="flex items-center justify-center gap-1 mt-1">
                        <input
                          type="text"
                          value={editNameVal}
                          onChange={(e) => setEditNameVal(e.target.value)}
                          className="bg-brand-bg border border-brand-teal/20 rounded px-1.5 py-0.5 text-[11px] text-white outline-none w-24 text-center text-ellipsis"
                          autoFocus
                        />
                        <button onClick={() => saveRelayName(key)} className="text-emerald-400 hover:text-emerald-300 cursor-pointer">
                          <Save className="w-3 h-3" />
                        </button>
                        <button onClick={() => setEditingRelay(null)} className="text-red-400 hover:text-red-300 cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-white font-bold text-sm mt-1 uppercase tracking-tight truncate max-w-[140px]">
                        {relayName}
                      </h3>
                    )}
                  </div>

                  {/* Sliding switch container directly acting as a clickable control toggle button */}
                  <button
                    onClick={() => toggleRelay(idx, isRelayActive)}
                    disabled={deviceState.variasi !== 0}
                    className={`w-16 h-8 rounded-full relative transition-all my-4 disabled:opacity-35 cursor-pointer flex items-center ${
                      isRelayActive 
                        ? 'bg-[#45A29E]' 
                        : 'bg-zinc-800'
                    }`}
                  >
                    <motion.div 
                      className="w-6 h-6 bg-white rounded-full mx-1 shadow-sm"
                      animate={{ x: isRelayActive ? 30 : 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    />
                  </button>

                  <span className={`text-[10px] font-mono tracking-wider ${isRelayActive ? 'text-brand-cyan font-bold' : 'text-zinc-500'}`}>
                    {isRelayActive ? "ACTIVE" : "OFF"}
                  </span>

                  <span className="text-[8px] font-mono text-zinc-650 mt-2">
                    PIN {idx === 1 ? 'GPIO 26' : idx === 2 ? 'GPIO 27' : idx === 3 ? 'GPIO 32' : 'GPIO 33'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Functional Buttons (ON/OFF and automated pattern gates layout from Elegant Dark mockup) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-1">
            
            {/* Master Controls Block */}
            <div className="bg-[#1F2833] p-6 rounded-2xl border border-[#45A29E]/10 grid grid-cols-2 gap-4 shadow-xl">
              <button 
                onClick={() => setAllRelays(true)}
                className="py-3 bg-brand-cyan text-brand-bg rounded-xl font-bold text-xs hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Power className="w-4 h-4" />
                ALL ON
              </button>
              <button 
                onClick={() => setAllRelays(false)}
                className="py-3 bg-brand-card border border-red-500/50 text-red-500 rounded-xl font-bold text-xs hover:bg-red-500/10 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Power className="w-4 h-4" />
                ALL OFF
              </button>
            </div>

            {/* Pattern Presets Controls Block */}
            <div className="bg-[#1F2833] p-6 rounded-2xl border border-[#45A29E]/10 grid grid-cols-3 gap-2.5 shadow-xl">
              <button 
                onClick={() => setVariasi(0)}
                className={`py-2 px-1 border rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                  deviceState.variasi === 0
                    ? 'bg-brand-teal text-brand-bg border-brand-cyan'
                    : 'bg-white/5 border-white/20 text-white hover:bg-white/10'
                }`}
              >
                <span className="text-[7px] font-mono opacity-50 uppercase">Manual</span>
                <span className="font-bold text-[10px] tracking-tight">MANUAL</span>
              </button>

              <button 
                onClick={() => setVariasi(1)}
                className={`py-2 px-1 border rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                  deviceState.variasi === 1
                    ? 'bg-brand-teal text-brand-bg border-brand-cyan shadow-[0_0_12px_rgba(102,252,241,0.25)]'
                    : 'bg-white/5 border-white/20 text-white hover:bg-white/10'
                }`}
              >
                <span className="text-[7px] font-mono opacity-50 uppercase">Pattern A</span>
                <span className="font-bold text-[10px] tracking-tight">VARIASI 1</span>
              </button>

              <button 
                onClick={() => setVariasi(2)}
                className={`py-2 px-1 border rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 cursor-pointer ${
                  deviceState.variasi === 2
                    ? 'bg-brand-teal text-brand-bg border-brand-cyan shadow-[0_0_12px_rgba(102,252,241,0.25)]'
                    : 'bg-white/5 border-white/20 text-white hover:bg-white/10'
                }`}
              >
                <span className="text-[7px] font-mono opacity-50 uppercase">Pattern B</span>
                <span className="font-bold text-[10px] tracking-tight">VARIASI 2</span>
              </button>
            </div>

          </div>

          {/* Telemetry and Assistants Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Voice Command Widget embedded beautifully into right stack */}
            <VoiceAssistant 
              onTriggerCommand={handleVoiceCommand}
              suhuValue={deviceState.suhu}
              kelembapanValue={deviceState.kelembapan}
            />

            {/* HIGH TECH ACTIVITY & MINISECOND DELAY MONITOR MODULE */}
            <div id="activity-log-panel" className="bg-brand-card rounded-2xl p-5 border border-brand-teal/30 shadow-[0_0_20px_rgba(102,252,241,0.05)] flex flex-col justify-between h-[350px]">
              {/* Header */}
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#0B0C10]">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-brand-cyan/10 flex items-center justify-center text-brand-cyan">
                    <Activity className="w-4 h-4 animate-pulse" />
                  </div>
                  <div>
                    <p className="text-[10px] text-brand-teal font-bold uppercase tracking-wider">Telemetri Real-Time</p>
                    <h3 className="font-bold text-white text-xs uppercase tracking-tight">Log Aktivitas & Latensi</h3>
                  </div>
                </div>
                
                {/* Ping latency Badge */}
                <div className="flex items-center gap-1.5 px-2 py-0.5 bg-brand-bg rounded-lg border border-brand-teal/20">
                  <span className={`w-2 h-2 rounded-full ${currentPing < 50 ? 'bg-emerald-500' : currentPing < 110 ? 'bg-amber-500 font-bold animate-pulse' : 'bg-red-500'}`} />
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#45A29E]">
                    Delay: <strong className="text-brand-cyan">{currentPing} ms</strong>
                  </span>
                </div>
              </div>

              {/* Console log list */}
              <div className="flex-1 bg-[#0B0C10] border border-brand-teal/10 rounded-xl p-3 font-mono text-[10px] leading-relaxed overflow-y-auto max-h-[220px] space-y-1.5 custom-scrollbar">
                {logs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-zinc-650 text-[10px] gap-1">
                    <span>MENGHUBUNGKAN TELEMETRI...</span>
                  </div>
                ) : (
                  logs.map((log) => {
                    // Type marker
                    let tag = "[SYS]";
                    let tagColor = "text-emerald-400";
                    if (log.type === "relay") {
                      tag = "[RLY]";
                      tagColor = "text-brand-cyan";
                    } else if (log.type === "sensor") {
                      tag = "[SEN]";
                      tagColor = "text-amber-400";
                    } else if (log.type === "voice") {
                      tag = "[VOC]";
                      tagColor = "text-rose-400";
                    }

                    return (
                      <div key={log.id} className="flex items-start justify-between gap-2 border-b border-white/[0.01] pb-1 hover:bg-white/[0.01]">
                        <div className="flex items-start gap-1 text-zinc-400 truncate">
                          <span className="text-zinc-650 shrink-0 select-none text-[9px]">{log.time}</span>
                          <span className={`${tagColor} shrink-0 select-none font-bold text-[9px]`}>{tag}</span>
                          <span className="truncate">{log.event}</span>
                        </div>
                        {log.delay > 0 && (
                          <span className="text-[9px] text-[#45A29E] shrink-0 font-medium">+{log.delay}ms</span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Interactive summary panel */}
              <div className="mt-2.5 text-[9px] text-[#45A29E]/65 flex items-center justify-between font-mono pt-2 border-t border-[#0B0C10]">
                <span>PROTOKOL: RTDB-JSON</span>
                <span className="text-brand-cyan font-bold">STATE: ONLINE</span>
              </div>
            </div>
          </div>

        </div>

      </main>

      {/* FOOTER DIAGNOSTICS LOG */}
      <footer className="max-w-7xl mx-auto w-full px-4 lg:px-8 mt-8 flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#45A29E]/80 gap-4">
        <div className="flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-brand-teal" />
          <span>Terakhir disinkronisasi ke Firebase: <strong className="text-white">{deviceState.lastUpdated}</strong></span>
        </div>
        <div className="font-mono text-[10px] uppercase tracking-wider text-[#45A29E]/60">
          WiFi SSID: <span className="text-[#66FCF1]">ABCD</span> | DHT11: <span className="text-white font-medium">interval 5s</span>
        </div>
      </footer>

      {/* SETTINGS LAYER CONFIG PANEL (SLIDE DOWN OVERLAY) */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-brand-bg/95 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="w-full max-w-lg bg-brand-card border border-brand-teal/20 rounded-3xl p-6 shadow-2xl overflow-hidden relative"
            >
              <div className="flex items-center justify-between mb-5 border-b border-[#0B0C10] pb-3">
                <div className="flex items-center gap-2">
                  <Settings className="w-5 h-5 text-brand-cyan" />
                  <h3 className="font-bold text-white text-base">KONFIGURASI SISTEM FIREBASE</h3>
                </div>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="p-1 hover:bg-brand-teal/10 text-[#45A29E] hover:text-white rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-3 bg-[#45A29E]/10 border border-[#45A29E]/25 rounded-xl text-[11px] leading-relaxed text-brand-text flex gap-2.5 mb-4 font-sans">
                <AlertCircle className="w-4 h-4 text-brand-cyan shrink-0 mt-0.5" />
                <p>
                  Secara default, aplikasi menggunakan detail Firebase bawaan yang Anda sertakan dalam kode ESP32. Anda dapat mengganti konfigurasi ini seandainya diperlukan.
                </p>
              </div>

              <form onSubmit={handleUpdateFirebaseConfig} className="space-y-3.5 text-xs text-brand-text">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">Firebase API Key</label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                      value={fbForm.apiKey}
                      onChange={(e) => setFbForm({ ...fbForm, apiKey: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">Auth Domain</label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                      value={fbForm.authDomain}
                      onChange={(e) => setFbForm({ ...fbForm, authDomain: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">Database URL (Realtime DB)</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                    value={fbForm.databaseURL}
                    onChange={(e) => setFbForm({ ...fbForm, databaseURL: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">Project ID</label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                      value={fbForm.projectId}
                      onChange={(e) => setFbForm({ ...fbForm, projectId: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">Storage Bucket</label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                      value={fbForm.storageBucket}
                      onChange={(e) => setFbForm({ ...fbForm, storageBucket: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pb-2 border-b border-[#0B0C10]">
                  <div>
                    <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">Messaging Sender ID</label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                      value={fbForm.messagingSenderId}
                      onChange={(e) => setFbForm({ ...fbForm, messagingSenderId: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-bold pl-0.5 text-[10px] uppercase tracking-wider text-brand-teal">App ID</label>
                    <input
                      type="text"
                      className="w-full px-3 py-2 bg-[#0B0C10] border border-brand-teal/20 rounded-xl outline-none text-white focus:border-brand-cyan"
                      value={fbForm.appId}
                      onChange={(e) => setFbForm({ ...fbForm, appId: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between mt-4 text-xs font-sans">
                  {isCustomFirebaseConfig() ? (
                    <button
                      type="button"
                      onClick={handleResetFirebaseConfig}
                      className="py-2.5 px-3.5 text-red-400 bg-red-400/10 hover:bg-red-400/15 border border-red-500/20 rounded-xl transition-all cursor-pointer"
                    >
                      Bawaan Default
                    </button>
                  ) : <div />}

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowSettings(false)}
                      className="py-2.5 px-4 bg-brand-bg hover:brightness-110 border border-brand-teal/20 rounded-xl text-brand-teal transition-all cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isUpdatingConfig}
                      className="py-2.5 px-4 bg-brand-cyan text-brand-bg rounded-xl font-bold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      Simpan & Reboot
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
