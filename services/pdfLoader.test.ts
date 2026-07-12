import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getDocument } = vi.hoisted(() => ({
  getDocument: vi.fn(),
}));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {
    workerSrc: '',
  },
  getDocument,
}));

import { loadPDFPages } from './pdfLoader';

describe('loadPDFPages', () => {
  const renderPage = vi.fn();
  const cleanupPage = vi.fn();
  const getPage = vi.fn();
  const originalCreateElement = document.createElement.bind(document);

  beforeEach(() => {
    vi.restoreAllMocks();
    renderPage.mockReset();
    cleanupPage.mockReset();
    getPage.mockReset();
    getDocument.mockReset();

    vi.spyOn(document, 'createElement').mockImplementation((tagName) => {
      const element = originalCreateElement(tagName);
      if (tagName === 'canvas') {
        vi.spyOn(element as HTMLCanvasElement, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
        vi.spyOn(element as HTMLCanvasElement, 'toDataURL').mockReturnValue('data:image/jpeg;base64,rendered');
      }
      return element;
    });
  });

  it('renders each page, extracts text, and cleans up PDF resources', async () => {
    renderPage.mockReturnValue({ promise: Promise.resolve() });
    getPage.mockImplementation(async (pageNumber: number) => ({
      getViewport: vi.fn().mockReturnValue({ height: pageNumber * 200, width: pageNumber * 100 }),
      render: renderPage,
      getTextContent: vi.fn().mockResolvedValue({
        items: [{ str: `Page ${pageNumber}` }, { str: 'content' }],
      }),
      cleanup: cleanupPage,
    }));
    getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 2,
        getPage,
      }),
    });
    const file = {
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
    } as unknown as File;

    const result = await loadPDFPages(file);

    expect(file.arrayBuffer).toHaveBeenCalledOnce();
    expect(getDocument).toHaveBeenCalledWith({
      data: expect.any(ArrayBuffer),
      useWorkerFetch: true,
      isEvalSupported: false,
    });
    expect(getPage).toHaveBeenCalledTimes(2);
    expect(renderPage).toHaveBeenCalledTimes(2);
    expect(renderPage).toHaveBeenCalledWith(expect.objectContaining({
      canvas: expect.any(HTMLCanvasElement),
      canvasContext: expect.any(Object),
    }));
    expect(cleanupPage).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      pages: [
        'data:image/jpeg;base64,rendered',
        'data:image/jpeg;base64,rendered',
      ],
      textPerPage: ['Page 1 content', 'Page 2 content'],
    });
  });

  it('still extracts text when a canvas context is unavailable', async () => {
    vi.mocked(document.createElement).mockImplementation((tagName) => {
      const element = originalCreateElement(tagName);
      if (tagName === 'canvas') {
        vi.spyOn(element as HTMLCanvasElement, 'getContext').mockReturnValue(null);
      }
      return element;
    });
    getPage.mockResolvedValue({
      getViewport: vi.fn().mockReturnValue({ height: 200, width: 100 }),
      render: renderPage,
      getTextContent: vi.fn().mockResolvedValue({ items: [{ str: 'Text only' }] }),
      cleanup: cleanupPage,
    });
    getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 1,
        getPage,
      }),
    });

    const result = await loadPDFPages({
      arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(4)),
    } as unknown as File);

    expect(renderPage).not.toHaveBeenCalled();
    expect(result).toEqual({
      pages: [],
      textPerPage: ['Text only'],
    });
  });
});
