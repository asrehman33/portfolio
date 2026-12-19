import React, { DragEvent, useEffect, useRef, useState } from 'react';
import './css/AtelierPDF.css';
import AtelierPDFCanvas from './atelierPdf/AtelierPDFCanvas';
import {
  addWatermark,
  buildPdf,
  cloneAnnotation,
  clonePages,
  compressPdfAsImages,
  createBlankPage,
  createImagePages,
  createPagesFromPdf,
  downloadFile,
  exportPagesAsImages,
  exportPagesAsZip,
  extractPdfText,
  loadPdfLibraries,
  pageRotation,
  readImageFile,
} from './atelierPdf/pdfService';
import {
  EditablePage,
  ImageAnnotation,
  PdfAnnotation,
  PdfLibraries,
  ToolName,
} from './atelierPdf/types';

interface PageThumbnailProps {
  page: EditablePage;
  pageNumber: number;
  onError(message: string): void;
}

interface HistorySnapshot {
  pages: EditablePage[];
  pageIndex: number;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

const PageThumbnail: React.FC<PageThumbnailProps> = ({ page, pageNumber, onError }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onErrorRef = useRef(onError);
  const pdfPage = page.pdfPage;
  const rotation = pageRotation(page);
  onErrorRef.current = onError;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const viewport = pdfPage.getViewport({ scale: 0.22, rotation });
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d');
    if (!context) {
      onErrorRef.current('The browser could not render a page thumbnail.');
      return undefined;
    }

    const renderTask = pdfPage.render({ canvasContext: context, viewport });
    renderTask.promise.catch((error: unknown) => {
      if (error instanceof Error && error.name !== 'RenderingCancelledException') {
        onErrorRef.current(`Could not create a thumbnail: ${error.message}`);
      }
    });
    return () => renderTask.cancel();
  }, [pdfPage, rotation]);

  return <canvas ref={canvasRef} className="atelier-thumbnail-canvas" aria-label={`Preview of page ${pageNumber}`} />;
};

const AtelierPDF: React.FC = () => {
  const base = process.env.PUBLIC_URL;
  const [libraries, setLibraries] = useState<PdfLibraries | null>(null);
  const [pages, setPages] = useState<EditablePage[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [tool, setTool] = useState<ToolName>('select');
  const [zoom, setZoom] = useState(1);
  const [text, setText] = useState('');
  const [fontSize, setFontSize] = useState(14);
  const [color, setColor] = useState('#14389c');
  const [watermarkText, setWatermarkText] = useState('');
  const [imageToPlace, setImageToPlace] = useState<ImageAnnotation | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [status, setStatus] = useState('Add PDF files or images to get started.');
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const page = pages[pageIndex];
  const selectedAnnotation = page?.annotations.find((annotation) => annotation.id === selectedAnnotationId);

  useEffect(() => {
    if (!selectedAnnotation) return;
    setColor(selectedAnnotation.color);
    if (selectedAnnotation.type === 'text') {
      setText(selectedAnnotation.text);
      setFontSize(selectedAnnotation.size);
    }
  }, [selectedAnnotation]);

  useEffect(() => {
    let active = true;
    loadPdfLibraries(base).then((loadedLibraries) => {
      if (active) setLibraries(loadedLibraries);
    }).catch((error: unknown) => {
      if (active) setStatus(`Could not load the PDF editor: ${getErrorMessage(error)}`);
    });
    return () => {
      active = false;
    };
  }, [base]);

  function rememberCurrentState(): void {
    setUndoStack((history) => [
      ...history.slice(-49),
      { pages: clonePages(pages), pageIndex },
    ]);
    setRedoStack([]);
  }

  function selectPage(index: number): void {
    setPageIndex(index);
    setSelectedAnnotationId(null);
  }

  function updateCurrentPage(update: (currentPage: EditablePage) => EditablePage): void {
    if (!page) return;
    rememberCurrentState();
    setPages((currentPages) => currentPages.map((currentPage, index) => (
      index === pageIndex ? update(currentPage) : currentPage
    )));
  }

  async function addFiles(files: File[]): Promise<void> {
    if (!libraries) {
      setStatus('The PDF editor is still loading. Please try again in a moment.');
      return;
    }

    const addedPages: EditablePage[] = [];
    for (const file of files) {
      try {
        const filePages = file.type.startsWith('image/')
          ? await createImagePages(await readImageFile(file), libraries)
          : await createPagesFromPdf(new Uint8Array(await file.arrayBuffer()), libraries);
        addedPages.push(...filePages);
        setStatus(`Loaded ${file.name}.`);
      } catch (error: unknown) {
        console.error(error);
        setStatus(`Could not open ${file.name}: ${getErrorMessage(error)}`);
      }
    }

    if (addedPages.length > 0) {
      const firstAddedIndex = pages.length;
      rememberCurrentState();
      setPages((currentPages) => [...currentPages, ...addedPages]);
      if (pages.length === 0) setPageIndex(firstAddedIndex);
    }
  }

  async function handleFileSelection(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const selectedFiles = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    await addFiles(selectedFiles);
  }

  async function handleImageSelection(event: React.ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    try {
      setImageToPlace(await readImageFile(file));
      setTool('image');
      setStatus('Image ready. Click on the PDF page to place it.');
    } catch (error: unknown) {
      console.error(error);
      setStatus(`Could not open the image: ${getErrorMessage(error)}`);
    }
  }

  function addAnnotation(annotation: PdfAnnotation): void {
    if (!page) return;
    updateCurrentPage((currentPage) => ({
      ...currentPage,
      annotations: [...currentPage.annotations, annotation],
    }));
    setSelectedAnnotationId(annotation.id);
    if (tool === 'image') {
      setImageToPlace(null);
      setTool('select');
      setStatus('Image added. Drag it to move or use its corner handle to resize it.');
    }
  }

  function changeAnnotation(annotation: PdfAnnotation): void {
    updateCurrentPage((currentPage) => ({
      ...currentPage,
      annotations: currentPage.annotations.map((item) => item.id === annotation.id ? annotation : item),
    }));
  }

  function togglePageForExport(index: number): void {
    rememberCurrentState();
    setPages((currentPages) => currentPages.map((currentPage, pagePosition) => (
      pagePosition === index
        ? { ...currentPage, selectedForExport: !currentPage.selectedForExport }
        : currentPage
    )));
  }

  function movePage(sourceIndex: number, destinationIndex: number): void {
    if (sourceIndex === destinationIndex || !pages[destinationIndex]) return;
    rememberCurrentState();
    const reorderedPages = [...pages];
    const [movedPage] = reorderedPages.splice(sourceIndex, 1);
    if (!movedPage) return;
    reorderedPages.splice(destinationIndex, 0, movedPage);
    setPages(reorderedPages);
    selectPage(destinationIndex);
  }

  function handlePageDrop(event: DragEvent<HTMLLIElement>, destinationIndex: number): void {
    event.preventDefault();
    const draggedPage = event.dataTransfer.getData('text/plain');
    if (!draggedPage) return;
    const sourceIndex = Number(draggedPage);
    if (Number.isInteger(sourceIndex)) movePage(sourceIndex, destinationIndex);
  }

  function rotateCurrentPage(): void {
    updateCurrentPage((currentPage) => ({ ...currentPage, rotation: (currentPage.rotation + 90) % 360 }));
  }

  function deleteCurrentPage(): void {
    if (!page) return;
    rememberCurrentState();
    const remainingPages = pages.filter((_, index) => index !== pageIndex);
    setPages(remainingPages);
    setPageIndex(Math.max(0, Math.min(pageIndex, remainingPages.length - 1)));
    setSelectedAnnotationId(null);
    setStatus(remainingPages.length ? 'Page deleted.' : 'All pages were removed.');
  }

  async function addBlankPage(): Promise<void> {
    if (!libraries) {
      setStatus('The PDF editor is still loading. Please try again in a moment.');
      return;
    }
    try {
      const blankPage = await createBlankPage(libraries);
      rememberCurrentState();
      const nextPages = [...pages];
      nextPages.splice(pageIndex + 1, 0, blankPage);
      setPages(nextPages);
      selectPage(pageIndex + 1);
      setStatus('Blank page added.');
    } catch (error: unknown) {
      console.error(error);
      setStatus(`Could not add a blank page: ${getErrorMessage(error)}`);
    }
  }

  function deleteSelectedAnnotation(): void {
    if (!selectedAnnotation || !page) return;
    updateCurrentPage((currentPage) => ({
      ...currentPage,
      annotations: currentPage.annotations.filter((annotation) => annotation.id !== selectedAnnotation.id),
    }));
    setSelectedAnnotationId(null);
    setStatus('Selected item removed.');
  }

  function duplicateSelectedAnnotation(): void {
    if (!selectedAnnotation || !page) return;
    const duplicate = cloneAnnotation(selectedAnnotation);
    if (duplicate.type === 'draw') {
      duplicate.points = duplicate.points.map(([x, y]) => [x + 15, y - 15]);
    } else if (duplicate.type === 'text' || duplicate.type === 'image') {
      duplicate.position = [duplicate.position[0] + 15, duplicate.position[1] - 15];
    } else {
      duplicate.start = [duplicate.start[0] + 15, duplicate.start[1] - 15];
      duplicate.end = [duplicate.end[0] + 15, duplicate.end[1] - 15];
    }
    duplicate.id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    updateCurrentPage((currentPage) => ({
      ...currentPage,
      annotations: [...currentPage.annotations, duplicate],
    }));
    setSelectedAnnotationId(duplicate.id);
  }

  function updateSelectedText(): void {
    if (!selectedAnnotation || selectedAnnotation.type !== 'text') {
      setStatus('Select a text item before updating it.');
      return;
    }
    changeAnnotation({ ...selectedAnnotation, text, size: fontSize, color });
    setStatus('Text updated.');
  }

  function undo(): void {
    const previousState = undoStack[undoStack.length - 1];
    if (!previousState) return;
    setRedoStack((history) => [...history, { pages: clonePages(pages), pageIndex }]);
    setUndoStack((history) => history.slice(0, -1));
    setPages(clonePages(previousState.pages));
    setPageIndex(previousState.pageIndex);
    setSelectedAnnotationId(null);
    setStatus('Last action undone.');
  }

  function redo(): void {
    const nextState = redoStack[redoStack.length - 1];
    if (!nextState) return;
    setUndoStack((history) => [...history, { pages: clonePages(pages), pageIndex }]);
    setRedoStack((history) => history.slice(0, -1));
    setPages(clonePages(nextState.pages));
    setPageIndex(nextState.pageIndex);
    setSelectedAnnotationId(null);
    setStatus('Action restored.');
  }

  async function runDocumentAction(label: string, operation: (loadedLibraries: PdfLibraries) => Promise<void>): Promise<void> {
    if (!libraries) {
      setStatus('The PDF editor is still loading. Please try again in a moment.');
      return;
    }
    if (pages.length === 0) {
      setStatus('Add a PDF or image before using this tool.');
      return;
    }

    setStatus(`${label} in progress…`);
    try {
      await operation(libraries);
    } catch (error: unknown) {
      console.error(error);
      setStatus(`${label} failed: ${getErrorMessage(error)}`);
    }
  }

  async function savePdf(): Promise<void> {
    await runDocumentAction('PDF export', async (loadedLibraries) => {
      downloadFile(await buildPdf(pages, loadedLibraries), 'document.pdf', 'application/pdf');
      setStatus('PDF downloaded.');
    });
  }

  async function extractSelectedPages(): Promise<void> {
    const selectedPages = pages.filter((currentPage) => currentPage.selectedForExport);
    if (selectedPages.length === 0) {
      setStatus('Select at least one page to extract.');
      return;
    }
    await runDocumentAction('Page extraction', async (loadedLibraries) => {
      downloadFile(await buildPdf(selectedPages, loadedLibraries), 'extrait.pdf', 'application/pdf');
      setStatus('Selected pages downloaded.');
    });
  }

  async function addWatermarkToPdf(): Promise<void> {
    if (!watermarkText.trim()) {
      setStatus('Enter the watermark text first.');
      return;
    }
    await runDocumentAction('Watermark', async (loadedLibraries) => {
      const data = await addWatermark(pages, watermarkText.trim(), loadedLibraries);
      downloadFile(data, 'filigrane.pdf', 'application/pdf');
      setStatus('Watermarked PDF downloaded.');
    });
  }

  async function numberPdfPages(): Promise<void> {
    await runDocumentAction('Page numbering', async (loadedLibraries) => {
      const data = await addWatermark(pages, '', loadedLibraries, true);
      downloadFile(data, 'numerote.pdf', 'application/pdf');
      setStatus('Numbered PDF downloaded.');
    });
  }

  async function splitPdf(): Promise<void> {
    await runDocumentAction('Split PDF', async (loadedLibraries) => {
      downloadFile(await exportPagesAsZip(pages, loadedLibraries), 'pages.zip', 'application/zip');
      setStatus('ZIP archive downloaded.');
    });
  }

  async function exportAsImages(): Promise<void> {
    await runDocumentAction('Image export', async (loadedLibraries) => {
      downloadFile(await exportPagesAsImages(pages, loadedLibraries), 'images.zip', 'application/zip');
      setStatus('Images ZIP archive downloaded.');
    });
  }

  async function exportText(): Promise<void> {
    await runDocumentAction('Text extraction', async (loadedLibraries) => {
      const extractedText = await extractPdfText(pages, loadedLibraries);
      if (!extractedText.trim()) {
        setStatus('No text was found. The PDF may contain scanned images.');
        return;
      }
      downloadFile(extractedText, 'texte.txt', 'text/plain;charset=utf-8');
      setStatus('Extracted text downloaded.');
    });
  }

  async function compressPdf(): Promise<void> {
    await runDocumentAction('PDF compression', async (loadedLibraries) => {
      const data = await compressPdfAsImages(pages, loadedLibraries);
      downloadFile(data, 'compresse.pdf', 'application/pdf');
      setStatus(`Compressed PDF downloaded (${Math.round(data.length / 1024)} KB). Text is no longer selectable.`);
    });
  }

  useEffect(() => {
    function handleKeyboardShortcut(event: KeyboardEvent): void {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) return;
      if (!(event.ctrlKey || event.metaKey)) {
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault();
          deleteSelectedAnnotation();
        }
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        undo();
      } else if (key === 'y') {
        event.preventDefault();
        redo();
      } else if (key === 'd') {
        event.preventDefault();
        duplicateSelectedAnnotation();
      }
    }

    window.addEventListener('keydown', handleKeyboardShortcut);
    return () => window.removeEventListener('keydown', handleKeyboardShortcut);
  });

  function handleWorkspaceDrop(event: DragEvent<HTMLElement>): void {
    event.preventDefault();
    const droppedFiles = Array.from(event.dataTransfer.files);
    if (droppedFiles.length > 0) void addFiles(droppedFiles);
  }

  function handleWorkspaceDragOver(event: DragEvent<HTMLElement>): void {
    event.preventDefault();
  }

  return (
    <section
      className="atelier-pdf"
      onDrop={handleWorkspaceDrop}
      onDragOver={handleWorkspaceDragOver}
    >
      <header className="atelier-header">
        <div>
          <h1 className="page-title">Atelier PDF</h1>
          <p>Arrange, annotate and export PDF pages directly in your browser.</p>
        </div>
        <label className="btn btn-primary">
          Add files
          <input
            ref={fileInputRef}
            className="atelier-hidden-input"
            type="file"
            accept=".pdf,image/png,image/jpeg"
            multiple
            onChange={handleFileSelection}
          />
        </label>
      </header>

      <p className="atelier-status" role="status">{status}</p>

      {pages.length > 0 ? (
        <div className="atelier-workspace">
          <aside className="atelier-sidebar" aria-label="PDF pages">
            <h2>Pages ({pages.length})</h2>
            <ol className="atelier-page-list">
              {pages.map((currentPage, index) => (
                <li
                  key={currentPage.id}
                  className={`atelier-page-item ${index === pageIndex ? 'selected' : ''}`}
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData('text/plain', String(index))}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => handlePageDrop(event, index)}
                >
                  <label className="atelier-page-checkbox" aria-label={`Select page ${index + 1} for extraction`}>
                    <input
                      type="checkbox"
                      checked={currentPage.selectedForExport}
                      onChange={() => togglePageForExport(index)}
                    />
                  </label>
                  <button type="button" className="atelier-page-select" onClick={() => selectPage(index)}>
                    <PageThumbnail page={currentPage} pageNumber={index + 1} onError={setStatus} />
                    <span>Page {index + 1}{currentPage.annotations.length ? ' · edited' : ''}</span>
                  </button>
                </li>
              ))}
            </ol>
          </aside>

          <div className="atelier-editor">
            <div className="atelier-toolbar">
              <button type="button" className="btn btn-ghost" onClick={() => movePage(pageIndex, pageIndex - 1)} disabled={pageIndex === 0}>Move up</button>
              <button type="button" className="btn btn-ghost" onClick={() => movePage(pageIndex, pageIndex + 1)} disabled={pageIndex >= pages.length - 1}>Move down</button>
              <button type="button" className="btn btn-ghost" onClick={rotateCurrentPage}>Rotate</button>
              <button type="button" className="btn btn-ghost" onClick={() => void addBlankPage()}>Blank page</button>
              <button type="button" className="btn btn-ghost" onClick={deleteCurrentPage}>Delete page</button>
            </div>

            <div className="atelier-toolbar" aria-label="Annotation tools">
              {([
                ['select', 'Select'],
                ['text', 'Text'],
                ['draw', 'Draw / sign'],
                ['mask', 'White mask'],
                ['highlight', 'Highlight'],
                ['box', 'Frame'],
                ['image', 'Image'],
              ] as Array<[ToolName, string]>).map(([toolName, label]) => (
                <button
                  type="button"
                  key={toolName}
                  className={`btn ${tool === toolName ? 'btn-primary' : 'btn-ghost'}`}
                  aria-pressed={tool === toolName}
                  onClick={() => {
                    setTool(toolName);
                    if (toolName === 'image') imageInputRef.current?.click();
                  }}
                >
                  {label}
                </button>
              ))}
              <input
                ref={imageInputRef}
                className="atelier-hidden-input"
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleImageSelection}
                aria-label="Choose an image to add to the PDF"
              />
            </div>

            <div className="atelier-toolbar">
              <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Text to add" aria-label="Text to add" />
              <select value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} aria-label="Text size">
                {[10, 14, 20, 32].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
              <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label="Annotation color" />
              <button type="button" className="btn btn-ghost" onClick={updateSelectedText} disabled={selectedAnnotation?.type !== 'text'}>Update text</button>
              <button type="button" className="btn btn-ghost" onClick={duplicateSelectedAnnotation} disabled={!selectedAnnotation}>Duplicate item</button>
              <button type="button" className="btn btn-ghost" onClick={deleteSelectedAnnotation} disabled={!selectedAnnotation}>Remove item</button>
              <button type="button" className="btn btn-ghost" onClick={undo} disabled={undoStack.length === 0}>Undo</button>
              <button type="button" className="btn btn-ghost" onClick={redo} disabled={redoStack.length === 0}>Redo</button>
              <button type="button" className="btn btn-ghost" onClick={() => setZoom((currentZoom) => Math.max(0.5, currentZoom * 0.8))}>Zoom −</button>
              <button type="button" className="btn btn-ghost" onClick={() => setZoom((currentZoom) => Math.min(3, currentZoom * 1.25))}>Zoom +</button>
            </div>

            {page && (
              <AtelierPDFCanvas
                page={page}
                zoom={zoom}
                tool={tool}
                text={text}
                fontSize={fontSize}
                color={color}
                selectedAnnotationId={selectedAnnotationId}
                imageToPlace={imageToPlace}
                onSelectAnnotation={setSelectedAnnotationId}
                onAddAnnotation={addAnnotation}
                onChangeAnnotation={changeAnnotation}
                onStatus={setStatus}
                onError={setStatus}
              />
            )}

            <div className="atelier-toolbar atelier-export-toolbar">
              <button type="button" className="btn btn-primary" onClick={() => void savePdf()}>Download PDF</button>
              <button type="button" className="btn btn-ghost" onClick={() => void extractSelectedPages()}>Extract selected pages</button>
              <input value={watermarkText} onChange={(event) => setWatermarkText(event.target.value)} placeholder="Watermark text" aria-label="Watermark text" />
              <button type="button" className="btn btn-ghost" onClick={() => void addWatermarkToPdf()}>Add watermark</button>
              <button type="button" className="btn btn-ghost" onClick={() => void numberPdfPages()}>Number pages</button>
              <button type="button" className="btn btn-ghost" onClick={() => void splitPdf()}>Split to ZIP</button>
              <button type="button" className="btn btn-ghost" onClick={() => void exportAsImages()}>Export images</button>
              <button type="button" className="btn btn-ghost" onClick={() => void exportText()}>Extract text</button>
              <button type="button" className="btn btn-ghost" onClick={() => void compressPdf()}>Compress PDF</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="atelier-empty">
          <p>Drop PDF files or images here, or use “Add files”.</p>
          <p>Your files are processed locally in your browser.</p>
        </div>
      )}
    </section>
  );
};

export default AtelierPDF;
