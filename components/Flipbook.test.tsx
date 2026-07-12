import React, { useImperativeHandle } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BookletMetadata } from '../types';

const { flipNext, flipPrev } = vi.hoisted(() => ({
  flipNext: vi.fn(),
  flipPrev: vi.fn(),
}));

vi.mock('react-pageflip', () => ({
  default: React.forwardRef(({ children, onFlip }: React.PropsWithChildren<{ onFlip: (event: { data: number }) => void }>, ref) => {
    useImperativeHandle(ref, () => ({
      pageFlip: () => ({ flipNext, flipPrev }),
    }));
    return (
      <div>
        <button onClick={() => onFlip({ data: 1 })}>Simulate flip</button>
        {children}
      </div>
    );
  }),
}));

import { Flipbook } from './Flipbook';

const meta: BookletMetadata = {
  title: 'Annual Report',
  author: 'Analyst',
  summary: 'A useful summary',
  suggestedCategory: 'Reports',
  recreatedSlides: [],
};

describe('Flipbook', () => {
  const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      value: 1024,
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn().mockReturnValue('blob:download'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
  });

  it('renders pages and controls single, spread, and page-flip navigation', async () => {
    const user = userEvent.setup();
    const { container } = render(<Flipbook pages={['one.jpg', 'two.jpg', 'three.jpg']} />);

    expect(screen.getByText(/Pages 1-2/)).toBeInTheDocument();
    expect(screen.getByAltText('Page 1')).toHaveAttribute('src', 'one.jpg');

    await user.click(screen.getByRole('button', { name: /Single/ }));
    expect(screen.getByText(/Page 1/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Spread/ }));

    const nextButton = container.querySelector('.lucide-chevron-right')?.closest('button');
    await user.click(nextButton!);
    expect(flipNext).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: 'Simulate flip' }));
    expect(screen.getByText(/Pages 2-3/)).toBeInTheDocument();
    const previousButton = container.querySelector('.lucide-chevron-left')?.closest('button');
    await user.click(previousButton!);
    expect(flipPrev).toHaveBeenCalledOnce();
  });

  it('downloads the original PDF and generated summary', async () => {
    const user = userEvent.setup();
    render(
      <Flipbook
        pages={['one.jpg']}
        pdfUrl="blob:original"
        fileName="report.pdf"
        meta={meta}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Get Booklet/ }));
    await user.click(screen.getByRole('button', { name: /Original PDF Source/ }));
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(anchorClick.mock.instances[0]).toMatchObject({
      download: 'report.pdf',
      href: 'blob:original',
    });

    await user.click(screen.getByRole('button', { name: /Get Booklet/ }));
    await user.click(screen.getByRole('button', { name: /AI Summary/ }));
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(anchorClick.mock.instances[1]).toMatchObject({
      download: 'report_summary.txt',
      href: 'blob:download',
    });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:download');
  });

  it('exports a mobile booklet after the preparation delay', async () => {
    vi.useFakeTimers();
    render(<Flipbook pages={['one.jpg']} fileName="report.pdf" meta={meta} />);

    fireEvent.click(screen.getByRole('button', { name: /Get Booklet/ }));
    fireEvent.click(screen.getByRole('button', { name: /Portrait Booklet/ }));
    expect(screen.getByText('Exporting...')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });

    expect(anchorClick.mock.instances[0]).toMatchObject({
      download: 'report_booklet_mobile.html',
      href: 'blob:download',
    });
    expect(screen.getByText('Get Booklet')).toBeInTheDocument();
    vi.useRealTimers();
  });
});
