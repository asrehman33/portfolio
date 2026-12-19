export type PdfPoint = [number, number];
export type ToolName = 'select' | 'text' | 'draw' | 'mask' | 'highlight' | 'box' | 'image';

export interface PdfViewport {
  width: number;
  height: number;
  scale: number;
  convertToPdfPoint(x: number, y: number): PdfPoint;
  convertToViewportPoint(x: number, y: number): PdfPoint;
}

export interface PdfJsPage {
  rotate: number;
  getViewport(options: { scale: number; rotation?: number }): PdfViewport;
  render(options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
    intent?: 'display' | 'print';
  }): { promise: Promise<void>; cancel(): void };
  getTextContent(): Promise<{ items: Array<{ str: string; hasEOL?: boolean }> }>;
}

export interface PdfJsDocument {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfJsPage>;
}

interface PdfJsApi {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(options: { data: Uint8Array }): { promise: Promise<PdfJsDocument> };
}

export type PdfColor = object;
export type PdfRotation = object;
export interface PdfFont {
  widthOfTextAtSize(text: string, size: number): number;
  encodeText(text: string): unknown;
}
export type PdfImage = object;

export interface PdfLibPage {
  setRotation(rotation: PdfRotation): void;
  drawText(text: string, options: {
    x: number;
    y: number;
    size: number;
    font: PdfFont;
    color: PdfColor;
    rotate?: PdfRotation;
    opacity?: number;
  }): void;
  drawImage(image: PdfImage, options: {
    x: number;
    y: number;
    width: number;
    height: number;
    rotate?: PdfRotation;
  }): void;
  drawLine(options: {
    start: PdfPointObject;
    end: PdfPointObject;
    thickness: number;
    color: PdfColor;
    lineCap?: number;
  }): void;
  drawRectangle(options: {
    x: number;
    y: number;
    width: number;
    height: number;
    color?: PdfColor;
    opacity?: number;
    borderColor?: PdfColor;
    borderWidth?: number;
  }): void;
}

interface PdfPointObject {
  x: number;
  y: number;
}

export interface PdfLibDocument {
  copyPages(source: PdfLibDocument, pageIndices: number[]): Promise<PdfLibPage[]>;
  getPages(): PdfLibPage[];
  addPage(pageOrSize?: PdfLibPage | [number, number]): PdfLibPage;
  embedFont(font: string): Promise<PdfFont>;
  embedPng(data: string | Uint8Array): Promise<PdfImage>;
  embedJpg(data: string | Uint8Array): Promise<PdfImage>;
  save(): Promise<Uint8Array>;
}

interface PdfLibApi {
  PDFDocument: {
    load(data: Uint8Array): Promise<PdfLibDocument>;
    create(): Promise<PdfLibDocument>;
  };
  StandardFonts: { Helvetica: string };
  rgb(red: number, green: number, blue: number): PdfColor;
  degrees(angle: number): PdfRotation;
}

export interface ZipArchive {
  file(path: string, data: string | Uint8Array, options?: { base64?: boolean }): ZipArchive;
  generateAsync(options: { type: 'blob' }): Promise<Blob>;
}

interface ZipConstructor {
  new(): ZipArchive;
}

export interface PdfLibraries {
  pdfjs: PdfJsApi;
  pdfLib: PdfLibApi;
  Zip: ZipConstructor;
}

export interface TextAnnotation {
  id: string;
  type: 'text';
  position: PdfPoint;
  rotation: number;
  text: string;
  size: number;
  color: string;
}

export interface DrawingAnnotation {
  id: string;
  type: 'draw';
  points: PdfPoint[];
  rotation: number;
  color: string;
}

export interface ShapeAnnotation {
  id: string;
  type: 'mask' | 'highlight' | 'box';
  start: PdfPoint;
  end: PdfPoint;
  rotation: number;
  color: string;
}

export interface ImageAnnotation {
  id: string;
  type: 'image';
  position: PdfPoint;
  rotation: number;
  width: number;
  height: number;
  dataUrl: string;
  image: HTMLImageElement;
  color: string;
}

export type PdfAnnotation = TextAnnotation | DrawingAnnotation | ShapeAnnotation | ImageAnnotation;

export interface EditablePage {
  id: string;
  sourceDocument: PdfLibDocument;
  sourcePageIndex: number;
  pdfPage: PdfJsPage;
  rotation: number;
  annotations: PdfAnnotation[];
  selectedForExport: boolean;
}

declare global {
  interface Window {
    pdfjsLib?: PdfJsApi;
    PDFLib?: PdfLibApi;
    JSZip?: ZipConstructor;
  }
}
