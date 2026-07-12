
import { BookletMetadata } from '../types';

export async function analyzeAndTransformPDF(
  pages: string[],
  textPerPage: string[],
  accessToken: string,
): Promise<BookletMetadata> {
  return requestBooklet({
    kind: 'pdf',
    pages: pages.map(extractBase64),
    textPerPage,
  }, accessToken);
}

export async function analyzeAndTransformVideo(
  videoBase64: string,
  mimeType: string,
  accessToken: string,
): Promise<BookletMetadata> {
  return requestBooklet({
    kind: 'video',
    video: extractBase64(videoBase64),
    mimeType,
  }, accessToken);
}

async function requestBooklet(payload: object, accessToken: string): Promise<BookletMetadata> {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const body: unknown = await response.json();
  if (!response.ok) {
    const message = isErrorResponse(body) ? body.error : 'Failed to generate booklet.';
    throw new Error(message);
  }

  return body as BookletMetadata;
}

function extractBase64(dataUrl: string): string {
  const separator = dataUrl.indexOf(',');
  if (separator < 0) {
    throw new Error('Invalid file data.');
  }
  return dataUrl.slice(separator + 1);
}

function isErrorResponse(value: unknown): value is { error: string } {
  return Boolean(
    value
    && typeof value === 'object'
    && 'error' in value
    && typeof value.error === 'string',
  );
}
