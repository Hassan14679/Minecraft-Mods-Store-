import { useState, useEffect } from "react";
import { db } from "../lib/firebase";
import { collection, query, orderBy, onSnapshot, where } from "firebase/firestore";
import { Mod, ModLoader } from "../types";
import ModCard from "../components/ModCard";
import { Search, Filter, SlidersHorizontal } from "lucide-react";
import { motion } from "motion/react";
import { safeShowAlert, getTelegram } from "../lib/telegram";

const CATEGORIES = ["الكل", "كيم بلي", "نقل", "مكائن", "سحر", "زينة", "تقنية"];

export default function Home() {
  const [mods, setMods] = useState<Mod[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLoader, setSelectedLoader] = useState<string>("الكل");
  const [selectedCategory, setSelectedCategory] = useState<string>("الكل");

  useEffect(() => {
    const tg = getTelegram();
    if (tg) {
      tg.ready();
      tg.expand();
    }

    const q = query(collection(db, "mods"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const modsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mod));
      setMods(modsData);
      setLoading(false);
    }, (error) => {
      console.error("Firestore Error in Home:", error);
      setLoading(false);
      safeShowAlert("حدث خطأ أثناء تحميل البيانات. يرجى التأكد من اتصال الإنترنت.");
    });
    return () => unsubscribe();
  }, []);

  const filteredMods = mods.filter(mod => {
    const matchesSearch = mod.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLoader = selectedLoader === "الكل" || mod.loader === selectedLoader;
    const matchesCategory = selectedCategory === "الكل" || mod.category === selectedCategory;
    return matchesSearch && matchesLoader && matchesCategory;
  });

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="relative min-h-[400px] rounded-[48px] overflow-hidden flex flex-col md:flex-row items-center gap-10 p-8 md:p-14 var-bg-card border var-border shadow-2xl">
        <div className="absolute top-0 right-0 w-2/3 h-full bg-accent opacity-[0.05] blur-[120px] pointer-events-none" />
        
        <div className="flex-1 space-y-8 relative z-10 text-center md:text-right">
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="flex items-center justify-center md:justify-start gap-4"
          >
            <span className="bg-accent/10 text-accent px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-accent/20">المتجر الرسمي</span>
            <span className="bg-var-bg var-text-secondary px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border var-border">إصدار 1.20+</span>
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl md:text-8xl font-black leading-[0.9] var-text-primary uppercase tracking-tighter"
          >
            عالم <span className="text-accent">المودات</span> <br />
            بين يديك
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="var-text-secondary text-lg max-w-xl leading-relaxed font-bold"
          >
            استكشف وحمل أفضل مودات ماينكرافت للجوال والكمبيوتر. تجربة فريدة، دعم مستمر، ومجتمع متفاعل.
          </motion.p>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="pt-4"
          >
             <button onClick={() => {
               document.getElementById('search-area')?.scrollIntoView({ behavior: 'smooth' });
             }} className="btn-primary px-12 py-5 rounded-2xl text-base shadow-[0_20px_50px_rgba(242,125,38,0.3)]">ابدأ الاستكشاف الآن</button>
          </motion.div>
        </div>

        <div className="flex-1 relative hidden lg:block mr-12">
            <div className="relative z-10 w-full h-[400px] var-bg-main rounded-[40px] overflow-hidden shadow-2xl border var-border">
               <img src="https://images.unsplash.com/photo-1587573089734-09cb69c0f2b4?auto=format&fit=crop&q=80" className="w-full h-full object-cover" alt="" />
               <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            </div>
        </div>
      </section>

      {/* Search & Filter Bar */}
      <div id="search-area" className="flex flex-col lg:flex-row gap-6 sticky top-20 z-40 bg-var-bg/80 backdrop-blur-2xl py-8 border-b var-border">
        <div className="flex-1 relative group">
          <div className="absolute right-5 top-1/2 -translate-y-1/2 text-accent">
             <Search size={20} />
          </div>
          <input
            type="text"
            placeholder="عن ماذا تبحث اليوم؟ (مثلاً: MCA, Create)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field py-5 pr-14 text-lg font-bold"
          />
        </div>

        <div className="flex gap-3 items-center flex-wrap">
          <div className="flex bg-var-bg-card p-1.5 rounded-2xl border var-border shadow-inner">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-6 py-3 rounded-xl text-xs font-black transition-all whitespace-nowrap uppercase tracking-widest ${selectedCategory === cat ? 'bg-accent text-white shadow-xl shadow-accent/20' : 'var-text-secondary hover:var-text-primary'}`}
              >
                {cat}
              </button>
            ))}
          </div>

          <select 
            value={selectedLoader}
            onChange={(e) => setSelectedLoader(e.target.value)}
            className="input-field w-auto py-4 px-6 text-xs font-black uppercase tracking-widest cursor-pointer"
          >
            <option value="الكل">كل المحركات</option>
            {Object.values(ModLoader).map(loader => (
              <option key={loader} value={loader}>{loader}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Mods Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-32 gap-6">
          <div className="w-16 h-16 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
          <p className="var-text-secondary font-black uppercase tracking-widest animate-pulse">جاري البحث في المتجر...</p>
        </div>
      ) : filteredMods.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {filteredMods.map(mod => (
            <ModCard key={mod.id} mod={mod} />
          ))}
        </div>
      ) : (
        <div className="text-center py-40 rounded-[48px] bg-var-bg-card border-2 border-dashed var-border">
          <div className="w-24 h-24 bg-var-bg rounded-full flex items-center justify-center mx-auto mb-8 border var-border">
             <Search size={40} className="var-text-secondary opacity-20" />
          </div>
          <h3 className="text-2xl font-black var-text-primary mb-2">عذراً، لم نجد نتائج</h3>
          <p className="var-text-secondary font-bold">جرب كلمات بحث أخرى أو غير التصنيف</p>
          <button onClick={() => { setSearchTerm(""); setSelectedCategory("الكل"); }} className="mt-8 text-accent font-black text-xs uppercase tracking-[0.2em] underline">إعادة ضبط البحث</button>
        </div>
      )}
    </div>
  );
}
