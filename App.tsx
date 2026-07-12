
import React, { useState } from 'react';
import { Upload, RefreshCcw, AlertCircle, Sparkles, BookOpen, Download, Video, File } from 'lucide-react';
import { PortraitBookletViewer } from './components/PortraitBookletViewer';
import { escapeHtml, safeColor, safeDataImageUrl, safeDownloadName } from './services/exportSecurity';
import { loadPDFPages } from './services/pdfLoader';
import { analyzeAndTransformPDF, analyzeAndTransformVideo } from './services/geminiService';
import { AppState, BookletMetadata } from './types';

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const App: React.FC = () => {
  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [meta, setMeta] = useState<BookletMetadata | null>(null);
  const [originalPages, setOriginalPages] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [accessToken, setAccessToken] = useState('');

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setState(AppState.LOADING_FILE);
      setError(null);

      if (!accessToken) {
        throw new Error('Enter the application access token before uploading a file.');
      }

      if (file.type === 'application/pdf') {
        if (file.size > MAX_PDF_BYTES) {
          throw new Error('PDF files must be 20 MB or smaller.');
        }
        const { pages, textPerPage } = await loadPDFPages(file);
        setOriginalPages(pages);
        setState(AppState.TRANSFORMING);
        const transformedData = await analyzeAndTransformPDF(pages, textPerPage, accessToken);
        setMeta(transformedData);
      } else if (VIDEO_MIME_TYPES.has(file.type)) {
        if (file.size > MAX_VIDEO_BYTES) {
          throw new Error('Video files must be 25 MB or smaller.');
        }
        const videoBase64 = await readFileAsBase64(file);
        setOriginalPages([]);
        setState(AppState.TRANSFORMING);
        const transformedData = await analyzeAndTransformVideo(videoBase64, file.type, accessToken);
        setMeta(transformedData);
      } else {
        throw new Error('Unsupported file type. Upload a PDF, MP4, WebM, or QuickTime video.');
      }

      setState(AppState.VIEWING);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Error processing document.');
      setState(AppState.ERROR);
    } finally {
      event.target.value = '';
    }
  };

  const reset = () => {
    setState(AppState.IDLE);
    setMeta(null);
    setOriginalPages([]);
    setError(null);
  };

  const handleDownloadHtml = () => {
    if (!meta) return;

    const title = escapeHtml(meta.title || 'Digital Booklet');
    const author = escapeHtml(meta.author || 'AI Reconstructed');
    const slideCount = meta.recreatedSlides.length;
    
    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; img-src data:; object-src 'none'; script-src 'none'; style-src 'unsafe-inline'">
    <meta name="referrer" content="no-referrer">
    <title>${title}</title>
    <style>
        :root { --bg: #0b0f19; }
        * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; margin: 0; padding: 0; }
        body { font-family: system-ui, sans-serif; background: var(--bg); color: white; height: 100vh; overflow: hidden; display: flex; flex-direction: column; }
        .font-serif { font-family: Georgia, serif; }
        header { padding: 16px 24px; background: rgba(0,0,0,0.5); backdrop-filter: blur(20px); border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center; }
        .header-title { font-size: 1rem; font-weight: 700; color: #818cf8; }
        .viewer { flex: 1; overflow-x: auto; display: flex; scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; scroll-behavior: smooth; }
        .viewer::-webkit-scrollbar { display: none; }
        .slide { min-width: 100%; height: 100%; scroll-snap-align: start; display: flex; align-items: center; justify-content: center; padding: 16px; position: relative; }
        .card { width: 100%; max-width: 380px; height: 100%; max-height: 680px; border-radius: 40px; overflow: hidden; display: flex; flex-direction: column; position: relative; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
        .card-bg { position: absolute; inset: 0; z-index: 1; opacity: 0.15; filter: blur(60px); transform: scale(1.5); pointer-events: none; }
        .card-content { position: relative; z-index: 2; flex: 1; display: flex; flex-direction: column; padding: 32px; overflow-y: auto; }
        .brand-overlay { position: absolute; top: 24px; right: 24px; z-index: 30; width: 60px; height: 60px; display: flex; align-items: center; justify-content: center; background: rgba(0,0,0,0.2); backdrop-filter: blur(8px); border-radius: 16px; border: 1px solid rgba(255,255,255,0.1); }
        .brand-overlay img { width: 85%; height: 85%; object-fit: contain; }
        .slide-num { font-size: 10px; font-weight: 900; padding: 4px 12px; border-radius: 20px; text-transform: uppercase; letter-spacing: 2px; border: 1px solid rgba(255,255,255,0.2); width: fit-content; margin-bottom: 24px; }
        .title { font-size: 24px; font-weight: 700; line-height: 1.2; margin-bottom: 24px; max-width: 80%; }
        .accent-line { height: 4px; width: 48px; border-radius: 2px; margin-bottom: 24px; }
        ul { list-style: none; margin-bottom: 24px; }
        li { display: flex; gap: 16px; margin-bottom: 20px; font-size: 15px; line-height: 1.6; font-weight: 500; opacity: 0.95; }
        .dot { width: 8px; height: 8px; border-radius: 50%; shrink: 0; margin-top: 8px; }
        .insight-box { margin-top: auto; padding: 20px; border-radius: 20px; background: rgba(0,0,0,0.1); border: 1px solid rgba(255,255,255,0.05); backdrop-filter: blur(10px); }
        .insight-label { font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 2px; opacity: 0.6; margin-bottom: 8px; display: block; }
        .insight-text { font-size: 14px; font-style: italic; font-family: Georgia, serif; }
        .footer-nav { padding: 24px; background: rgba(0,0,0,0.4); backdrop-filter: blur(30px); border-top: 1px solid rgba(255,255,255,0.05); }
        .nav-info { text-align: center; font-size: 12px; font-weight: 700; color: #6366f1; }
    </style>
</head>
<body>
    <header>
        <div class="header-title">${title}</div>
        <div style="font-size: 10px; opacity: 0.5;">By ${author}</div>
    </header>
    <div class="viewer" id="viewer">
        ${meta.recreatedSlides.map((slide, i) => `
            <div class="slide">
                <div class="card" style="background-color: ${safeColor(slide.visualStyle.backgroundColor, '#0b0f19')}; color: ${safeColor(slide.visualStyle.textColor, '#ffffff')};">
                    ${safeDataImageUrl(originalPages[i]) ? `<img class="card-bg" src="${safeDataImageUrl(originalPages[i])}" alt="">` : ''}
                    <div class="brand-overlay">
                       <strong>L&amp;C</strong>
                    </div>
                    <div class="card-content">
                        <div class="slide-num" style="color: ${safeColor(slide.visualStyle.accentColor, '#6366f1')}; border-color: ${safeColor(slide.visualStyle.accentColor, '#6366f1')};">Slide ${i + 1}</div>
                        <h2 class="title font-serif">${escapeHtml(slide.title)}</h2>
                        <div class="accent-line" style="background-color: ${safeColor(slide.visualStyle.accentColor, '#6366f1')};"></div>
                        <ul>
                            ${slide.content.map(point => `
                                <li>
                                    <span class="dot" style="background-color: ${safeColor(slide.visualStyle.accentColor, '#6366f1')};"></span>
                                    <p>${escapeHtml(point)}</p>
                                </li>
                            `).join('')}
                        </ul>
                        <div class="insight-box">
                            <span class="insight-label" style="color: ${safeColor(slide.visualStyle.accentColor, '#6366f1')};">Key Insight</span>
                            <p class="insight-text">"${escapeHtml(slide.keyInsight)}"</p>
                        </div>
                    </div>
                </div>
            </div>
        `).join('')}
    </div>
    <div class="footer-nav">
        <div class="nav-info">Swipe to navigate &bull; ${slideCount} slides</div>
    </div>
</body>
</html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeDownloadName(meta.title, 'Digital_Booklet')}_Portrait_Booklet.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-[#0b0f19] text-white flex flex-col font-sans overflow-hidden">
      <nav className="shrink-0 z-50 bg-black/50 backdrop-blur-2xl border-b border-white/5 px-6 py-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-br from-indigo-500 to-violet-600 p-2.5 rounded-2xl shadow-lg shadow-indigo-500/20">
            <BookOpen className="text-white" size={20} />
          </div>
          <span className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 font-serif">
            Flipify <span className="text-indigo-400">Portrait</span>
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {state === AppState.VIEWING && (
            <>
              <button 
                onClick={handleDownloadHtml}
                title="Download as HTML Booklet"
                className="p-2.5 bg-indigo-600/20 hover:bg-indigo-600/40 rounded-full transition-all text-indigo-400 hover:text-indigo-300 border border-indigo-500/20 flex items-center gap-2 px-4"
              >
                <Download size={18} />
                <span className="text-xs font-bold hidden sm:inline">Export HTML</span>
              </button>
              <button onClick={reset} className="p-2.5 bg-white/5 hover:bg-white/10 rounded-full text-slate-400 hover:text-white border border-white/5"><RefreshCcw size={18} /></button>
            </>
          )}
        </div>
      </nav>

      <main className="flex-1 relative overflow-hidden flex flex-col">
        {state === AppState.IDLE && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="space-y-4 max-w-lg">
              <h1 className="text-5xl md:text-6xl font-bold font-serif leading-tight">
                Mobile <span className="italic text-indigo-400">Booklet</span> Reconstructor
              </h1>
              <p className="text-slate-400 leading-relaxed text-lg mx-auto">
                Transform any presentation or video into a 10-slide portrait digital booklet.
              </p>
            </div>

            <div className="w-full max-w-sm text-left space-y-2">
              <label htmlFor="access-token" className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Application access token
              </label>
              <input
                id="access-token"
                type="password"
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                autoComplete="current-password"
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
                placeholder="Required to use the AI service"
              />
              <p className="text-xs text-slate-500">Kept in memory and sent only to this app's server.</p>
            </div>

            <label className={`relative block group w-full max-w-sm ${accessToken ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
              <div className="absolute -inset-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500 rounded-[2.5rem] blur-xl opacity-30 group-hover:opacity-70 transition duration-1000 animate-pulse"></div>
              <div className="relative bg-[#111624] border border-white/10 rounded-[2.5rem] p-10 py-16 transition-all hover:bg-[#161c2e] hover:border-white/20">
                <input
                  type="file"
                  accept=".pdf,video/mp4,video/webm,video/quicktime"
                  onChange={handleFileUpload}
                  disabled={!accessToken}
                  className="hidden"
                />
                <div className="flex flex-col items-center gap-8">
                  <div className="flex gap-4">
                    <div className="bg-indigo-500/10 p-6 rounded-3xl text-indigo-400 group-hover:scale-110 transition-transform duration-500">
                      <File size={32} />
                    </div>
                    <div className="bg-indigo-500/10 p-6 rounded-3xl text-indigo-400 group-hover:scale-110 transition-transform duration-500">
                      <Video size={32} />
                    </div>
                  </div>
                  <div>
                    <p className="text-2xl font-bold">Upload PDF or Video</p>
                    <p className="text-slate-500 text-sm mt-3 font-medium">Automatic AI Portrait Re-formatting</p>
                  </div>
                </div>
              </div>
            </label>
          </div>
        )}

        {(state === AppState.LOADING_FILE || state === AppState.TRANSFORMING) && (
          <div className="flex-1 flex flex-col items-center justify-center gap-10 text-center px-8 bg-black/20">
            <div className="relative">
              <div className="w-32 h-32 border-4 border-indigo-500/10 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-t-indigo-500 rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center"><Sparkles className="text-indigo-400 animate-pulse" size={40} /></div>
            </div>
            <div className="space-y-4">
              <h2 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-500">
                {state === AppState.LOADING_FILE ? "Analyzing File..." : "Generating Booklet..."}
              </h2>
              <p className="text-indigo-400 text-sm font-bold uppercase tracking-widest">Converting to mobile portrait style</p>
            </div>
          </div>
        )}

        {state === AppState.VIEWING && meta && <PortraitBookletViewer meta={meta} originalPages={originalPages} />}

        {state === AppState.ERROR && (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center space-y-8 animate-in zoom-in-95 duration-500">
            <div className="bg-red-500/10 p-8 rounded-full border border-red-500/20"><AlertCircle className="text-red-400" size={56} /></div>
            <div className="space-y-3">
              <h2 className="text-3xl font-bold">Processing Error</h2>
              <p className="text-slate-400 text-sm max-w-sm mx-auto leading-relaxed">{error}</p>
            </div>
            <button onClick={reset} className="bg-indigo-600 px-12 py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-500 transition-all shadow-xl shadow-indigo-600/30">Try Again</button>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
