import { useState, useEffect } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "./firebase";
import AuthScreen from "./components/AuthScreen";
import Dashboard from "./components/Dashboard";
import { Cpu, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Listen to Auth State
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    }, (error) => {
      console.error("Auth state error: ", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAuthSuccess = () => {
    setUser(auth.currentUser);
  };

  const handleLogout = () => {
    setUser(null);
  };

  return (
    <div className="bg-slate-950 min-h-screen text-slate-100 selection:bg-cyan-500/25">
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loader-screen"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950 flex flex-col items-center justify-center p-4 z-50 font-sans"
          >
            {/* Pulsing microchip visual with progress spinner */}
            <div className="relative mb-4">
              <motion.div
                animate={{ scale: [1, 1.08, 1], opacity: [0.8, 1, 0.8] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                className="w-16 h-16 bg-cyan-500/10 border border-cyan-500/30 rounded-2xl flex items-center justify-center text-cyan-400 shadow-xl shadow-cyan-500/5"
              >
                <Cpu className="w-8 h-8" />
              </motion.div>
              <div className="absolute -inset-2 rounded-3xl border border-cyan-500/10 animate-pulse pointer-events-none" />
            </div>

            <h2 className="text-white text-sm font-semibold tracking-wide">
              Menginisialisasi IoT System...
            </h2>
            <p className="text-slate-500 text-[11px] mt-1.5 font-mono flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-500" />
              Menghubungkan ke gerbang awan Firebase
            </p>
          </motion.div>
        ) : user ? (
          <motion.div
            key="dashboard-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <Dashboard onLogout={handleLogout} />
          </motion.div>
        ) : (
          <motion.div
            key="auth-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <AuthScreen onAuthSuccess={handleAuthSuccess} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
