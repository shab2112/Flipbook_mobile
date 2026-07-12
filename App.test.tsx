import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookletMetadata } from './types';

const {
  analyzeAndTransformPDF,
  analyzeAndTransformVideo,
  loadPDFPages,
} = vi.hoisted(() => ({
  analyzeAndTransformPDF: vi.fn(),
  analyzeAndTransformVideo: vi.fn(),
  loadPDFPages: vi.fn(),
}));

vi.mock('./services/pdfLoader', () => ({ loadPDFPages }));
vi.mock('./services/geminiService', () => ({
  analyzeAndTransformPDF,
  analyzeAndTransformVideo,
}));
vi.mock('./components/PortraitBookletViewer', () => ({
  PortraitBookletViewer: ({ meta }: { meta: BookletMetadata }) => (
    <div>Viewing {meta.title}</div>
  ),
}));

import App from './App';

const meta: BookletMetadata = {
  title: 'Generated Booklet',
  author: 'AI',
  summary: 'Summary',
  suggestedCategory: 'Business',
  recreatedSlides: [
    {
      slideNumber: 1,
      title: 'Overview',
      content: ['Point'],
      keyInsight: 'Insight',
      visualStyle: {
        backgroundColor: '#000000',
        textColor: '#ffffff',
        accentColor: '#6366f1',
        vibe: 'Dark',
      },
    },
  ],
};

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn().mockReturnValue('blob:booklet'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  it('loads and transforms a PDF before showing the booklet', async () => {
    const user = userEvent.setup();
    loadPDFPages.mockResolvedValue({
      pages: ['data:image/jpeg;base64,page'],
      textPerPage: ['Page text'],
    });
    analyzeAndTransformPDF.mockResolvedValue(meta);
    const { container } = render(<App />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['pdf'], 'slides.pdf', { type: 'application/pdf' });

    await user.upload(input, file);

    expect(await screen.findByText('Viewing Generated Booklet')).toBeInTheDocument();
    expect(loadPDFPages).toHaveBeenCalledWith(file);
    expect(analyzeAndTransformPDF).toHaveBeenCalledWith(
      ['data:image/jpeg;base64,page'],
      ['Page text'],
    );
  });

  it('transforms video uploads and resets to the upload screen', async () => {
    const user = userEvent.setup();
    analyzeAndTransformVideo.mockResolvedValue(meta);
    const { container } = render(<App />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;

    await user.upload(input, new File(['video'], 'clip.mp4', { type: 'video/mp4' }));

    expect(await screen.findByText('Viewing Generated Booklet')).toBeInTheDocument();
    expect(analyzeAndTransformVideo).toHaveBeenCalledWith(
      expect.stringMatching(/^data:video\/mp4;base64,/),
      'video/mp4',
    );

    const buttons = screen.getAllByRole('button');
    await user.click(buttons.at(-1)!);
    expect(screen.getByText('Upload PDF or Video')).toBeInTheDocument();
  });

  it('shows processing failures and lets the user try again', async () => {
    const user = userEvent.setup();
    loadPDFPages.mockRejectedValue(new Error('Unreadable PDF'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(<App />);

    await user.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File(['pdf'], 'broken.pdf', { type: 'application/pdf' }),
    );

    expect(await screen.findByText('Processing Error')).toBeInTheDocument();
    expect(screen.getByText('Unreadable PDF')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(screen.getByText('Upload PDF or Video')).toBeInTheDocument();
    consoleError.mockRestore();
  });

  it('rejects unsupported file types', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(<App />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;

    fireEvent.change(input, {
      target: {
        files: [new File(['text'], 'notes.txt', { type: 'text/plain' })],
      },
    });

    expect(await screen.findByText('Unsupported file type. Please upload a PDF or Video.')).toBeInTheDocument();
    expect(analyzeAndTransformPDF).not.toHaveBeenCalled();
    expect(analyzeAndTransformVideo).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('exports the generated portrait booklet as HTML', async () => {
    const user = userEvent.setup();
    analyzeAndTransformVideo.mockResolvedValue(meta);
    const { container } = render(<App />);
    await user.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File(['video'], 'clip.mp4', { type: 'video/mp4' }),
    );
    await screen.findByText('Viewing Generated Booklet');

    await user.click(screen.getByRole('button', { name: /Export HTML/ }));

    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob)));
    const anchorClick = vi.mocked(HTMLAnchorElement.prototype.click);
    expect(anchorClick.mock.instances[0]).toMatchObject({
      download: 'Generated_Booklet_Portrait_Booklet.html',
      href: 'blob:booklet',
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:booklet');
  });
});
