import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { db, auth } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { doc, onSnapshot, updateDoc, increment, collection, query, where, addDoc, orderBy, serverTimestamp, getDoc } from "firebase/firestore";
import { Mod, Comment as CommentType } from "../types";
import { Download, Calendar, User, Star, ChevronLeft, ChevronRight, MessageSquare, Send, LayoutGrid, Loader2, ArrowLeft } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { motion } from "motion/react";
import { safeShowAlert } from "../lib/telegram";

export default function ModDetails() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const [mod, setMod] = useState<Mod | null>(null);
  const [comments, setComments] = useState<CommentType[]>([]);
  const [newComment, setNewComment] = useState("");
  const [activeImage, setActiveImage] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const unsubMod = onSnapshot(doc(db, "mods", id), (docSnap) => {
      if (docSnap.exists()) {
        setMod({ id: docSnap.id, ...docSnap.data() } as Mod);
      }
      setLoading(false);
    });

    const q = query(collection(db, "comments"), where("modId", "==", id), orderBy("createdAt", "desc"));
    const unsubComments = onSnapshot(q, (snapshot) => {
      const commentsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CommentType));
      setComments(commentsData);
    });

    return () => {
      unsubMod();
      unsubComments();
    };
  }, [id]);

  enum OperationType {
    CREATE = 'create',
    UPDATE = 'update',
    DELETE = 'delete',
    LIST = 'list',
    GET = 'get',
    WRITE = 'write',
  }

  interface FirestoreErrorInfo {
    error: string;
    operationType: OperationType;
    path: string | null;
    authInfo: {
      userId?: string | null;
      email?: string | null;
      emailVerified?: boolean | null;
      isAnonymous?: boolean | null;
    }
  }

  function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: auth.currentUser?.uid,
        email: auth.currentUser?.email,
        emailVerified: auth.currentUser?.emailVerified,
        isAnonymous: auth.currentUser?.isAnonymous,
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    
    // Check for specific common errors
    const errorMessage = error instanceof Error ? error.message : String(error);
    const tg = (window as any).Telegram?.WebApp;
    
    let userMsg = "حدث خطأ غير متوقع.";
    if (errorMessage.includes("permission-denied")) {
      userMsg = "عذراً، لا تملك الصلاحية للقيام بهذا الإجراء.";
    } else if (errorMessage.includes("quota-exceeded")) {
      userMsg = "عذراً، انتهت حصة الاستخدام اليومية. يرجى المحاولة غداً.";
    }

    safeShowAlert(`❌ ${userMsg}`);
    
    throw new Error(JSON.stringify(errInfo));
  }

  const handlePostComment = async () => {
    if (!auth.currentUser || !newComment.trim() || !id) return;
    try {
      // Get current profile data for the comment
      await addDoc(collection(db, "comments"), {
        modId: id,
        userId: auth.currentUser.uid,
        userName: profile?.displayName || "لاعب مجهول",
        userAvatar: profile?.avatarUrl || null,
        content: newComment,
        createdAt: serverTimestamp()
      });
      setNewComment("");
      safeShowAlert("✅ تم نشر تعليقك");
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, "comments");
    }
  };

  const handleRate = async (rating: number) => {
    if (!id) return;
    try {
      await updateDoc(doc(db, "mods", id), {
        ratingSum: increment(rating),
        ratingCount: increment(1)
      });
      safeShowAlert(`شكراً لتقييمك (${rating} نجوم)! ⭐`);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `mods/${id}`);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-32 gap-6 min-h-[60vh]">
      <Loader2 className="animate-spin text-accent" size={60} />
      <p className="var-text-secondary font-black uppercase tracking-widest animate-pulse">جاري جلب تفاصيل المود...</p>
    </div>
  );

  if (!mod) return (
    <div className="text-center p-32 var-bg-card rounded-[48px] border var-border">
      <h2 className="text-3xl font-black var-text-primary mb-4">عذراً، لم يتم العثور على المود</h2>
      <Link to="/" className="btn-primary inline-flex px-10">العودة للمتجر</Link>
    </div>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-24">
      {/* Left Axis: Images & Info */}
      <div className="lg:col-span-8 space-y-12">
        <section className="space-y-6">
          <div className="aspect-[16/9] var-bg-card rounded-[40px] overflow-hidden border var-border relative shadow-2xl group">
            {mod.images[activeImage] && (
              <img 
                src={mod.images[activeImage]} 
                alt={mod.title} 
                className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 flex justify-between opacity-0 group-hover:opacity-100 transition-opacity">
              <button 
                onClick={() => setActiveImage(prev => (prev === 0 ? mod.images.length - 1 : prev - 1))}
                className="w-14 h-14 bg-black/60 backdrop-blur-xl rounded-2xl flex items-center justify-center text-white hover:bg-accent transition-all border border-white/10"
              >
                <ChevronRight size={32} />
              </button>
              <button 
                onClick={() => setActiveImage(prev => (prev === mod.images.length - 1 ? 0 : prev + 1))}
                className="w-14 h-14 bg-black/60 backdrop-blur-xl rounded-2xl flex items-center justify-center text-white hover:bg-accent transition-all border border-white/10"
              >
                <ChevronLeft size={32} />
              </button>
            </div>
            
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-black/40 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 flex gap-3">
              {mod.images.map((_, i) => (
                <div key={i} className={`h-2 rounded-full transition-all duration-300 ${activeImage === i ? 'bg-accent w-8' : 'bg-white/30 w-2'}`} />
              ))}
            </div>
          </div>
          
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide px-2">
            {mod.images.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImage(idx)}
                className={`w-36 aspect-video rounded-2xl overflow-hidden border-2 transition-all flex-shrink-0 relative ${activeImage === idx ? 'border-accent scale-105 shadow-2xl z-10' : 'border-transparent opacity-50 hover:opacity-100'}`}
              >
                <img src={img} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                {activeImage === idx && <div className="absolute inset-0 bg-accent/10 pointer-events-none" />}
              </button>
            ))}
          </div>
        </section>

        <section className="var-bg-card rounded-[48px] p-10 md:p-16 border var-border shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-accent opacity-[0.03] blur-[100px] pointer-events-none" />
          <h1 className="text-4xl md:text-6xl font-black mb-10 var-text-primary uppercase tracking-tighter leading-none">{mod.title}</h1>
          <div className="markdown-body prose prose-invert prose-orange max-w-none prose-p:var-text-secondary prose-p:text-lg prose-p:leading-relaxed prose-headings:var-text-primary prose-strong:text-accent prose-a:text-accent">
            <ReactMarkdown>{mod.description}</ReactMarkdown>
          </div>
        </section>

        <section className="space-y-10">
          <div className="flex items-center gap-4">
             <div className="h-1 flex-1 bg-var-border rounded-full" />
             <h2 className="text-2xl font-black uppercase var-text-primary px-4 whitespace-nowrap">النقاش والتعليقات ({comments.length})</h2>
             <div className="h-1 flex-1 bg-var-border rounded-full" />
          </div>
          
          {profile ? (
            <div className="var-bg-card p-3 rounded-[24px] border var-border flex items-center gap-3 focus-within:border-accent transition-all shadow-xl group">
              <input 
                type="text" 
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={user?.isAnonymous ? "يجب ربط حسابك للتعليق..." : (profile.displayName === "لاعب مجهول" ? "قم باختيار اسم في ملفك الشخصي..." : "اكتب رأيك بالمود هنا...")}
                disabled={user?.isAnonymous}
                className="flex-1 bg-transparent border-none rounded-xl px-5 py-4 focus:outline-none var-text-primary font-bold text-lg"
              />
              <button 
                onClick={handlePostComment}
                className="btn-primary h-14 w-14 rounded-2xl flex-shrink-0 disabled:opacity-30"
                disabled={profile.displayName === "لاعب مجهول" || user?.isAnonymous}
              >
                <Send size={24} />
              </button>
            </div>
          ) : (
            <div className="p-10 var-bg-card rounded-[32px] text-center border-2 border-dashed var-border">
                <Loader2 className="animate-spin text-accent mx-auto mb-4" />
                <p className="text-xs var-text-secondary font-black uppercase tracking-widest">جاري تحميل بيانات العضوية...</p>
            </div>
          )}

          <div className="space-y-6">
            {comments.map(comment => (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                key={comment.id} 
                className="var-bg-card p-8 rounded-[32px] border var-border hover:border-accent/40 transition-all shadow-sm relative group"
              >
                <div className="flex justify-between items-start mb-6">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl border-2 var-border overflow-hidden flex items-center justify-center bg-var-bg shadow-lg">
                      {(comment as any).userAvatar ? (
                        <img src={(comment as any).userAvatar} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User size={24} className="var-text-secondary opacity-30" />
                      )}
                    </div>
                    <div>
                      <span className="font-black var-text-primary text-base block mb-0.5">{comment.userName}</span>
                      <div className="flex items-center gap-2">
                         <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                         <span className="text-[10px] uppercase font-black text-accent tracking-widest">عضو فعال</span>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-black var-text-secondary uppercase tracking-widest bg-var-bg px-3 py-1.5 rounded-lg border var-border">
                    {comment.createdAt ? format(
                      comment.createdAt.toDate ? comment.createdAt.toDate() : new Date(comment.createdAt),
                      'PPP', 
                      { locale: ar }
                    ) : 'الآن'}
                  </span>
                </div>
                <p className="text-lg leading-relaxed var-text-secondary pr-4 font-bold">{comment.content}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </div>

      {/* Right Axis: Sidebar Info */}
      <div className="lg:col-span-4 space-y-8">
        <aside className="var-bg-card rounded-[48px] p-10 border var-border lg:sticky lg:top-28 space-y-10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-24 h-24 bg-accent opacity-5 blur-3xl pointer-events-none" />
          
          <div className="space-y-8">
            <div className="flex items-center justify-between pb-4 border-b var-border group">
              <span className="var-text-secondary text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                 <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                    <LayoutGrid size={16} />
                 </div>
                 المحرك
              </span>
              <span className={`px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg ${mod.loader === 'Forge' ? 'bg-blue-600 text-white' : 'bg-yellow-600 text-white'}`}>{mod.loader}</span>
            </div>

            <div className="flex items-center justify-between pb-4 border-b var-border">
              <span className="var-text-secondary text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                 <div className="w-8 h-8 rounded-lg bg-green-500/10 text-green-500 flex items-center justify-center">
                    <Calendar size={16} />
                 </div>
                 الإصدار
              </span>
              <span className="font-black text-xs var-text-primary bg-var-bg px-4 py-1.5 rounded-xl border var-border tracking-widest">v{mod.version}</span>
            </div>

            <div className="flex items-center justify-between pb-4 border-b var-border">
              <span className="var-text-secondary text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                 <div className="w-8 h-8 rounded-lg bg-yellow-500/10 text-yellow-500 flex items-center justify-center">
                    <Star size={16} />
                 </div>
                 التقييم
              </span>
              <div className="flex items-center gap-2 text-yellow-500 font-black text-lg">
                 <span>{(mod.ratingSum / (mod.ratingCount || 1)).toFixed(1)}</span>
                 <Star size={20} fill="currentColor" />
              </div>
            </div>
          </div>

          <div className="space-y-6 pt-4">
            <h3 className="text-[10px] font-black text-accent uppercase tracking-[0.2em] px-2">روابط التحميل</h3>
            <div className="flex flex-col gap-3">
              {mod.downloadLinks.map((link, idx) => (
                <a 
                  key={idx}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 w-full btn-primary py-5 px-8 rounded-2xl group/link"
                >
                  <div className="flex items-center gap-3">
                    <Download size={22} className="group-hover/link:animate-bounce" />
                    <span className="text-sm font-black uppercase tracking-widest">تحميل {link.label}</span>
                  </div>
                  <ChevronLeft size={20} className="rotate-180 opacity-40" />
                </a>
              ))}
            </div>
            
            <button 
              onClick={() => {
                const url = window.location.href;
                navigator.clipboard.writeText(url);
                safeShowAlert("✅ تم نسخ رابط المود لمشاركته!");
              }}
              className="flex items-center justify-center gap-3 w-full bg-var-bg var-text-primary py-5 rounded-2xl border var-border transition-all font-black uppercase text-[10px] tracking-widest hover:border-accent hover:text-accent shadow-sm"
            >
              <Send size={20} className="-rotate-45" />
              <span>مشاركة هذا المود</span>
            </button>
          </div>

          <div className="pt-6 text-center space-y-6">
            <div className="flex items-center gap-4 mb-4">
               <div className="h-px flex-1 bg-var-border" />
               <p className="text-[10px] font-black text-accent uppercase tracking-widest">قيم المود</p>
               <div className="h-px flex-1 bg-var-border" />
            </div>
            <div className="flex justify-center gap-4">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  onClick={() => handleRate(star)}
                  className="var-text-secondary hover:text-yellow-500 transition-all transform hover:scale-150 active:scale-90"
                >
                  <Star size={32} fill="currentColor" className="drop-shadow-sm" />
                </button>
              ))}
            </div>
            <div className="bg-accent/5 py-4 rounded-2xl border border-accent/10 mt-6 shadow-inner">
              <p className="text-[11px] font-black text-accent uppercase tracking-[0.2em]">
                إجمالي التقييمات: {mod.ratingCount}
              </p>
            </div>
          </div>
        </aside>

        <Link to="/" className="flex items-center justify-center gap-3 var-bg-card p-6 rounded-3xl border var-border var-text-secondary hover:var-text-primary transition-all font-black text-xs uppercase tracking-[0.2em]">
           <ArrowLeft size={16} />
           العودة لقائمة المودات
        </Link>
      </div>
    </div>
  );
}
