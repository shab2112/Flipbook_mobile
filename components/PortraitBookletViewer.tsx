
import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Layers, Sparkles, BookOpen } from 'lucide-react';
import { BookletMetadata } from '../types';

interface PortraitBookletViewerProps {
  meta: BookletMetadata;
  originalPages: string[];
}

export const PortraitBookletViewer: React.FC<PortraitBookletViewerProps> = ({ meta, originalPages }) => {
  const [activeSlide, setActiveSlide] = useState(0);
  const [showOriginal, setShowOriginal] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const total = meta.recreatedSlides.length;
  const progress = ((activeSlide + 1) / total) * 100;

  const handleScroll = () => {
    if (!containerRef.current) return;
    const scrollLeft = containerRef.current.scrollLeft;
    const width = containerRef.current.clientWidth;
    // Debounce or ensure we don't skip
    const newIndex = Math.round(scrollLeft / width);
    if (newIndex !== activeSlide && newIndex >= 0 && newIndex < total) {
      setActiveSlide(newIndex);
    }
  };

  const jumpTo = (index: number) => {
    if (!containerRef.current || index < 0 || index >= total) return;
    containerRef.current.scrollTo({
      left: index * containerRef.current.clientWidth,
      behavior: 'smooth'
    });
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#0b0f19] overflow-hidden">
      {/* Horizontal Slider Area */}
      <div 
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 flex overflow-x-auto snap-x snap-mandatory hide-scrollbar touch-pan-x"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {meta.recreatedSlides.map((slide, i) => {
          const style = slide.visualStyle;
          // For the extra branding slide, use the last original slide's visual reference
          const originalImg = originalPages[i] || originalPages[originalPages.length - 1];
          
          return (
            <div key={i} className="min-w-full h-full snap-start flex items-center justify-center p-4">
              <div 
                className="w-full max-w-sm h-full max-h-[720px] rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col relative transition-transform duration-500"
                style={{ backgroundColor: style.backgroundColor, color: style.textColor }}
              >
                {/* Background Styling: Subtle blur of original image to keep the "vibe" */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden">
                  <img src={originalImg} className="w-full h-full object-cover blur-[60px] opacity-25 scale-150" alt="" />
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/20"></div>
                </div>

                {/* Branding Logo Overlay - Right Top Corner */}
                <div className="absolute top-6 right-6 z-30 w-14 h-14 bg-black/20 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center shadow-lg group">
                   <div className="w-4/5 h-4/5 flex items-center justify-center opacity-80 group-hover:opacity-100 transition-opacity">
                      {/* Placeholder for Lockwood & Carter Branding */}
                      <svg viewBox="0 0 100 100" className="w-full h-full text-amber-400 fill-current">
                        <path d="M50 10 L90 30 L90 70 L50 90 L10 70 L10 30 Z" fill="none" stroke="currentColor" strokeWidth="2" />
                        <text x="50" y="55" fontSize="30" fontWeight="900" textAnchor="middle" dominantBaseline="middle" fontFamily="serif">L&C</text>
                      </svg>
                   </div>
                </div>

                {/* Card Header Section */}
                <div className="p-8 pb-4 relative z-10">
                  <div className="flex justify-between items-center mb-6">
                    <div className="flex items-center gap-2">
                       <span 
                        className="text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest border"
                        style={{ color: style.accentColor, borderColor: `${style.accentColor}44` }}
                      >
                        {i + 1} / {total}
                      </span>
                    </div>
                    <button 
                      onClick={() => setShowOriginal(!showOriginal)}
                      className="p-2.5 bg-black/10 backdrop-blur-md rounded-full border border-white/5 hover:bg-black/20 transition-all mr-14"
                    >
                      <Layers size={18} className={showOriginal ? "text-indigo-400" : "opacity-60"} />
                    </button>
                  </div>
                  <h2 className="text-2xl md:text-3xl font-bold font-serif leading-tight tracking-tight max-w-[80%]">
                    {slide.title}
                  </h2>
                  <div className="h-1 w-12 mt-6 rounded-full" style={{ backgroundColor: style.accentColor }}></div>
                </div>

                {/* Main Content Area */}
                <div className="flex-1 px-8 overflow-y-auto custom-scrollbar relative z-10 py-4">
                  <ul className="space-y-6">
                    {slide.content.map((item, j) => (
                      <li key={j} className="flex gap-4 items-start group">
                        <span className="mt-2 w-2 h-2 rounded-full shrink-0 shadow-sm" style={{ backgroundColor: style.accentColor }}></span>
                        <p className="text-[15px] leading-relaxed opacity-95 font-medium tracking-wide">
                          {item}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Footer Insight Section */}
                <div className="p-8 pt-2 relative z-10">
                  <div className="rounded-2xl p-5 bg-white/5 border border-white/10 backdrop-blur-xl shadow-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles size={14} style={{ color: style.accentColor }} />
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] opacity-60">Strategic Takeaway</span>
                    </div>
                    <p className="text-sm italic leading-relaxed font-serif opacity-90">
                      "{slide.keyInsight}"
                    </p>
                  </div>
                </div>

                {/* Source View (Overlay) */}
                {showOriginal && (
                  <div className="absolute inset-0 z-50 bg-[#0b0f19]/98 p-6 flex flex-col items-center justify-center animate-in fade-in zoom-in-95 duration-300">
                    <div className="text-[10px] uppercase font-black text-slate-500 mb-8 tracking-[0.4em]">Original Presentation View</div>
                    <div className="relative group w-full">
                      <img src={originalImg} className="w-full object-contain rounded-xl border border-white/10 shadow-2xl" alt="Source" />
                      <div className="absolute inset-0 rounded-xl ring-1 ring-white/20"></div>
                    </div>
                    <button 
                      onClick={() => setShowOriginal(false)}
                      className="mt-12 px-10 py-3.5 bg-indigo-600 hover:bg-indigo-500 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg shadow-indigo-600/30 transition-all active:scale-95"
                    >
                      Back to Portrait Mode
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* FIXED BOTTOM NAVIGATION & VISIBLE SCROLL BAR */}
      <div className="shrink-0 bg-black/60 backdrop-blur-3xl border-t border-white/5 p-6 pb-10 space-y-6 z-50">
        <div className="flex items-center justify-between gap-6 max-w-sm mx-auto">
          <button 
            onClick={() => jumpTo(activeSlide - 1)}
            disabled={activeSlide === 0}
            className="p-4 bg-white/5 hover:bg-white/10 rounded-2xl text-slate-400 disabled:opacity-5 transition-all active:scale-90 border border-white/5"
          >
            <ChevronLeft size={24} />
          </button>

          <div className="text-center flex-1">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em] block mb-1">Slide Viewer</span>
            <div className="flex items-center justify-center gap-2">
              <span className="text-xl font-black text-indigo-400 tabular-nums">
                {activeSlide + 1}
              </span>
              <span className="text-slate-700 font-bold">/</span>
              <span className="text-lg font-bold text-slate-500 tabular-nums">
                {total}
              </span>
            </div>
          </div>

          <button 
            onClick={() => jumpTo(activeSlide + 1)}
            disabled={activeSlide === total - 1}
            className="p-4 bg-white/5 hover:bg-white/10 rounded-2xl text-slate-400 disabled:opacity-5 transition-all active:scale-90 border border-white/5"
          >
            <ChevronRight size={24} />
          </button>
        </div>

        {/* PROMINENT SCROLL / SEEK BAR */}
        <div className="relative max-w-sm mx-auto px-1">
          <div className="h-2 w-full bg-white/10 rounded-full relative overflow-hidden shadow-inner">
            <div 
              className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500 bg-[length:200%_100%] animate-shimmer transition-all duration-500 rounded-full"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <input 
            type="range" 
            min="0" 
            max={total - 1} 
            value={activeSlide} 
            step="1"
            onChange={(e) => jumpTo(parseInt(e.target.value))}
            className="absolute -inset-1 opacity-0 cursor-pointer w-full z-20 h-4"
            aria-label="Seek through slides"
          />
        </div>

        <div className="flex justify-center items-center gap-3 text-[9px] font-black text-slate-600 uppercase tracking-widest">
           <BookOpen size={10} />
           <span>Portrait Reader Edition</span>
           <div className="w-1 h-1 rounded-full bg-slate-700"></div>
           <span>Slide Seek Bar</span>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }
        
        @keyframes shimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .animate-shimmer {
          animation: shimmer 4s infinite linear;
        }

        /* Styles for the invisible input range to make it easier to grab on mobile */
        input[type=range]::-webkit-slider-thumb {
          width: 30px;
          height: 30px;
          cursor: pointer;
        }
      `}} />
    </div>
  );
};
