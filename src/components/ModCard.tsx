import { Mod } from "../types";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Download, Star, ExternalLink, LayoutGrid } from "lucide-react";

interface ModCardProps {
  mod: Mod;
}

export default function ModCard({ mod }: ModCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="mc-card flex flex-col h-full group overflow-hidden"
      id={`mod-card-${mod.id}`}
    >
      <Link to={`/mod/${mod.id}`} className="relative block overflow-hidden">
        <div className="aspect-[16/10] var-bg-main relative overflow-hidden">
          {mod.images?.[0] ? (
            <img
              src={mod.images[0]}
              alt={mod.title}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center var-text-secondary opacity-20">
              <LayoutGrid size={40} />
            </div>
          )}
          <div className="absolute top-4 left-4 z-10">
             <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-2xl border border-white/10 ${mod.loader === 'Forge' ? 'bg-blue-600 text-white' : 'bg-yellow-600 text-white'}`}>
                {mod.loader}
             </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
        </div>
      </Link>

      <div className="p-6 flex flex-col flex-1 var-bg-card">
        <div className="flex justify-between items-start mb-3 gap-2">
          <Link to={`/mod/${mod.id}`}>
            <h3 className="font-black text-lg var-text-primary group-hover:text-accent transition-colors line-clamp-1 uppercase tracking-tight">
              {mod.title}
            </h3>
          </Link>
          <div className="flex items-center gap-1.5 text-yellow-500 text-[13px] font-black bg-var-bg px-2 py-0.5 rounded-lg border var-border">
            <Star size={14} fill="currentColor" />
            <span>{(mod.ratingSum / (mod.ratingCount || 1)).toFixed(1)}</span>
          </div>
        </div>

        <p className="var-text-secondary text-[13px] line-clamp-2 mb-6 leading-relaxed font-bold">
          {mod.description}
        </p>

        <div className="mt-auto flex items-center justify-between border-t var-border pt-5">
          <div className="flex items-center gap-3">
            <span className="var-text-secondary text-[10px] font-black tracking-widest bg-var-bg px-3 py-1 rounded-full border var-border">
              {mod.version}
            </span>
          </div>
          <Link
            to={`/mod/${mod.id}`}
            className="text-[11px] font-black text-accent uppercase items-center gap-2 flex group/btn"
          >
            <span>عرض التفاصيل</span>
            <ExternalLink size={14} className="group-hover/btn:translate-x-[-2px] group-hover/btn:translate-y-[-2px] transition-transform" />
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
