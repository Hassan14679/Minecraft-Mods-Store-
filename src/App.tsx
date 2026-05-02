import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from "react-router-dom";
import { useAuth } from "./hooks/useAuth";
import { auth } from "./lib/firebase";
import { GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut, signInAnonymously } from "firebase/auth";
import { Search, Plus, User, LogOut, Menu, X, LayoutGrid, Heart, Sun, Moon, UserCircle, LayoutDashboard, Home as HomeIcon } from "lucide-react";
import { useState, useEffect } from "react";
import Home from "./pages/Home";
import ModDetails from "./pages/ModDetails";
import AdminPanel from "./pages/AdminPanel";
import { motion, AnimatePresence } from "motion/react";
import { safeShowAlert, getTelegram } from "./lib/telegram";

import Profile from "./pages/Profile";
import Sharer from "./pages/Sharer";

function Navbar() {
  const { user, profile, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isLight, setIsLight] = useState(() => localStorage.getItem('theme') === 'light');
  const navigate = useNavigate();

  useEffect(() => {
    if (isLight) {
      document.body.classList.add('light');
    } else {
      document.body.classList.remove('light');
    }
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
  }, [isLight]);

  const toggleTheme = () => setIsLight(!isLight);

  const handleGuestLogin = async () => {
    try {
      await signInAnonymously(auth);
      safeShowAlert("✅ دخلت كضيف بنجاح!");
      setIsOpen(false);
    } catch (error: any) {
      safeShowAlert("فشل الدخول كضيف: " + error.message);
    }
  };

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    const tg = getTelegram();
    
    try {
      if (tg) {
        sessionStorage.setItem('auth_pending', 'true');
        await signInWithRedirect(auth, provider);
      } else {
        try {
          await signInWithPopup(auth, provider);
        } catch (popupError: any) {
          if (popupError.code === 'auth/popup-blocked') {
            await signInWithRedirect(auth, provider);
          } else {
            throw popupError;
          }
        }
      }
    } catch (error: any) {
      console.error("Auth error:", error);
      safeShowAlert("حدث خطأ أثناء تسجيل الدخول: " + (error.message || "خطأ غير معروف"));
    }
  };

  const showAdminLink = profile?.role === 'admin';

  if (loading) return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass px-4 md:px-12 h-20 flex items-center justify-between transition-colors">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-[#f27d26]/20 rounded-xl animate-pulse" />
        <div className="w-32 h-6 bg-[#2d2d2d] rounded animate-pulse hidden sm:block" />
      </div>
    </nav>
  );

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 glass px-4 md:px-12 h-20 flex items-center justify-between transition-colors">
      <Link to="/" className="flex items-center gap-3">
        <div className="w-10 h-10 bg-[#f27d26] rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(242,125,38,0.3)]">
          <LayoutGrid className="text-white" size={20} strokeWidth={3} />
        </div>
        <span className="font-bold text-xl tracking-tight hidden sm:block var-text-primary">متجر المودات</span>
      </Link>

      <div className="hidden md:flex items-center gap-8">
        <Link to="/" className="text-sm font-medium text-[#999999] hover:text-[#f27d26] transition-colors">الرئيسية</Link>
        {showAdminLink && (
          <Link to="/admin" className="text-sm font-medium text-[#f27d26] flex items-center gap-2 px-3 py-1.5 bg-[#f27d26]/10 rounded-lg">
            <Plus size={16} />
            لوحة الإدارة
          </Link>
        )}
        
        <button 
          onClick={toggleTheme} 
          className="p-2 rounded-lg bg-var-card border border-var-border hover:border-[#f27d26] transition-all"
          title="تغيير الوضع"
        >
          {isLight ? <Moon size={18} className="text-[#0f172a]" /> : <Sun size={18} className="text-white" />}
        </button>

        {user && !user.isAnonymous ? (
          <>
            <div className="w-px h-6 var-border border-r" />
            <Link to="/profile" className="flex items-center gap-4 group">
              <div className="text-left hidden lg:block text-right">
                <div className="font-bold text-[13px] var-text-primary group-hover:text-accent transition-colors">{profile?.displayName || "مستخدم"}</div>
                <div className="text-[11px] var-text-secondary uppercase tracking-widest">{profile?.role === 'admin' ? 'مشرف المتجر' : 'عضو'}</div>
              </div>
              <div className="relative">
                {profile?.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" className="w-10 h-10 rounded-full border-2 border-accent p-0.5 object-cover shadow-lg" />
                ) : (
                  <div className="w-10 h-10 rounded-full border-2 var-border var-bg-card flex items-center justify-center">
                    <User size={18} className="var-text-secondary" />
                  </div>
                )}
              </div>
            </Link>
          </>
        ) : (
          <div className="flex items-center gap-3">
             <button onClick={handleGuestLogin} className="text-[11px] font-black uppercase tracking-widest var-text-secondary hover:var-text-primary px-3 py-2 hidden lg:block transition-colors">دخول كضيف</button>
             <button onClick={handleLogin} className="btn-primary text-[11px] px-8 rounded-xl h-11">تسجيل الدخول</button>
          </div>
        )}
      </div>

      <div className="md:hidden flex items-center gap-4">
        <button onClick={toggleTheme} className="p-2.5 rounded-xl var-bg-card border var-border shadow-sm">
          {isLight ? <Moon size={20} className="text-[#0f172a]" /> : <Sun size={20} className="text-white" />}
        </button>
        <button className="var-text-primary p-1" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? <X size={28} /> : <Menu size={28} />}
        </button>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="absolute top-[100%] left-0 right-0 var-bg-card border-b var-border md:hidden overflow-hidden shadow-2xl z-[60] p-6 space-y-6 m-4 rounded-[32px] border"
          >
            <nav className="flex flex-col gap-2">
              <Link to="/" className="p-4 rounded-xl var-text-primary font-bold hover:bg-var-main transition-colors flex items-center gap-3" onClick={() => setIsOpen(false)}>
                <HomeIcon size={20} />
                <span>الرئيسية</span>
              </Link>
              <Link to="/profile" className="p-4 rounded-xl var-text-primary font-bold hover:bg-var-main transition-colors flex items-center gap-3" onClick={() => setIsOpen(false)}>
                <User size={20} />
                <span>الملف الشخصي</span>
              </Link>
              {profile?.role === 'admin' && (
                <Link to="/admin" className="p-4 rounded-xl text-accent font-black hover:bg-accent/5 transition-colors flex items-center gap-3" onClick={() => setIsOpen(false)}>
                  <LayoutDashboard size={20} />
                  <span>لوحة الإدارة</span>
                </Link>
              )}
            </nav>

            <div className="pt-6 border-t var-border flex flex-col gap-4">
              {user && !user.isAnonymous ? (
                 <div className="flex items-center gap-4 p-2">
                   {profile?.avatarUrl ? (
                      <img src={profile.avatarUrl} alt="" className="w-12 h-12 rounded-full border-2 border-accent object-cover ring-4 ring-accent/10" />
                   ) : (
                      <div className="w-12 h-12 rounded-full bg-var-main border var-border flex items-center justify-center"><User size={24} /></div>
                   )}
                   <div className="text-right">
                      <div className="font-black var-text-primary">{profile?.displayName}</div>
                      <div className="text-[10px] var-text-secondary uppercase tracking-widest">{profile?.role === 'admin' ? 'مدير' : 'عضو'}</div>
                   </div>
                 </div>
              ) : (
                <>
                  <button onClick={() => { handleLogin(); setIsOpen(false); }} className="btn-primary w-full py-5 text-sm rounded-2xl shadow-xl">تسجيل الدخول</button>
                  <button onClick={() => { handleGuestLogin(); setIsOpen(false); }} className="w-full py-5 var-text-secondary font-black text-xs uppercase tracking-[0.2em] bg-var-main border var-border rounded-2xl">الدخول كضيف</button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

export default function App() {
  return (
    <Router>
      <div className="min-h-screen pt-20 pb-10">
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 md:px-8">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/mod/:id" element={<ModDetails />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/sharer" element={<Sharer />} />
            <Route path="/profile" element={<Profile />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
