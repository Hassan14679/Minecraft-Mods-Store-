import { useState } from "react";
import { db } from "../lib/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { Share2, Link as LinkIcon, Image as ImageIcon, FileText, Copy, Check, ChevronLeft, AlertCircle, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { motion, AnimatePresence } from "motion/react";
import { safeShowAlert } from "../lib/telegram";

export default function Sharer() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [directLink, setDirectLink] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!profile || profile.role !== 'admin') {
     return (
       <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 text-center">
         <AlertCircle size={60} className="text-red-500" />
         <h2 className="text-2xl font-black var-text-primary">عذراً، دخول غير مصرح</h2>
         <p className="var-text-secondary">هذه الصفحة مخصصة لمشرفي المتجر فقط.</p>
         <button onClick={() => navigate('/')} className="btn-primary px-10">العودة للرئيسية</button>
       </div>
     );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directLink) return;

    setLoading(true);
    try {
      let finalLink = directLink.trim();
      if (!/^https?:\/\//i.test(finalLink)) {
        finalLink = 'https://' + finalLink;
      }

      const docRef = await addDoc(collection(db, "shares"), {
        directLink: finalLink,
        title: title.trim(),
        description: description.trim(),
        image: image.trim(),
        createdAt: serverTimestamp()
      });

      const sharedUrl = `${window.location.origin}/s/${docRef.id}`;
      setResult(sharedUrl);
      safeShowAlert("✅ تم إنشاء رابط المشاركة بنجاح");
    } catch (error) {
      console.error(error);
      safeShowAlert("فشل إنشاء الرابط");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!result) return;
    navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    safeShowAlert("🚀 تم نسخ الرابط!");
  };

  return (
    <div className="max-w-2xl mx-auto space-y-12 pb-24 px-4 overflow-x-hidden">
      <div className="flex items-center justify-between var-bg-card p-6 rounded-3xl border var-border shadow-2xl">
        <button onClick={() => navigate(-1)} className="p-3 bg-var-bg rounded-2xl border var-border hover:text-accent transition-all">
          <ChevronLeft className="rotate-180" size={20} />
        </button>
        <h1 className="text-xl font-black uppercase tracking-widest var-text-primary">منشئ الروابط الذكي</h1>
        <div className="w-11" />
      </div>

      <form onSubmit={handleCreate} className="var-bg-card p-10 md:p-14 rounded-[48px] border var-border shadow-2xl space-y-10 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-accent opacity-5 blur-3xl pointer-events-none" />
        
        <div className="space-y-4">
          <label className="text-[10px] font-black text-accent uppercase tracking-[0.2em] px-2 flex items-center gap-2">
            <LinkIcon size={14} /> الرابط المباشر
          </label>
          <input
            type="text"
            value={directLink}
            onChange={(e) => setDirectLink(e.target.value)}
            onBlur={() => {
              if (directLink && !/^https?:\/\//i.test(directLink)) {
                setDirectLink('https://' + directLink.trim());
              }
            }}
            placeholder="مثال: t.me/AGZPPPPPbot/app"
            className="input-field py-5 font-mono text-sm"
            required
          />
        </div>

        <div className="space-y-8 pt-8 border-t var-border">
          <h3 className="text-[10px] font-black var-text-secondary uppercase tracking-[0.2em]">بيانات المعاينة (Meta Tags)</h3>
          
          <div className="space-y-3">
            <label className="text-[10px] font-black var-text-secondary uppercase tracking-widest pr-2">عنوان المعاينة</label>
            <div className="relative">
              <FileText className="absolute left-4 top-1/2 -translate-y-1/2 var-text-secondary opacity-30" size={18} />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="عنوان المود أو الموضوع..."
                className="input-field py-5 pl-12 font-bold"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black var-text-secondary uppercase tracking-widest pr-2">وصف المعاينة</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="شرح مختصر يظهر تحت العنوان..."
              className="input-field min-h-[120px] resize-none"
            />
          </div>

          <div className="space-y-3">
            <label className="text-[10px] font-black var-text-secondary uppercase tracking-widest pr-2">رابط صورة المعاينة</label>
            <div className="relative">
              <ImageIcon className="absolute left-4 top-1/2 -translate-y-1/2 var-text-secondary opacity-30" size={18} />
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://i.imgur.com/..."
                className="input-field py-5 pl-12 font-mono text-xs"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !directLink}
          className="w-full btn-primary py-6 rounded-[24px] shadow-2xl relative group overflow-hidden"
        >
          <div className="absolute inset-0 bg-white/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
          <div className="relative z-10 flex items-center justify-center gap-4">
            {loading ? (
              <Loader2 className="animate-spin" size={24} />
            ) : (
              <Share2 size={24} />
            )}
            <span className="text-lg font-black uppercase tracking-widest">إنشاء الرابط السحري</span>
          </div>
        </button>
      </form>

      <AnimatePresence>
        {result && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-accent/5 border border-accent/20 p-10 rounded-[40px] space-y-8 animate-in fade-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-black text-accent uppercase tracking-[0.2em]">الرابط جاهز للمشاركة!</h3>
            </div>
            <div className="flex gap-3">
              <div className="flex-1 bg-var-bg border var-border rounded-2xl px-6 py-4 text-xs var-text-primary font-mono truncate flex items-center">
                {result}
              </div>
              <button 
                onClick={copyToClipboard}
                className="bg-accent text-white w-16 h-16 rounded-2xl hover:scale-105 transition-all shadow-xl flex items-center justify-center"
              >
                {copied ? <Check size={24} /> : <Copy size={24} />}
              </button>
            </div>
            <div className="bg-var-bg p-6 rounded-2xl border var-border">
               <p className="text-[10px] var-text-secondary font-black uppercase tracking-[0.2em] leading-relaxed text-center">
                 عند إرسال هذا الرابط في تليجرام، سيتم عرض العنوان والصورة والوصف التي قمت باختيارها بدقة.
               </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
