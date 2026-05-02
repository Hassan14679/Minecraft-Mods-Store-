import { useState, useEffect } from "react";
import { auth, db } from "../lib/firebase";
import { onAuthStateChanged, User, signInAnonymously, getRedirectResult } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { UserProfile } from "../types";

const ADMIN_EMAIL = "uzdgbllhkj@gmail.com";

export function useAuth() {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    
    // Check if we are waiting for a redirect
    const isPending = sessionStorage.getItem('auth_pending');
    if (isPending && isMounted) {
      setLoading(true);
    }

    // Check for redirect result first (crucial for Telegram/Mobile)
    getRedirectResult(auth).then((result) => {
      sessionStorage.removeItem('auth_pending');
      if (result?.user && isMounted) {
        console.log("Logged in via redirect:", result.user.email);
      }
    }).catch((err) => {
      sessionStorage.removeItem('auth_pending');
      console.error("Redirect result error:", err);
    });

    const isInProgress = { current: false };
    
    // Safety timeout to prevent infinite loading
    const timer = setTimeout(() => {
      if (isMounted && loading) {
        console.warn("Auth check timed out, forcing loading to false");
        setLoading(false);
      }
    }, 15000);

    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      clearTimeout(timer);
      console.log("Auth state change:", u ? u.uid : "null");
      if (!isMounted) return;
      
      setUser(u);
      
      if (!u) {
        if (isInProgress.current) return;
        isInProgress.current = true;
        setLoading(true);
        try {
          // Check if we are still waiting for a redirect result
          await signInAnonymously(auth);
        } catch (err: any) {
          console.error("Anonymous auth failed:", err);
          if (isMounted) {
            setError(`فشل تسجيل الدخول التلقائي: ${err.message || String(err)}`);
            setLoading(false);
          }
        } finally {
          if (isMounted) isInProgress.current = false;
        }
        return;
      }

      // If we have a user, fetch their profile
      try {
        setError(null);
        if (isMounted) setLoading(true); // Ensure loading is true while fetching profile
        const docRef = doc(db, "users", u.uid);
        const docSnap = await getDoc(docRef);
        
        if (!isMounted) return;

        if (docSnap.exists()) {
          const data = docSnap.data();
          if (u.email === ADMIN_EMAIL && data.role !== 'admin') {
            await setDoc(docRef, { ...data, role: 'admin' }, { merge: true });
            setProfile({ uid: u.uid, ...data, role: 'admin' } as UserProfile);
          } else {
            setProfile({ uid: u.uid, ...data } as UserProfile);
          }
        } else {
          const isAdmin = u.email === ADMIN_EMAIL;
          const newProfile: Omit<UserProfile, 'uid'> = {
            displayName: u.displayName || (u.isAnonymous ? "لاعب مجهول" : u.email?.split('@')[0] || "مستخدم"),
            role: isAdmin ? "admin" : "user",
            favorites: []
          };
          await setDoc(docRef, newProfile);
          if (isMounted) setProfile({ uid: u.uid, ...newProfile } as UserProfile);
        }
      } catch (error) {
        console.error("Profile sync failed:", error);
      } finally {
        if (isMounted) setLoading(false);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  return { user, profile, loading, error };
}
