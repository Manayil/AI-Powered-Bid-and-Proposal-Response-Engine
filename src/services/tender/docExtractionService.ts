import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.js?url';

if (typeof pdfjsLib.GlobalWorkerOptions !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

const ACCEPTED_EXTENSIONS = new Set(['.pdf', '.docx', '.doc']);
const ACCEPTED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
]);

export function validateTenderFile(file: File): string | null {
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
  if (!ACCEPTED_EXTENSIONS.has(ext) && !ACCEPTED_MIME_TYPES.has(file.type)) {
    return `Unsupported file type "${ext}". Please upload PDF, DOCX, or DOC files.`;
  }
  if (file.size > 50 * 1024 * 1024) {
    return `File too large. Maximum allowed size is 50 MB.`;
  }
  if (file.size === 0) {
    return 'File appears to be empty.';
  }
  return null;
}

async function extractPdfText(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const textParts: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const items = content.items as Array<{ str?: string }>;
    textParts.push(items.map((it) => it.str || '').join(' '));
  }

  return textParts.join('\n').trim();
}

async function extractDocxText(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return (result.value || '').trim();
}

export async function extractDocumentText(file: File): Promise<string> {
  const isPdf =
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    return extractPdfText(file);
  }

  const isDocx =
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.name.toLowerCase().endsWith('.docx');

  if (isDocx) {
    return extractDocxText(file);
  }

  // Legacy .doc — best-effort via mammoth (may fail for binary .doc)
  try {
    return await extractDocxText(file);
  } catch {
    throw new Error('Could not extract text from this document. Please convert to PDF or DOCX.');
  }
}
