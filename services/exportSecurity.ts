const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

export function safeColor(value: string, fallback: string): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

export function safeDataImageUrl(value: string | undefined): string | null {
  if (!value || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  return value;
}

export function safeDownloadName(value: string, fallback: string): string {
  const normalized = value
    .normalize('NFKC')
    .replace(/[^a-z0-9._-]+/gi, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 100);
  return normalized || fallback;
}

export function createCspNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes));
}
