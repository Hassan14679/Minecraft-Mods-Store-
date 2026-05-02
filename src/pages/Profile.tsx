import { useState, useEffect } from "react";
import { db, auth, storage } from "../lib/firebase";
import { GoogleAuthProvider, linkWithPopup, linkWithRedirect, signInAnonymously, signInWithPopup, signInWithRedirect } from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { UserProfile } from "../types";
import { User, Camera, Save, Loader2, ChevronLeft, LogOut, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { safeShowAlert, getTelegram } from "../lib/telegram";

export default function Profile() {
  const { user, profile: authProfile, loading, error: authError } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (authProfile) {
      setProfile(authProfile);
      setDisplayName(authProfile.displayName);
      setBio(authProfile.bio || "");
    }
  }, [authProfile]);

  enum OperationType {
    CREATE = 'create',
    UPDATE = 'update',
    DELETE = 'delete',
    LIST = 'list',
    GET = 'get',
    WRITE = 'write',
  }

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 2 * 1024 * 1024) {
      safeShowAlert("حجم الصورة كبير جداً (الأقصى 2 ميجابايت)");
      return;
    }

    const storageRef = ref(storage, `avatars/${user.uid}`);
    setUploading(true);

    try {
      const uploadTask = uploadBytesResumable(storageRef, file);
      
      await new Promise<void>((resolve, reject) => {
        uploadTask.on(
          "state_changed",
          null,
          (error) => {
            console.error(error);
            setUploading(false);
            reject(error);
          },
          async () => {
            try {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              const userRef = doc(db, "users", user.uid);
              await updateDoc(userRef, { avatarUrl: url });
              setProfile(prev => prev ? { ...prev, avatarUrl: url } : null);
              resolve();
              safeShowAlert("✅ تم تحديث الصورة الشخصية");
            } catch (err) {
              reject(err);
            } finally {
              setUploading(false);
            }
          }
        );
      });
    } catch (err) {
      console.error(err);
      safeShowAlert("فشل رفع الصورة");
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!user || !displayName.trim()) return;
    setSaving(true);
    try {
      const userRef = doc(db, "users", user.uid);
      await updateDoc(userRef, {
        displayName: displayName.trim(),
        bio: bio.trim(),
      });
      safeShowAlert("✅ تم تحديث الملف الشخصي بنجاح!");
    } catch (error) {
       safeShowAlert("فشل التحديث: " + (error instanceof Error ? error.message : "خطأ غير معروف"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center p-20 gap-4 min-h-[60vh]">
      <Loader2 className="animate-spin text-accent" size={48} />
      <p className="var-text-secondary font-black animate-pulse uppercase tracking-[0.2em] text-[10px]">جاري التحميل...</p>
    </div>
  );

  if (!user) return (
    <div className="flex flex-col items-center justify-center p-12 text-center gap-10 var-bg-card rounded-[48px] border var-border mt-10 shadow-2xl">
      <div className="w-24 h-24 bg-var-bg rounded-full flex items-center justify-center border var-border shadow-xl">
        <User size={48} className="var-text-secondary" />
      </div>
      <div className="space-y-4">
        <h2 className="text-3xl font-black var-text-primary tracking-tighter">سجل دخولك الآن</h2>
        <p className="text-sm var-text-secondary leading-relaxed max-w-xs mx-auto">
          كن جزءاً من مجتمعنا! سجل دخولك لحفظ مفضلاتك، نشر تعليقاتك، والحفاظ على حسابك.
        </p>
      </div>
      <div className="flex flex-col gap-4 w-full max-w-sm">
        <button 
          onClick={async () => {
            const provider = new GoogleAuthProvider();
            const tg = getTelegram();
            try {
              if (tg) {
                sessionStorage.setItem('auth_pending', 'true');
                await signInWithRedirect(auth, provider);
              } else {
                await signInWithPopup(auth, provider);
              }
            } catch (e: any) {
              safeShowAlert("فشل تسجيل الدخول بجوجل");
            }
          }}
          className="btn-primary py-5 rounded-[20px]"
        >
          <LogOut size={20} className="rotate-180" />
          <span>الدخول باستخدام Google</span>
        </button>
        <button 
          onClick={async () => {
            try {
              await signInAnonymously(auth);
            } catch (e) {
              safeShowAlert("فشل الدخول كضيف");
            }
          }}
          className="w-full py-5 text-sm font-black uppercase tracking-widest var-text-secondary bg-var-border/20 rounded-[20px] hover:bg-var-border/40 transition-all border var-border"
        >
          الدخول كضيف
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-12 pb-24 px-4 overflow-x-hidden">
      {/* Header */}
      <div className="flex items-center justify-between var-bg-card p-6 rounded-3xl border var-border shadow-2xl">
        <button onClick={() => navigate(-1)} className="p-3 bg-var-bg rounded-2xl border var-border hover:text-accent transition-all">
          <ChevronLeft className="rotate-180" size={20} />
        </button>
        <h1 className="text-xl font-black uppercase tracking-widest var-text-primary">إعدادات الحساب</h1>
        <div className="w-11" />
      </div>

      {/* Profile Info Section */}
      <div className="flex flex-col items-center gap-8 py-4">
        <div className="relative">
          <div className="w-40 h-40 rounded-[50px] overflow-hidden border-4 var-border bg-var-bg flex items-center justify-center shadow-2xl relative">
            {profile?.avatarUrl ? (
              <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <User size={64} className="var-text-secondary opacity-20" />
            )}
            {uploading && (
              <div className="absolute inset-0 bg-var-bg/80 backdrop-blur-md flex items-center justify-center">
                <Loader2 className="animate-spin text-accent" size={32} />
              </div>
            )}
          </div>
          <label className="absolute -bottom-2 -right-2 p-4 bg-accent rounded-2xl cursor-pointer shadow-xl hover:scale-110 active:scale-95 transition-all text-white">
            <Camera size={24} />
            <input type="file" className="hidden" accept="image/*" onChange={handleUploadAvatar} disabled={uploading} />
          </label>
        </div>
        
        <div className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-accent/5 border border-accent/20">
           <ShieldCheck size={14} className="text-accent" />
           <span className="text-[11px] font-black uppercase tracking-[0.2em] text-accent">
            {user.isAnonymous ? "حساب زائر (مؤقت)" : (profile?.role === 'admin' ? "مشرف المتجر" : "عضو مميز")}
           </span>
        </div>
      </div>

      {/* Settings Grid */}
      <div className="grid grid-cols-1 gap-8">
        <div className="var-bg-card p-8 md:p-10 rounded-[40px] border var-border shadow-2xl space-y-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-accent opacity-50" />
          
          {user.isAnonymous && (
            <div className="bg-accent/5 border border-accent/20 p-6 rounded-3xl space-y-4">
              <h3 className="text-sm font-black text-accent uppercase tracking-wider">حفظ تقدمك!</h3>
              <p className="text-xs var-text-secondary leading-relaxed">أنت تستخدم حساب زائر مؤقت. اربط بريدك الآن لتتمكن من رفع المودات وحفظ تعليقاتك للأبد.</p>
              <button 
                onClick={async () => {
                  const provider = new GoogleAuthProvider();
                  try {
                    await linkWithPopup(user, provider);
                    window.location.reload();
                  } catch (e: any) {
                    if (e.code === 'auth/popup-blocked') {
                      safeShowAlert("🚫 تم حظر النافذة. يرجى السماح بالنوافذ المنبثقة.");
                    } else {
                      safeShowAlert("فشل الربط");
                    }
                  }
                }}
                className="w-full bg-accent text-white font-black py-4 rounded-2xl text-[10px] uppercase tracking-[0.2em] shadow-xl hover:shadow-accent/40 transition-all flex items-center justify-center gap-3"
              >
                <LogOut size={16} className="rotate-180" />
                ربط مع بريد GOOGLE
              </button>
            </div>
          )}

          <div className="space-y-6">
            <div className="space-y-3">
              <label className="text-[10px] font-black var-text-secondary uppercase tracking-[0.2em] pr-2">الاسم الشخصي</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="input-field py-5 text-lg font-bold"
                placeholder="أدخل اسمك..."
              />
            </div>

            <div className="space-y-3">
              <label className="text-[10px] font-black var-text-secondary uppercase tracking-[0.2em] pr-2">تكلم عن نفسك</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="input-field min-h-[160px] resize-none"
                placeholder="حكايتك مع ماينكرافت..."
              />
            </div>

            <button
              onClick={handleSave}
              disabled={saving || !displayName.trim()}
              className="w-full btn-primary py-5 rounded-[22px] shadow-2xl"
            >
              {saving ? <Loader2 className="animate-spin" /> : <Save size={24} />}
              <span>تحديث الإعدادات</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-4">
           {getTelegram() && (
              <button 
                onClick={() => getTelegram().openLink(window.location.href)}
                className="w-full py-4 text-accent font-black text-[10px] bg-accent/5 rounded-[20px] border border-accent/20 uppercase tracking-[0.2em] hover:bg-accent/10 transition-all"
              >
                فتح في المتصفح الخارجي
              </button>
           )}
           <button 
            onClick={() => auth.signOut().then(() => navigate('/'))}
            className="w-full flex items-center justify-center gap-3 text-red-500 var-bg-card hover:bg-red-500/5 py-5 rounded-[20px] transition-all border var-border font-black uppercase text-[10px] tracking-[0.2em]"
          >
            <LogOut size={18} />
            <span>خروج من الحساب</span>
          </button>
        </div>
      </div>
    </div>
  );
}
