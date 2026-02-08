
export interface PDFPageData {
  url: string;
  index: number;
}

export interface PortraitSlide {
  slideNumber: number;
  title: string;
  content: string[];
  keyInsight: string;
  visualStyle: {
    backgroundColor: string;
    textColor: string;
    accentColor: string;
    vibe: string; // e.g., "dark corporate", "minimalist light", "vibrant creative"
  };
}

export interface BookletMetadata {
  title: string;
  author: string;
  summary: string;
  suggestedCategory: string;
  recreatedSlides: PortraitSlide[];
}

export enum AppState {
  IDLE = 'IDLE',
  LOADING_FILE = 'LOADING_FILE',
  TRANSFORMING = 'TRANSFORMING',
  VIEWING = 'VIEWING',
  ERROR = 'ERROR'
}
