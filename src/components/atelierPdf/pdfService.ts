import {
  EditablePage,
  ImageAnnotation,
  PdfAnnotation,
  PdfLibraries,
  PdfLibDocument,
  PdfLibPage,
  PdfPoint,
} from './types';

let libraryLoading: Promise<PdfLibraries> | null = null;

function loadScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Unable to load PDF library: ${url}`));
    document.head.appendChild(script);
  });
}

export function loadPdfLibraries(publicUrl: string): Promise<PdfLibraries> {
  if (!libraryLoading) {
    const libraryPath = `${publicUrl.replace(/\/$/, '')}/AtelierPDF/lib`;
    libraryLoading = (async () => {
      await loadScript(`${libraryPath}/pdf.min.js`);
      await loadScript(`${libraryPath}/pdf-lib.min.js`);
      await loadScript(`${libraryPath}/jszip.min.js`);

      if (!window.pdfjsLib || !window.PDFLib || !window.JSZip) {
        throw new Error('The PDF editing libraries did not initialize correctly.');
      }

      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${libraryPath}/pdf.worker.min.js`;
      return { pdfjs: window.pdfjsLib, pdfLib: window.PDFLib, Zip: window.JSZip };
    })().catch((error: unknown) => {
      libraryLoading = null;
      throw error;
    });
  }

  return libraryLoading;
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The selected image could not be opened.'));
    image.src = source;
  });
}

export async function readImageFile(file: File): Promise<ImageAnnotation> {
  const objectUrl = URL.createObjectURL(file);
  let image: HTMLImageElement;
  try {
    image = await loadImage(objectUrl);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  const scale = Math.min(1, 2000 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);

  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser could not prepare the selected image.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL('image/png');
  return {
    id: createId(),
    type: 'image',
    position: [0, 0],
    rotation: 0,
    width: canvas.width,
    height: canvas.height,
    dataUrl,
    image: await loadImage(dataUrl),
    color: '#14389c',
  };
}

export async function createImagePages(
  imageAnnotation: ImageAnnotation,
  libraries: PdfLibraries,
): Promise<EditablePage[]> {
  const document = await libraries.pdfLib.PDFDocument.create();
  const width = imageAnnotation.width * 0.6;
  const height = imageAnnotation.height * 0.6;
  const image = await document.embedPng(imageAnnotation.dataUrl);
  document.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  return createPagesFromPdf(await document.save(), libraries);
}

export async function createPagesFromPdf(
  bytes: Uint8Array,
  libraries: PdfLibraries,
): Promise<EditablePage[]> {
  const pdfJsDocument = await libraries.pdfjs.getDocument({ data: bytes.slice() }).promise;
  const pdfLibDocument = await libraries.pdfLib.PDFDocument.load(bytes);
  const pages: EditablePage[] = [];

  for (let index = 0; index < pdfJsDocument.numPages; index += 1) {
    pages.push({
      id: createId(),
      sourceDocument: pdfLibDocument,
      sourcePageIndex: index,
      pdfPage: await pdfJsDocument.getPage(index + 1),
      rotation: 0,
      annotations: [],
      selectedForExport: false,
    });
  }

  return pages;
}

export async function createBlankPage(libraries: PdfLibraries): Promise<EditablePage> {
  const document = await libraries.pdfLib.PDFDocument.create();
  document.addPage([595, 842]);
  const pages = await createPagesFromPdf(await document.save(), libraries);
  const page = pages[0];
  if (!page) throw new Error('A blank page could not be created.');
  return page;
}

export function cloneAnnotation(annotation: PdfAnnotation): PdfAnnotation {
  if (annotation.type === 'draw') {
    return { ...annotation, points: annotation.points.map((point) => [...point] as PdfPoint) };
  }
  if (annotation.type === 'text' || annotation.type === 'image') {
    return { ...annotation, position: [...annotation.position] as PdfPoint };
  }
  return {
    ...annotation,
    start: [...annotation.start] as PdfPoint,
    end: [...annotation.end] as PdfPoint,
  };
}

export function clonePages(pages: EditablePage[]): EditablePage[] {
  return pages.map((page) => ({
    ...page,
    annotations: page.annotations.map(cloneAnnotation),
  }));
}

function parseHexColor(hex: string, libraries: PdfLibraries) {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  return libraries.pdfLib.rgb(channels[0], channels[1], channels[2]);
}

export function pageRotation(page: EditablePage): number {
  return (page.pdfPage.rotate + page.rotation) % 360;
}

export async function buildPdf(pages: EditablePage[], libraries: PdfLibraries): Promise<Uint8Array> {
  const output = await libraries.pdfLib.PDFDocument.create();
  const font = await output.embedFont(libraries.pdfLib.StandardFonts.Helvetica);
  const copiedPages = new Map<string, PdfLibPage>();
  const pagesBySource = new Map<PdfLibDocument, EditablePage[]>();

  pages.forEach((page) => {
    const sourcePages = pagesBySource.get(page.sourceDocument) ?? [];
    sourcePages.push(page);
    pagesBySource.set(page.sourceDocument, sourcePages);
  });

  const groupedSources = Array.from(pagesBySource.entries());
  for (let sourceIndex = 0; sourceIndex < groupedSources.length; sourceIndex += 1) {
    const sourceGroup = groupedSources[sourceIndex];
    if (!sourceGroup) continue;
    const [sourceDocument, sourcePages] = sourceGroup;
    const copies = await output.copyPages(
      sourceDocument,
      sourcePages.map((page) => page.sourcePageIndex),
    );
    sourcePages.forEach((page, index) => {
      const copy = copies[index];
      if (copy) copiedPages.set(page.id, copy);
    });
  }

  for (const page of pages) {
    const outputPage = copiedPages.get(page.id);
    if (!outputPage) throw new Error('A page could not be added to the output document.');

    output.addPage(outputPage);
    outputPage.setRotation(libraries.pdfLib.degrees(pageRotation(page)));

    for (const annotation of page.annotations) {
      const color = parseHexColor(annotation.color, libraries);

      if (annotation.type === 'draw') {
        for (let index = 1; index < annotation.points.length; index += 1) {
          const start = annotation.points[index - 1];
          const end = annotation.points[index];
          if (!start || !end) continue;
          outputPage.drawLine({
            start: { x: start[0], y: start[1] },
            end: { x: end[0], y: end[1] },
            thickness: 2,
            color,
            lineCap: 1,
          });
        }
      } else if (annotation.type === 'mask' || annotation.type === 'highlight' || annotation.type === 'box') {
        const x = Math.min(annotation.start[0], annotation.end[0]);
        const y = Math.min(annotation.start[1], annotation.end[1]);
        const width = Math.abs(annotation.end[0] - annotation.start[0]);
        const height = Math.abs(annotation.end[1] - annotation.start[1]);

        if (annotation.type === 'mask') {
          outputPage.drawRectangle({ x, y, width, height, color: libraries.pdfLib.rgb(1, 1, 1) });
        } else if (annotation.type === 'highlight') {
          outputPage.drawRectangle({ x, y, width, height, color, opacity: 0.4 });
        } else {
          outputPage.drawRectangle({ x, y, width, height, borderColor: color, borderWidth: 2, opacity: 0 });
        }
      } else if (annotation.type === 'text') {
        const supportedText = Array.from(annotation.text).map((character) => {
          try {
            font.encodeText(character);
            return character;
          } catch {
            return '?';
          }
        }).join('');

        outputPage.drawText(supportedText, {
          x: annotation.position[0],
          y: annotation.position[1],
          size: annotation.size,
          font,
          color,
          rotate: libraries.pdfLib.degrees(annotation.rotation),
        });
      } else if (annotation.type === 'image') {
        const image = await output.embedPng(annotation.dataUrl);
        outputPage.drawImage(image, {
          x: annotation.position[0],
          y: annotation.position[1],
          width: annotation.width,
          height: annotation.height,
          rotate: libraries.pdfLib.degrees(annotation.rotation),
        });
      }
    }
  }

  return output.save();
}

export function downloadFile(data: BlobPart, filename: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([data], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function renderPdfPage(
  page: import('./types').PdfJsPage,
  scale: number,
  rotation?: number,
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale, rotation });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The browser could not render a PDF page.');
  await page.render({ canvasContext: context, viewport, intent: 'print' }).promise;
  return canvas;
}

export async function addWatermark(
  pages: EditablePage[],
  text: string,
  libraries: PdfLibraries,
  numbering = false,
): Promise<Uint8Array> {
  const bytes = await buildPdf(pages, libraries);
  const pdfJsDocument = await libraries.pdfjs.getDocument({ data: bytes.slice() }).promise;
  const document = await libraries.pdfLib.PDFDocument.load(bytes);
  const font = await document.embedFont(libraries.pdfLib.StandardFonts.Helvetica);
  const outputPages = document.getPages();

  for (let index = 0; index < outputPages.length; index += 1) {
    const pdfJsPage = await pdfJsDocument.getPage(index + 1);
    const viewport = pdfJsPage.getViewport({ scale: 1 });
    const label = numbering ? `${index + 1} / ${pdfJsDocument.numPages}` : text;
    const size = numbering ? 11 : Math.min(72, viewport.width * 0.8 / font.widthOfTextAtSize(label, 1));
    const width = font.widthOfTextAtSize(label, size);
    const angle = numbering ? 0 : 35;
    const radians = angle * Math.PI / 180;
    const screenX = viewport.width / 2 - width / 2 * Math.cos(radians);
    const screenY = numbering ? viewport.height - 20 : viewport.height / 2 + width / 2 * Math.sin(radians);
    const position = viewport.convertToPdfPoint(screenX, screenY);
    const outputPage = outputPages[index];
    const sourcePage = pages[index];

    if (!outputPage || !sourcePage) continue;
    outputPage.drawText(label, {
      x: position[0],
      y: position[1],
      size,
      font,
      rotate: libraries.pdfLib.degrees(pageRotation(sourcePage) + angle),
      color: libraries.pdfLib.rgb(0.4, 0.4, 0.4),
      opacity: numbering ? 1 : 0.3,
    });
  }

  return document.save();
}

export async function exportPagesAsZip(
  pages: EditablePage[],
  libraries: PdfLibraries,
): Promise<Blob> {
  const archive = new libraries.Zip();
  for (let index = 0; index < pages.length; index += 1) {
    const page = pages[index];
    if (!page) continue;
    archive.file(`page-${index + 1}.pdf`, await buildPdf([page], libraries));
  }
  return archive.generateAsync({ type: 'blob' });
}

export async function exportPagesAsImages(
  pages: EditablePage[],
  libraries: PdfLibraries,
): Promise<Blob> {
  const archive = new libraries.Zip();
  const bytes = await buildPdf(pages, libraries);
  const document = await libraries.pdfjs.getDocument({ data: bytes }).promise;

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const canvas = await renderPdfPage(await document.getPage(pageNumber), 2);
    archive.file(`page-${pageNumber}.png`, canvas.toDataURL('image/png').split(',')[1] ?? '', { base64: true });
  }

  return archive.generateAsync({ type: 'blob' });
}

export async function extractPdfText(pages: EditablePage[], libraries: PdfLibraries): Promise<string> {
  const bytes = await buildPdf(pages, libraries);
  const document = await libraries.pdfjs.getDocument({ data: bytes }).promise;
  const extractedText: string[] = [];

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    extractedText.push(content.items.map((item) => item.str + (item.hasEOL ? '\n' : '')).join(''));
  }

  return extractedText.join('\n\n');
}

export async function compressPdfAsImages(
  pages: EditablePage[],
  libraries: PdfLibraries,
): Promise<Uint8Array> {
  const bytes = await buildPdf(pages, libraries);
  const source = await libraries.pdfjs.getDocument({ data: bytes }).promise;
  const output = await libraries.pdfLib.PDFDocument.create();

  for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber += 1) {
    const pdfPage = await source.getPage(pageNumber);
    const viewport = pdfPage.getViewport({ scale: 1 });
    const canvas = await renderPdfPage(pdfPage, 1.4);
    const image = await output.embedJpg(canvas.toDataURL('image/jpeg', 0.65));
    output.addPage([viewport.width, viewport.height]).drawImage(image, {
      x: 0,
      y: 0,
      width: viewport.width,
      height: viewport.height,
    });
  }

  return output.save();
}
