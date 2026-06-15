import React, { useState } from "react";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup, 
  GoogleAuthProvider 
} from "firebase/auth";
import { auth, isCustomFirebaseConfig, resetFirebaseConfig, getFirebaseConfig, saveFirebaseConfig } from "../firebase";
import { motion, AnimatePresence } from "motion/react";
import { Mail, Lock, LogIn, UserPlus, AlertCircle, Loader2, Cpu, Wifi, RefreshCw, Settings, X, Save } from "lucide-react";

interface AuthScreenProps {
  onAuthSuccess: () => void;
}

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // Custom Firebase Config states for the entry login screen to prevent lockouts
  const [showSettings, setShowSettings] = useState(false);
  const [fbForm, setFbForm] = useState(() => getFirebaseConfig());
  const [isUpdatingConfig, setIsUpdatingConfig] = useState(false);

  const handleUpdateFirebaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbForm.apiKey || !fbForm.projectId || !fbForm.databaseURL) {
      alert("Harap lengkapi setidaknya API Key, Project ID, dan Database URL.");
      return;
    }
    setIsUpdatingConfig(true);
    try {
      saveFirebaseConfig(fbForm);
      alert("Konfigurasi disimpan! Memuat ulang sistem untuk menyambungkan Firebase Anda...");
      window.location.reload();
    } catch (err: any) {
      alert("Gagal menyimpan konfigurasi: " + err.message);
    } finally {
      setIsUpdatingConfig(false);
    }
  };

  // Simple clean handling of Indonesian translations for standard Firebase Auth errors
  const translateError = (err: any) => {
    const code = err?.code || err?.message || "";
    switch (code) {
      case "auth/invalid-email":
        return "Format email tidak valid.";
      case "auth/user-disabled":
        return "Akun ini telah dinonaktifkan.";
      case "auth/user-not-found":
        return "Pengguna tidak ditemukan. Silakan mendaftar terlebih dahulu.";
      case "auth/wrong-password":
        return "Password salah. Silakan coba lagi.";
      case "auth/email-already-in-use":
        return "Email sudah terdaftar. Silakan masuk.";
      case "auth/weak-password":
        return "Password terlalu lemah (minimal 6 karakter).";
      case "auth/operation-not-allowed":
        return "Metode login ini belum diaktifkan di konsol Firebase.";
      case "auth/popup-closed-by-user":
        return "Proses login Google dibatalkan oleh pengguna.";
      case "auth/unauthorized-domain":
        return "Domain aplikasi belum terdaftar di Firebase Console. Harap tambahkan '" + window.location.hostname + "' ke daftar 'Authorized Domains' di tab Authentication -> Settings pada Firebase Console Anda.";
      case "auth/configuration-not-found":
        return "Sistem mendeteksi galat konfigurasi Auth (auth/configuration-not-found). Ini terjadi karena provider login belum diaktifkan di Console Firebase Anda, atau Anda sedang menggunakan project default. Silakan klik tombol 'Setting DB' di atas untuk mengonfigurasi Firebase Anda agar tersambung penuh!";
      default:
        if (typeof code === 'string' && code.includes("configuration-not-found")) {
          return "Sistem mendeteksi galat konfigurasi Auth (auth/configuration-not-found). Ini terjadi karena provider login belum diaktifkan di Console Firebase Anda atau project default belum siap. Silakan klik tombol 'Setting DB' di atas untuk memasukkan kredensial Firebase pribadi Anda.";
        }
        if (typeof code === 'string' && code.includes("unauthorized-domain")) {
          return "Domain aplikasi '" + window.location.hostname + "' belum ditambahkan sebagai Authorized Domain di Firebase Console Anda (Authentication -> Settings -> Authorized Domains).";
        }
        return `Terjadi kesalahan: ${err.message || "Gagal masuk"}`;
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Silakan isi semua kolom input.");
      return;
    }
    if (isRegistering && password !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (isRegistering) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      onAuthSuccess();
    } catch (err: any) {
      console.error(err);
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    const provider = new GoogleAuthProvider();
    
    try {
      await signInWithPopup(auth, provider);
      onAuthSuccess();
    } catch (err: any) {
      console.error(err);
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetConfig = () => {
    if (confirm("Reset konfigurasi Firebase ke nilai default? Aplikasi akan dimuat ulang.")) {
      resetFirebaseConfig();
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg flex flex-col items-center justify-center p-4 relative overflow-hidden select-none font-sans">
      {/* Background futuristic tech circuits & glows of Elegant Dark */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-brand-teal/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-brand-cyan/5 rounded-full blur-[140px] pointer-events-none" />
      
      {/* Top ambient signal line */}
      <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-brand-cyan/30 to-transparent pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="w-full max-w-md"
        id="auth-container"
      >
        {/* Core IoT Branding */}
        <div className="flex flex-col items-center mb-6 text-center">
          <motion.div 
            initial={{ scale: 0.8 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
            className="w-16 h-16 bg-brand-teal rounded-2xl flex items-center justify-center border border-brand-cyan/20 shadow-lg shadow-brand-cyan/10 mb-4"
          >
            <Cpu className="w-8 h-8 text-brand-bg" />
          </motion.div>
          
          <h1 className="text-2xl font-bold text-white tracking-tight uppercase">
            CORE-ESP DASHBOARD
          </h1>
          <p className="text-brand-cyan text-xs font-mono uppercase tracking-[0.15em] mt-1.5">
            System ID: fir-gacor-v1.0
          </p>
        </div>

        {/* Card Frame */}
        <div className="bg-brand-card/90 backdrop-blur-xl border border-brand-teal/20 rounded-3xl p-6 shadow-2xl overflow-hidden relative">
          
          {/* Active indicator */}
          <div className="flex items-center justify-between text-xs text-brand-text mb-6 pb-4 border-b border-[#1F2833]">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-brand-cyan">Sistem Tersambung</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button 
                type="button"
                onClick={() => setShowSettings(true)}
                className="flex items-center gap-1 text-xs text-brand-teal hover:text-brand-cyan transition-colors cursor-pointer font-bold uppercase tracking-wider"
                title="Konfigurasi Firebase"
              >
                <Settings className="w-3.5 h-3.5" />
                Setting DB
              </button>
              {isCustomFirebaseConfig() && (
                <button 
                  type="button"
                  onClick={handleResetConfig}
                  className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors cursor-pointer font-bold uppercase tracking-wider"
                  title="Gunakan Firebase default"
                >
                  <RefreshCw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-brand-text mb-1.5 ml-1 uppercase tracking-wider">
                Alamat Email
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  required
                  placeholder="nama@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-brand-bg/80 border border-brand-teal/10 rounded-xl text-sm text-white placeholder-slate-500 outline-none focus:border-brand-cyan/50 focus:ring-1 focus:ring-brand-cyan/25 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-brand-text mb-1.5 ml-1 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-brand-bg/80 border border-brand-teal/10 rounded-xl text-sm text-white placeholder-slate-500 outline-none focus:border-brand-cyan/50 focus:ring-1 focus:ring-brand-cyan/25 transition-all"
                />
              </div>
            </div>

            <AnimatePresence initial={false}>
              {isRegistering && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <label className="block text-xs font-bold text-brand-text mb-1.5 ml-1 uppercase tracking-wider">
                    Konfirmasi Password
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type="password"
                      required={isRegistering}
                      placeholder="••••••••"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-brand-bg/80 border border-brand-teal/10 rounded-xl text-sm text-white placeholder-slate-500 outline-none focus:border-brand-cyan/50 focus:ring-1 focus:ring-brand-cyan/25 transition-all"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                <span>{error}</span>
              </motion.div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 bg-brand-cyan hover:brightness-110 active:scale-98 text-brand-bg font-bold text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-cyan/40 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin text-brand-bg" />
              ) : isRegistering ? (
                <>
                  <UserPlus className="w-4 h-4 text-brand-bg" />
                  Daftarkan Akun Baru
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4 text-brand-bg" />
                  Masuk ke Dashboard
                </>
              )}
            </button>
          </form>

          {/* Social Divider */}
          <div className="flex items-center gap-3 my-5">
            <div className="h-[1px] bg-white/5 flex-grow" />
            <span className="text-brand-text text-[10px] uppercase font-bold tracking-wider opacity-60">
              atau lanjutkan dengan
            </span>
            <div className="h-[1px] bg-white/5 flex-grow" />
          </div>

          {/* Google SSO Button */}
          <button
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full py-2.5 px-4 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-medium text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-cyan/20 transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            {/* Google Vector Icon */}
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#66FCF1"
                d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.529-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l3.227-3.104C18.28 1.841 15.548 1 12.24 1 6.033 1 1 6.033 1 12.24s5.033 11.24 11.24 11.24c6.478 0 10.793-4.537 10.793-10.985 0-.74-.08-1.3-.176-1.859H12.24z"
              />
            </svg>
            <span className="font-semibold text-brand-text">Akun Google</span>
          </button>

          {/* Mode Switcher */}
          <div className="text-center mt-6">
            <button
              onClick={() => {
                setIsRegistering(!isRegistering);
                setError(null);
              }}
              className="text-xs text-brand-cyan hover:text-[#45A29E] transition-colors font-semibold cursor-pointer"
            >
              {isRegistering
                ? "Sudah punya akun? Masuk di sini"
                : "Belum punya akun? Buat akun baru"}
            </button>
          </div>
        </div>

        {/* Informative Footer */}
        <p className="text-center text-[10px] text-[#45A29E]/80 mt-6 max-w-xs mx-auto leading-relaxed">
          Setelah login, pastikan microcontroller Anda (ESP32/ESP8266) terhubung menggunakan ID Proyek yang sama agar sirkonisme data sensor DHT11 terjalin.
        </p>
      </motion.div>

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
                  <h3 className="font-bold text-white text-base uppercase">KONFIGURASI SISTEM FIREBASE</h3>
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
                  Secara default, aplikasi menggunakan detail Firebase bawaan. Anda dapat mengganti konfigurasi ini seandainya diperlukan untuk mengarahkan ke Firebase pribadi sensor ESP32 Anda.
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
                      onClick={() => {
                        resetFirebaseConfig();
                        alert("Berhasil me-reset konfigurasi!");
                        window.location.reload();
                      }}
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
                      <Save className="w-3.5 h-3.5 mr-0.5" />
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
