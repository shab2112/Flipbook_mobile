
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const MAX_PDF_PAGES = 24;

export async function loadPDFPages(file: File): Promise<{ pages: string[], textPerPage: string[] }> {
  const arrayBuffer = await file.arrayBuffer();
  
  const loadingTask = pdfjsLib.getDocument({ 
    data: arrayBuffer,
    useWorkerFetch: true,
    isEvalSupported: false,
  });

  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;
  if (numPages < 1 || numPages > MAX_PDF_PAGES) {
    await pdf.destroy();
    throw new Error(`PDFs must contain between 1 and ${MAX_PDF_PAGES} pages.`);
  }
  const pages: string[] = [];
  const textPerPage: string[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.25 });
    
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (context) {
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      pages.push(canvas.toDataURL('image/jpeg', 0.75));
    }

    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .slice(0, 20_000);
    textPerPage.push(pageText);
    
    page.cleanup();
  }

  await pdf.destroy();
  return { pages, textPerPage };
}
