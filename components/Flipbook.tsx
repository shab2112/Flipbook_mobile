
import React, { useCallback, useRef, useState, useEffect } from 'react';
import HTMLFlipBook from 'react-pageflip';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, BookOpen, FileText, Download, Info, Loader2, Share2 } from 'lucide-react';
import { BookletMetadata } from '../types';
import { createCspNonce, escapeHtml, safeDataImageUrl, safeDownloadName } from '../services/exportSecurity';

interface FlipbookProps {
  pages: string[];
  pdfUrl?: string;
  fileName?: string;
  meta?: BookletMetadata;
}

const Page = React.forwardRef<HTMLDivElement, { url: string; index: number; isLeft?: boolean; isSpread?: boolean }>(
  ({ url, index, isLeft, isSpread }, ref) => {
    return (
      <div className="bg-white h-full w-full overflow-hidden" ref={ref} data-density="hard">
        <div className={`relative h-full w-full flex items-center justify-center bg-white ${isSpread ? (isLeft ? 'border-r border-slate-200' : 'border-l border-slate-200') : ''}`}>
          {isSpread && (
            <div className={`absolute top-0 bottom-0 w-8 pointer-events-none opacity-10 z-10 ${isLeft ? 'right-0 bg-gradient-to-l from-black' : 'left-0 bg-gradient-to-r from-black'}`}></div>
          )}
          
          <img 
            src={url} 
            alt={`Page ${index + 1}`} 
            className="max-h-full max-w-full object-contain p-2 md:p-4"
            loading="lazy"
          />
          
          <div className="absolute bottom-4 px-4 w-full flex justify-between items-center text-[10px] text-slate-300 font-mono tracking-widest uppercase pointer-events-none">
             <span>{index % 2 === 0 ? '' : index + 1}</span>
             <span>{index % 2 === 0 ? index + 1 : ''}</span>
          </div>
        </div>
      </div>
    );
  }
);

export const Flipbook: React.FC<FlipbookProps> = ({ pages, pdfUrl, fileName, meta }) => {
  const bookRef = useRef<any>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSpreadView, setIsSpreadView] = useState(window.innerWidth > 768);
  const [dimensions, setDimensions] = useState({ width: 550, height: 733 });
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const updateDimensions = () => {
      const winWidth = window.innerWidth;
      if (winWidth < 768) {
        const width = isSpreadView ? winWidth * 0.45 : winWidth * 0.85;
        const height = width * 1.4; 
        setDimensions({ width: Math.min(width, 400), height: Math.min(height, 600) });
      } else {
        setDimensions({ width: 550, height: 733 });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, [isSpreadView]);

  const onFlip = useCallback((e: any) => {
    setCurrentPage(e.data);
  }, []);

  const toggleFullscreen = () => {
    const elem = document.documentElement;
    if (!document.fullscreenElement) {
      elem.requestFullscreen().catch(err => console.error(err));
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!pdfUrl) return;
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.download = fileName || 'booklet.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowDownloadMenu(false);
  };

  const handleExportBooklet = async () => {
    setIsExporting(true);
    setShowDownloadMenu(false);
    
    await new Promise(resolve => setTimeout(resolve, 1500));

    const title = escapeHtml(meta?.title || 'My Digital Booklet');
    const author = escapeHtml(meta?.author || 'Unknown Author');
    const safePages = pages
      .map(safeDataImageUrl)
      .filter((page): page is string => page !== null);
    if (safePages.length === 0) {
      setIsExporting(false);
      return;
    }
    const nonce = createCspNonce();
    
    // Standalone HTML optimized for Portrait Mobile view (1 page at a time, no flip backside)
    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; img-src data:; object-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'">
    <meta name="referrer" content="no-referrer">
    <title>${title}</title>
    <style>
        :root { --primary: #6366f1; --bg: #0b0f19; --surface: #1e293b; --text: #f8fafc; }
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; margin: 0; padding: 0; }
        body { font-family: -apple-system, system-ui, sans-serif; background: var(--bg); color: var(--text); height: 100vh; overflow: hidden; display: flex; flex-direction: column; }
        
        header { padding: 12px 16px; background: rgba(15, 23, 42, 0.95); backdrop-filter: blur(20px); z-index: 100; border-bottom: 1px solid rgba(255,255,255,0.05); }
        .title { font-size: 0.9rem; font-weight: 700; color: var(--primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .author { font-size: 0.7rem; color: #94a3b8; }

        .main-viewer { flex: 1; position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center; padding: 10px; }
        
        .page-stage { position: relative; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
        .page-item { position: absolute; inset: 0; display: none; opacity: 0; transform: translateY(10px); transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1); }
        .page-item.active { display: flex; opacity: 1; transform: translateY(0); z-index: 10; align-items: center; justify-content: center; }
        .page-item img { max-width: 100%; max-height: 100%; object-fit: contain; box-shadow: 0 30px 60px -12px rgba(0,0,0,0.5), 0 18px 36px -18px rgba(0,0,0,0.5); border-radius: 6px; }

        .controls-overlay { position: fixed; bottom: 0; left: 0; right: 0; background: linear-gradient(to top, rgba(11,15,25,1) 0%, rgba(11,15,25,0.8) 70%, transparent 100%); padding: 30px 20px 20px; z-index: 100; display: flex; flex-direction: column; align-items: center; gap: 12px; }
        
        .nav-bar { display: flex; align-items: center; justify-content: space-between; width: 100%; max-width: 400px; gap: 15px; }
        .btn-nav { background: var(--surface); border: 1px solid rgba(255,255,255,0.1); color: white; width: 54px; height: 54px; border-radius: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: 0.2s; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); }
        .btn-nav:active { transform: scale(0.92); background: var(--primary); }
        .btn-nav:disabled { opacity: 0.2; cursor: not-allowed; }
        
        .next-btn-main { flex: 1; height: 54px; background: var(--primary); border-radius: 18px; color: white; font-weight: 700; font-size: 1rem; border: none; cursor: pointer; box-shadow: 0 10px 15px -3px rgba(99, 102, 241, 0.3); }

        .progress-indicator { width: 100%; max-width: 400px; height: 6px; background: rgba(255,255,255,0.05); border-radius: 10px; overflow: hidden; margin-top: 5px; }
        .progress-fill { height: 100%; background: var(--primary); width: 0%; transition: width 0.4s ease; border-radius: 10px; }
        
        .page-counter { font-size: 0.75rem; font-weight: 600; color: #64748b; letter-spacing: 0.05em; text-transform: uppercase; }

        .side-tap { position: absolute; top: 0; bottom: 0; width: 25%; z-index: 60; }
        .side-tap.left { left: 0; }
        .side-tap.right { right: 0; }

        @media (min-width: 768px) {
            .page-item img { max-width: 80%; }
        }
    </style>
</head>
<body>
    <header>
        <div class="title">${title}</div>
        <div class="author">${author}</div>
    </header>
    
    <div class="main-viewer">
        <div class="side-tap left" data-action="previous"></div>
        <div class="side-tap right" data-action="next"></div>
        
        <div class="page-stage">
            ${safePages.map((url, i) => `
                <div class="page-item" id="p-${i}">
                    <img src="${url}" alt="Page ${i + 1}">
                </div>
            `).join('')}
        </div>
    </div>

    <div class="controls-overlay">
        <div class="page-counter" id="status">Page 1 of ${safePages.length}</div>
        <div class="progress-indicator">
            <div class="progress-fill" id="prog"></div>
        </div>
        <div class="nav-bar">
            <button class="btn-nav" id="btn-p" data-action="previous">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <button class="next-btn-main" id="btn-next-main" data-action="next">Next Page</button>
            <button class="btn-nav" id="btn-n" data-action="next">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
            </button>
        </div>
    </div>

    <script nonce="${nonce}">
        let idx = 0;
        const total = ${safePages.length};

        function updateUI() {
            document.querySelectorAll('.page-item').forEach((p, i) => {
                p.classList.toggle('active', i === idx);
            });
            document.getElementById('btn-p').disabled = (idx === 0);
            document.getElementById('btn-n').disabled = (idx === total - 1);
            
            const mainNext = document.getElementById('btn-next-main');
            if (idx === total - 1) {
                mainNext.innerText = 'Finished';
                mainNext.style.opacity = '0.5';
            } else {
                mainNext.innerText = 'Next Page';
                mainNext.style.opacity = '1';
            }

            const p = ((idx + 1) / total) * 100;
            document.getElementById('prog').style.width = p + '%';
            document.getElementById('status').innerText = 'Page ' + (idx + 1) + ' of ' + total;
        }

        function next() { if(idx < total - 1) { idx++; updateUI(); } }
        function prev() { if(idx > 0) { idx--; updateUI(); } }

        document.querySelectorAll('[data-action="next"]').forEach((element) => {
            element.addEventListener('click', next);
        });
        document.querySelectorAll('[data-action="previous"]').forEach((element) => {
            element.addEventListener('click', prev);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === ' ') next();
            if (e.key === 'ArrowLeft') prev();
        });

        // Touch gestures
        let startX = 0;
        document.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }, false);
        document.addEventListener('touchend', e => {
            let endX = e.changedTouches[0].clientX;
            if (startX - endX > 50) next();
            if (endX - startX > 50) prev();
        }, false);

        updateUI();
    </script>
</body>
</html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeDownloadName(fileName?.replace(/\.pdf$/i, '') || '', 'booklet')}_booklet_mobile.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIsExporting(false);
  };

  const handleDownloadSummary = () => {
    if (!meta) return;
    const summaryText = `
Title: ${meta.title}
Author: ${meta.author}
Category: ${meta.suggestedCategory}

Summary:
${meta.summary}

Generated by Flipify PDF Booklet
    `.trim();
    
    const blob = new Blob([summaryText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeDownloadName(fileName?.replace(/\.pdf$/i, '') || '', 'booklet')}_summary.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setShowDownloadMenu(false);
  };

  return (
    <div className="flex flex-col items-center w-full max-w-7xl mx-auto py-4 md:py-8 px-2 md:px-4">
      {/* Enhanced Controls Header */}
      <div className="w-full flex flex-wrap justify-between items-center gap-4 mb-6 bg-white p-3 md:p-4 rounded-3xl shadow-sm border border-slate-100">
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Navigation</span>
            <span className="text-sm font-bold text-indigo-600">
              {isSpreadView ? `Pages ${currentPage + 1}-${Math.min(currentPage + 2, pages.length)}` : `Page ${currentPage + 1}`} 
              <span className="text-slate-300 font-normal mx-1">of</span> {pages.length}
            </span>
          </div>
          
          <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-100">
            <button 
              onClick={() => setIsSpreadView(false)}
              className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${!isSpreadView ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <FileText size={16} />
              <span className="hidden sm:inline">Single</span>
            </button>
            <button 
              onClick={() => setIsSpreadView(true)}
              className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${isSpreadView ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <BookOpen size={16} />
              <span className="hidden sm:inline">Spread</span>
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-1 md:gap-2">
          {/* Main Download Button */}
          <div className="relative">
            <button 
              onClick={() => setShowDownloadMenu(!showDownloadMenu)}
              disabled={isExporting}
              className={`p-2 h-10 px-3 md:px-4 rounded-xl transition-all flex items-center gap-2 border shadow-sm ${showDownloadMenu ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'} active:scale-95 disabled:opacity-50`}
            >
              {isExporting ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
              <span className="hidden md:inline text-sm font-bold">
                {isExporting ? 'Exporting...' : 'Get Booklet'}
              </span>
            </button>
            
            {showDownloadMenu && (
              <>
                <div 
                  className="fixed inset-0 z-[60]" 
                  onClick={() => setShowDownloadMenu(false)}
                />
                <div className="absolute right-0 mt-3 w-64 bg-white border border-slate-100 rounded-2xl shadow-2xl py-2 z-[70] animate-in fade-in zoom-in slide-in-from-top-2 duration-200">
                  <div className="px-4 py-2 border-b border-slate-50">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Available Formats</p>
                  </div>
                  
                  <button 
                    onClick={handleExportBooklet}
                    className="w-full text-left px-4 py-4 hover:bg-indigo-50 text-slate-700 transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-indigo-100 p-2 rounded-lg group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        <Share2 size={16} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-bold">Portrait Booklet</span>
                        <span className="text-[10px] text-slate-400">Mobile-first .html</span>
                      </div>
                    </div>
                  </button>

                  <button 
                    onClick={handleDownloadSummary}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 text-slate-700 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 text-violet-500">
                        <Info size={16} />
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">AI Summary</span>
                        <span className="text-[10px] text-slate-400">Content insights .txt</span>
                      </div>
                    </div>
                  </button>

                  <div className="h-px bg-slate-100 my-1 mx-2"></div>

                  <button 
                    onClick={handleDownloadPdf}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 text-slate-500 transition-colors opacity-60"
                  >
                    <div className="flex items-center gap-3 ml-2">
                      <FileText size={14} />
                      <span className="text-xs">Original PDF Source</span>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="w-px h-6 bg-slate-100 mx-1 md:mx-2" />

          <button 
            onClick={() => bookRef.current.pageFlip().flipPrev()}
            className="p-2 hover:bg-slate-50 rounded-xl transition-all text-slate-600 disabled:opacity-20 active:scale-90"
            disabled={currentPage === 0}
          >
            <ChevronLeft size={24} />
          </button>
          <button 
            onClick={() => bookRef.current.pageFlip().flipNext()}
            className="p-2 hover:bg-slate-50 rounded-xl transition-all text-slate-600 disabled:opacity-20 active:scale-90"
            disabled={currentPage >= pages.length - (isSpreadView ? 2 : 1)}
          >
            <ChevronRight size={24} />
          </button>
          <button 
            onClick={toggleFullscreen}
            className="p-2 hover:bg-indigo-50 rounded-xl transition-all text-indigo-600 active:scale-95"
          >
            {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
        </div>
      </div>

      {/* Flipbook Wrapper */}
      <div className="relative w-full flex justify-center items-center py-8 md:py-12 bg-slate-100/30 rounded-[2.5rem] border border-slate-200 overflow-hidden shadow-inner">
        <HTMLFlipBook
          width={dimensions.width}
          height={dimensions.height}
          size="stretch"
          minWidth={300}
          maxWidth={1000}
          minHeight={400}
          maxHeight={1400}
          maxShadowOpacity={0.4}
          showCover={true}
          mobileScrollSupport={true}
          onFlip={onFlip}
          className="book-element"
          ref={bookRef}
          style={{ margin: '0 auto' }}
          startPage={0}
          drawShadow={true}
          flippingTime={1000}
          usePortrait={!isSpreadView}
          startZIndex={0}
          autoSize={true}
          clickEventForward={true}
          useMouseEvents={true}
          swipeDistance={30}
          showPageCorners={true}
          disableFlipByClick={false}
        >
          {pages.map((url, index) => (
            <Page 
              key={index} 
              url={url} 
              index={index} 
              isSpread={isSpreadView} 
              isLeft={index % 2 !== 0} 
            />
          ))}
        </HTMLFlipBook>
      </div>

      <div className="mt-8 flex flex-col items-center gap-4">
        <div className="flex flex-wrap justify-center gap-6">
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></span> Tap Corner to Flip
          </div>
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 animate-pulse"></span> Swipe Gestures
          </div>
        </div>
      </div>
    </div>
  );
};
