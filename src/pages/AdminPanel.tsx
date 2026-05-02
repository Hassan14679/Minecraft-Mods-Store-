import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { db, auth } from "../lib/firebase";
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, deleteDoc, doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { Mod, ModLoader, DownloadLink } from "../types";
import { useAuth } from "../hooks/useAuth";
import { storage } from "../lib/firebase";
import { Link } from "react-router-dom";
import { 
  Trash2, Edit3, Plus, Save, X, Image as ImageIcon, 
  Link as LinkIcon, Upload, Loader2, FileUp, Share2, 
  LayoutDashboard, FolderPlus, ArrowLeft, CheckCircle2, AlertCircle
} from "lucide-react";
import { safeShowAlert, safeShowConfirm } from "../lib/telegram";

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export default function AdminPanel() {
  const { profile, loading: authLoading } = useAuth();
  const [mods, setMods] = useState<Mod[]>([]);
  const [activeTab, setActiveTab] = useState<"list" | "form">("list");
  const [editId, setEditId] = useState<string | null>(null);
  
  // Upload States
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Form State
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [version, setVersion] = useState("1.20.1");
  const [loader, setLoader] = useState<ModLoader>(ModLoader.Forge);
  const [category, setCategory] = useState("كيم بلي");
  const [images, setImages] = useState<string[]>([]);
  const [links, setLinks] = useState<DownloadLink[]>([]);

  useEffect(() => {
    const q = query(collection(db, "mods"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const modsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Mod));
      setMods(modsData);
    });
    return () => unsubscribe();
  }, []);

  if (authLoading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <Loader2 className="animate-spin text-accent" size={40} />
      <p className="var-text-secondary animate-pulse font-bold">جاري التحميل...</p>
    </div>
  );

  if (!profile || profile.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-red-500/5 rounded-3xl border border-red-500/20">
        <AlertCircle size={60} className="text-red-500 mb-4" />
        <h2 className="text-2xl font-black text-white mb-2">تنبيه: دخول غير مصرح</h2>
        <p className="var-text-secondary">عذراً، هذه المنطقة مخصصة لمشرفي المتجر فقط.</p>
        <button onClick={() => window.location.href = '/'} className="mt-8 btn-primary px-10">العودة للرئيسية</button>
      </div>
    );
  }

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setVersion("1.20.1");
    setLoader(ModLoader.Forge);
    setCategory("كيم بلي");
    setImages([]);
    setLinks([]);
    setEditId(null);
    setActiveTab("list");
    setUploadProgress(0);
    setIsUploading(false);
  };

  const uploadFile = async (file: File, path: string): Promise<string> => {
    if (file.size > 25 * 1024 * 1024) { // Limit to 25MB
      throw new Error("حجم الملف كبير جداً (الأقصى 25 ميجابايت)");
    }

    return new Promise((resolve, reject) => {
      const storageRef = ref(storage, `${path}/${Date.now()}_${file.name}`);
      const uploadTask = uploadBytesResumable(storageRef, file);

      setIsUploading(true);
      setUploadProgress(0);

      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(Math.round(progress));
        },
        (error) => {
          console.error("Upload Error:", error);
          setIsUploading(false);
          reject(error);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            setIsUploading(false);
            setUploadProgress(100);
            resolve(downloadURL);
          } catch (e) {
            setIsUploading(false);
            reject(e);
          }
        }
      );
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadFile(file, "images");
      setImages(prev => [...prev, url]);
      safeShowAlert("✅ تم رفع الصورة بنجاح");
    } catch (err) {
      safeShowAlert(err instanceof Error ? err.message : "فشل الرفع");
    } finally {
        e.target.value = ""; // Reset input
    }
  };

  const handleModFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await uploadFile(file, "mods");
      const label = file.name.split(".").pop()?.toUpperCase() || "File";
      setLinks(prev => [...prev, { label, url }]);
      safeShowAlert("✅ تم رفع الملف بنجاح");
    } catch (err) {
      safeShowAlert(err instanceof Error ? err.message : "فشل الرفع");
    } finally {
        e.target.value = ""; // Reset input
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return safeShowAlert("يرجى الانتظار حتى انتهاء الرفع...");

    const modData = {
      title: title.trim(),
      description: description.trim(),
      version: version.trim(),
      loader,
      category,
      images: images.filter(i => i.trim() !== ""),
      downloadLinks: links.filter(l => l.url.trim() !== ""),
      authorId: auth.currentUser?.uid,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editId) {
        await updateDoc(doc(db, "mods", editId), modData);
        safeShowAlert("✅ تم تحديث المود بنجاح!");
      } else {
        await addDoc(collection(db, "mods"), {
          ...modData,
          createdAt: serverTimestamp(),
          ratingCount: 0,
          ratingSum: 0
        });
        safeShowAlert("✨ تم نشر المود الجديد بنجاح!");
      }
      resetForm();
    } catch (error) {
      console.error(error);
      safeShowAlert("فشل الحفظ: " + (error instanceof Error ? error.message : "خطأ غير معروف"));
    }
  };

  const handleEdit = (mod: Mod) => {
    setTitle(mod.title);
    setDescription(mod.description);
    setVersion(mod.version);
    setLoader(mod.loader);
    setCategory(mod.category);
    setImages(mod.images || []);
    setLinks(mod.downloadLinks || []);
    setEditId(mod.id);
    setActiveTab("form");
  };

  const handleDelete = async (id: string) => {
    safeShowConfirm("هل أنت متأكد من حذف هذا المود نهائياً؟", async (confirmed) => {
      if (confirmed) {
        try {
          await deleteDoc(doc(db, "mods", id));
          safeShowAlert("🗑️ تم الحذف بنجاح");
        } catch (error) {
          safeShowAlert("فشل الحذف");
        }
      }
    });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 lg:min-h-[80vh] items-stretch">
      {/* Sidebar Navigation */}
      <aside className="lg:w-72 flex flex-col gap-3">
        <div className="bg-var-card p-6 rounded-3xl border border-var-border shadow-xl">
           <h1 className="text-xl font-black uppercase var-text-primary tracking-tighter mb-1">لوحة الإدارة</h1>
           <p className="text-[10px] var-text-secondary font-bold uppercase tracking-widest mb-6">إدارة محتوى المتجر</p>
           
           <nav className="flex flex-col gap-2">
              <button 
                onClick={() => setActiveTab("list")}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-bold text-sm ${activeTab === 'list' ? 'bg-accent text-white shadow-lg shadow-accent/20' : 'var-text-secondary hover:bg-var-border'}`}
              >
                <LayoutDashboard size={18} />
                <span>قائمة المودات</span>
              </button>
              <button 
                onClick={() => { resetForm(); setActiveTab("form"); }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-bold text-sm ${activeTab === 'form' && !editId ? 'bg-accent text-white shadow-lg shadow-accent/20' : 'var-text-secondary hover:bg-var-border'}`}
              >
                <FolderPlus size={18} />
                <span>إضافة مود جديد</span>
              </button>
           </nav>

           <div className="mt-8 pt-8 border-t border-var-border flex flex-col gap-3">
              <Link to="/sharer" className="flex items-center gap-3 px-4 py-3 rounded-xl var-text-secondary hover:bg-var-border transition-all text-sm font-bold">
                <Share2 size={18} />
                <span>أداة المشاركة</span>
              </Link>
           </div>
        </div>

        {isUploading && (
          <div className="bg-accent/5 border border-accent/20 p-6 rounded-3xl animate-pulse">
            <div className="flex justify-between items-center mb-4">
              <p className="text-[10px] font-black text-accent uppercase tracking-widest">جاري الرفع...</p>
              <p className="text-xs font-black text-accent">{uploadProgress}%</p>
            </div>
            <div className="h-1.5 w-full bg-accent/10 rounded-full overflow-hidden">
               <motion.div 
                 className="h-full bg-accent" 
                 initial={{ width: 0 }}
                 animate={{ width: `${uploadProgress}%` }}
               />
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0">
        <AnimatePresence mode="wait">
          {activeTab === 'list' ? (
            <motion.div 
              key="list"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-black var-text-primary uppercase tracking-tight">قائمة المودات ({mods.length})</h2>
              </div>
              
              <div className="grid grid-cols-1 gap-4">
                {mods.length === 0 ? (
                  <div className="py-20 text-center bg-var-card rounded-3xl border border-dashed border-var-border">
                    <p className="var-text-secondary font-bold">لا يوجد مودات حالياً</p>
                  </div>
                ) : (
                  mods.map(mod => (
                    <div key={mod.id} className="mc-card p-4 flex items-center gap-6 group">
                      <div className="w-16 h-16 rounded-xl overflow-hidden border border-var-border flex-shrink-0 bg-var-bg">
                        <img src={mod.images[0]} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-black var-text-primary truncate">{mod.title}</h3>
                        <div className="flex gap-4 mt-1">
                          <span className="text-[10px] font-bold var-text-secondary uppercase tracking-widest">إصدار {mod.version}</span>
                          <span className="text-[10px] font-bold text-accent uppercase tracking-widest">{mod.loader}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 opacity-100 lg:opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => handleEdit(mod)} className="p-2.5 rounded-lg bg-var-bg border border-var-border hover:text-accent hover:border-accent transition-all">
                          <Edit3 size={16} />
                        </button>
                        <button onClick={() => handleDelete(mod.id)} className="p-2.5 rounded-lg bg-var-bg border border-var-border hover:text-red-500 hover:border-red-500 transition-all">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          ) : (
            <motion.form 
              key="form"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onSubmit={handleSave}
              className="bg-var-card p-8 lg:p-12 rounded-[32px] border border-var-border shadow-2xl space-y-10"
            >
              <div className="flex items-center gap-6">
                <button type="button" onClick={() => resetForm()} className="p-3 rounded-xl bg-var-bg border border-var-border var-text-secondary">
                  <ArrowLeft size={24} />
                </button>
                <div>
                  <h2 className="text-2xl font-black var-text-primary">{editId ? 'تعديل مود' : 'رفع مود جديد'}</h2>
                  <p className="var-text-secondary text-xs font-bold uppercase tracking-widest">املأ البيانات المطلوبة أدناه</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                {/* Right Column: Text Inputs */}
                <div className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black var-text-secondary uppercase tracking-widest mb-3 pr-2">عنوان المود</label>
                    <input value={title} onChange={e => setTitle(e.target.value)} required className="input-field" placeholder="مثال: Minecraft Comes Alive" />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-black var-text-secondary uppercase tracking-widest mb-3 pr-2">الوصف</label>
                    <textarea 
                      value={description} onChange={e => setDescription(e.target.value)} required 
                      className="input-field min-h-[160px] resize-none" 
                      placeholder="اشرح مميزات المود وطريقة التركيب..." 
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-black var-text-secondary uppercase tracking-widest mb-3 pr-2">الإصدار</label>
                      <input value={version} onChange={e => setVersion(e.target.value)} required className="input-field" placeholder="1.20.1" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black var-text-secondary uppercase tracking-widest mb-3 pr-2">المحرك</label>
                      <select value={loader} onChange={e => setLoader(e.target.value as ModLoader)} className="input-field cursor-pointer">
                        {Object.values(ModLoader).map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Left Column: Media & Files */}
                <div className="space-y-10">
                   {/* Image Upload Area */}
                   <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <label className="text-[10px] font-black var-text-secondary uppercase tracking-widest">معرض الصور</label>
                        <label className="cursor-pointer bg-accent/10 text-accent text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-lg border border-accent/20 hover:bg-accent hover:text-white transition-all">
                          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={isUploading} />
                          {isUploading ? 'جاري الرفع...' : 'إضافة صورة'}
                        </label>
                      </div>

                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                        {images.map((img, idx) => (
                          <div key={idx} className="relative group aspect-video rounded-xl overflow-hidden border border-var-border bg-var-bg shadow-sm">
                             <img src={img} alt="" className="w-full h-full object-cover" />
                             <button 
                               type="button" 
                               onClick={() => setImages(prev => prev.filter((_, i) => i !== idx))}
                               className="absolute inset-0 bg-red-600/60 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all text-white"
                             >
                               <Trash2 size={20} />
                             </button>
                          </div>
                        ))}
                      </div>
                   </div>

                   {/* File Upload Area */}
                   <div className="space-y-4">
                     <div className="flex justify-between items-center">
                        <label className="text-[10px] font-black var-text-secondary uppercase tracking-widest">روابط التحميل</label>
                        <label className="cursor-pointer bg-var-bg var-text-primary text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-lg border border-var-border hover:border-accent transition-all">
                          <input type="file" accept=".jar,.zip,.rar" className="hidden" onChange={handleModFileUpload} disabled={isUploading} />
                          رفع ملف مود
                        </label>
                      </div>

                      <div className="space-y-3">
                        {links.map((link, idx) => (
                          <div key={idx} className="bg-var-bg p-4 rounded-xl border border-var-border flex items-center gap-3">
                            <div className="w-10 h-10 bg-accent/10 rounded-lg flex items-center justify-center text-accent">
                               <FileUp size={18} />
                            </div>
                            <div className="flex-1">
                               <input 
                                 value={link.label} 
                                 onChange={e => {
                                   const n = [...links]; n[idx].label = e.target.value; setLinks(n);
                                 }}
                                 className="bg-transparent border-none outline-none font-black text-xs uppercase text-accent w-full"
                               />
                               <p className="text-[10px] var-text-secondary truncate mt-0.5">{link.url}</p>
                            </div>
                            <button type="button" onClick={() => setLinks(prev => prev.filter((_, i) => i !== idx))} className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg">
                               <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                        
                        <button 
                          type="button" 
                          onClick={() => setLinks(prev => [...prev, { label: 'رابط خارجي', url: '' }])}
                          className="w-full py-3 border border-dashed border-var-border rounded-xl text-[10px] font-black var-text-secondary uppercase tracking-widest hover:border-accent hover:text-accent transition-all"
                        >
                          + إضافة رابط خارجي يدوي
                        </button>
                      </div>
                   </div>
                </div>
              </div>

              <div className="pt-10 border-t border-var-border flex flex-col sm:flex-row gap-4 items-center justify-between">
                 <div className="flex items-center gap-2 var-text-secondary">
                    <CheckCircle2 size={16} />
                    <span className="text-xs">يتم حفظ المود تلقائياً بعد الضغط على نشر</span>
                 </div>
                 <div className="flex gap-4 w-full sm:w-auto">
                    <button type="button" onClick={() => resetForm()} className="flex-1 sm:flex-none px-10 py-4 font-black uppercase text-xs var-text-secondary tracking-widest hover:var-text-primary transition-colors">إلغاء</button>
                    <button 
                      type="submit" 
                      disabled={isUploading}
                      className={`flex-1 sm:flex-none btn-primary px-16 py-4 rounded-2xl ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {editId ? 'تحديث المود' : 'نشر المود الآن'}
                    </button>
                 </div>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
