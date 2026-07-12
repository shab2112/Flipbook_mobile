import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookletMetadata } from '../types';

const { generateContent } = vi.hoisted(() => ({
  generateContent: vi.fn(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
  Type: {
    ARRAY: 'ARRAY',
    NUMBER: 'NUMBER',
    OBJECT: 'OBJECT',
    STRING: 'STRING',
  },
}));

import {
  analyzeAndTransformPDF,
  analyzeAndTransformVideo,
} from './geminiService';

const metadata = (recreatedSlides: BookletMetadata['recreatedSlides']): BookletMetadata => ({
  title: 'Quarterly Review',
  author: 'Finance Team',
  summary: 'Company performance',
  suggestedCategory: 'Business',
  recreatedSlides,
});

const slide = {
  slideNumber: 1,
  title: 'Revenue',
  content: ['Revenue increased'],
  keyInsight: 'Growth remained strong',
  visualStyle: {
    backgroundColor: '#101010',
    textColor: '#f5f5f5',
    accentColor: '#22c55e',
    vibe: 'Corporate',
  },
};

describe('geminiService', () => {
  beforeEach(() => {
    generateContent.mockReset();
  });

  it('sends every PDF page and appends a branding slide using the last style', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify(metadata([slide])),
    });

    const result = await analyzeAndTransformPDF(
      ['data:image/jpeg;base64,page-one', 'data:image/jpeg;base64,page-two'],
      ['First page', 'Second page'],
    );

    expect(generateContent).toHaveBeenCalledOnce();
    const request = generateContent.mock.calls[0][0];
    expect(request.model).toBe('gemini-3-flash-preview');
    expect(request.contents[0].parts).toEqual(expect.arrayContaining([
      { inlineData: { mimeType: 'image/jpeg', data: 'page-one' } },
      { text: '[ORIGINAL_SLIDE_DATA_PAGE_1]: First page' },
      { inlineData: { mimeType: 'image/jpeg', data: 'page-two' } },
      { text: '[ORIGINAL_SLIDE_DATA_PAGE_2]: Second page' },
    ]));
    expect(result.recreatedSlides).toHaveLength(2);
    expect(result.recreatedSlides[1]).toMatchObject({
      slideNumber: 2,
      title: 'Lockwood and Carter',
      visualStyle: {
        backgroundColor: '#101010',
        textColor: '#f5f5f5',
        accentColor: '#22c55e',
        vibe: 'Corporate Branding',
      },
    });
  });

  it('uses default branding colors when a video response has no slides', async () => {
    generateContent.mockResolvedValue({
      text: JSON.stringify(metadata([])),
    });

    const result = await analyzeAndTransformVideo(
      'data:video/mp4;base64,video-data',
      'video/mp4',
    );

    const request = generateContent.mock.calls[0][0];
    expect(request.contents[0].parts[1]).toEqual({
      inlineData: {
        mimeType: 'video/mp4',
        data: 'video-data',
      },
    });
    expect(result.recreatedSlides[0]).toMatchObject({
      slideNumber: 1,
      title: 'Lockwood and Carter',
      visualStyle: {
        backgroundColor: '#0b0f19',
        textColor: '#ffffff',
        accentColor: '#6366f1',
      },
    });
  });

  it('normalizes PDF generation failures', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    generateContent.mockRejectedValue(new Error('provider unavailable'));

    await expect(analyzeAndTransformPDF(['page'], ['text'])).rejects.toThrow(
      'Failed to reconstruct slides.',
    );
    expect(consoleError).toHaveBeenCalledOnce();

    consoleError.mockRestore();
  });

  it('normalizes video generation failures', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    generateContent.mockRejectedValue(new Error('provider unavailable'));

    await expect(analyzeAndTransformVideo('video', 'video/mp4')).rejects.toThrow(
      'Failed to extract information from video.',
    );
    expect(consoleError).toHaveBeenCalledOnce();

    consoleError.mockRestore();
  });
});
