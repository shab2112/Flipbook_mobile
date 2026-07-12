import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BookletMetadata } from '../types';
import { PortraitBookletViewer } from './PortraitBookletViewer';

const meta: BookletMetadata = {
  title: 'Strategy',
  author: 'Team',
  summary: 'Summary',
  suggestedCategory: 'Business',
  recreatedSlides: [
    {
      slideNumber: 1,
      title: 'First Slide',
      content: ['First point'],
      keyInsight: 'First insight',
      visualStyle: {
        backgroundColor: '#111111',
        textColor: '#ffffff',
        accentColor: '#6366f1',
        vibe: 'Dark',
      },
    },
    {
      slideNumber: 2,
      title: 'Second Slide',
      content: ['Second point'],
      keyInsight: 'Second insight',
      visualStyle: {
        backgroundColor: '#ffffff',
        textColor: '#111111',
        accentColor: '#22c55e',
        vibe: 'Light',
      },
    },
  ],
};

describe('PortraitBookletViewer', () => {
  it('navigates slides, updates progress, and reveals the original source', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <PortraitBookletViewer meta={meta} originalPages={['first.jpg']} />,
    );
    const scroller = container.querySelector('.hide-scrollbar') as HTMLDivElement;
    const scrollTo = vi.fn();
    Object.defineProperties(scroller, {
      clientWidth: { configurable: true, value: 320 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
      scrollTo: { configurable: true, value: scrollTo },
    });

    expect(screen.getByText('First Slide')).toBeInTheDocument();
    expect(screen.getByText('1', { selector: '.text-xl' })).toBeInTheDocument();
    expect(container.querySelector('.animate-shimmer')).toHaveStyle({ width: '50%' });

    const navigationButtons = screen.getAllByRole('button');
    expect(navigationButtons.at(-2)).toBeDisabled();
    await user.click(navigationButtons.at(-1)!);
    expect(scrollTo).toHaveBeenCalledWith({ left: 320, behavior: 'smooth' });

    scroller.scrollLeft = 320;
    fireEvent.scroll(scroller);
    expect(screen.getByText('2', { selector: '.text-xl' })).toBeInTheDocument();
    expect(container.querySelector('.animate-shimmer')).toHaveStyle({ width: '100%' });
    expect(screen.getAllByRole('button').at(-1)).toBeDisabled();

    fireEvent.change(screen.getByRole('slider', { name: 'Seek through slides' }), {
      target: { value: '0' },
    });
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' });

    await user.click(screen.getAllByRole('button')[1]);
    expect(screen.getAllByText('Original Presentation View')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Back to Portrait Mode' })).toHaveLength(2);
    await user.click(screen.getAllByRole('button', { name: 'Back to Portrait Mode' })[0]);
    expect(screen.queryByText('Original Presentation View')).not.toBeInTheDocument();
  });
});
