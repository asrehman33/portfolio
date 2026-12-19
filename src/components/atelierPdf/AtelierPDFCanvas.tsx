import React, { PointerEvent, useEffect, useRef, useState } from 'react';
import { cloneAnnotation, pageRotation } from './pdfService';
import {
  EditablePage,
  ImageAnnotation,
  PdfAnnotation,
  PdfPoint,
  PdfViewport,
  ToolName,
} from './types';

interface AtelierPDFCanvasProps {
  page: EditablePage;
  zoom: number;
  tool: ToolName;
  text: string;
  fontSize: number;
  color: string;
  selectedAnnotationId: string | null;
  imageToPlace: ImageAnnotation | null;
  onSelectAnnotation(id: string | null): void;
  onAddAnnotation(annotation: PdfAnnotation): void;
  onChangeAnnotation(annotation: PdfAnnotation): void;
  onStatus(message: string): void;
  onError(message: string): void;
}

interface AnnotationBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

type PointerTask =
  | { mode: 'create'; annotation: PdfAnnotation }
  | {
      mode: 'move' | 'resize';
      original: PdfAnnotation;
      preview: PdfAnnotation;
      start: PdfPoint;
      bounds: AnnotationBounds;
      moved: boolean;
    };

function getScreenPoint(event: PointerEvent<HTMLCanvasElement>): PdfPoint {
  const canvas = event.currentTarget;
  const bounds = canvas.getBoundingClientRect();
  return [
    (event.clientX - bounds.left) * canvas.width / bounds.width,
    (event.clientY - bounds.top) * canvas.height / bounds.height,
  ];
}

function annotationPoints(annotation: PdfAnnotation): PdfPoint[] {
  if (annotation.type === 'draw') return annotation.points;
  if (annotation.type === 'text' || annotation.type === 'image') return [annotation.position];
  return [annotation.start, annotation.end];
}

function getAnnotationBounds(
  annotation: PdfAnnotation,
  viewport: PdfViewport,
  context: CanvasRenderingContext2D,
): AnnotationBounds {
  if (annotation.type === 'text') {
    const [x, y] = viewport.convertToViewportPoint(annotation.position[0], annotation.position[1]);
    context.font = `${annotation.size * viewport.scale}px Helvetica, Arial`;
    const width = context.measureText(annotation.text).width;
    return { left: x, top: y - annotation.size * viewport.scale, right: x + width, bottom: y + annotation.size * viewport.scale * 0.25 };
  }

  if (annotation.type === 'image') {
    const [x, y] = viewport.convertToViewportPoint(...annotation.position);
    return {
      left: x,
      top: y - annotation.height * viewport.scale,
      right: x + annotation.width * viewport.scale,
      bottom: y,
    };
  }

  const screenPoints = annotationPoints(annotation).map((point) => viewport.convertToViewportPoint(...point));
  const xs = screenPoints.map(([x]) => x);
  const ys = screenPoints.map(([, y]) => y);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

function drawAnnotation(
  context: CanvasRenderingContext2D,
  annotation: PdfAnnotation,
  viewport: PdfViewport,
  page: EditablePage,
): void {
  context.save();
  context.fillStyle = annotation.color;
  context.strokeStyle = annotation.color;
  context.lineWidth = Math.max(1, viewport.scale * 2);

  if (annotation.type === 'draw') {
    if (annotation.points.length > 0) {
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      annotation.points.forEach((point, index) => {
        const [x, y] = viewport.convertToViewportPoint(...point);
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.stroke();
    }
  } else if (annotation.type === 'mask' || annotation.type === 'highlight' || annotation.type === 'box') {
    const first = viewport.convertToViewportPoint(...annotation.start);
    const second = viewport.convertToViewportPoint(...annotation.end);
    const x = Math.min(first[0], second[0]);
    const y = Math.min(first[1], second[1]);
    const width = Math.abs(second[0] - first[0]);
    const height = Math.abs(second[1] - first[1]);

    if (annotation.type === 'box') {
      context.strokeRect(x, y, width, height);
    } else {
      if (annotation.type === 'mask') context.fillStyle = '#fff';
      if (annotation.type === 'highlight') context.globalAlpha = 0.4;
      context.fillRect(x, y, width, height);
    }
  } else if (annotation.type === 'text' || annotation.type === 'image') {
    const [x, y] = viewport.convertToViewportPoint(annotation.position[0], annotation.position[1]);
    context.translate(x, y);
    context.rotate((pageRotation(page) - annotation.rotation) * Math.PI / 180);
    if (annotation.type === 'text') {
      context.font = `${annotation.size * viewport.scale}px Helvetica, Arial`;
      context.fillText(annotation.text, 0, 0);
    } else {
      context.drawImage(
        annotation.image,
        0,
        -annotation.height * viewport.scale,
        annotation.width * viewport.scale,
        annotation.height * viewport.scale,
      );
    }
  }

  context.restore();
}

function moveAnnotation(annotation: PdfAnnotation, deltaX: number, deltaY: number): PdfAnnotation {
  const moved = cloneAnnotation(annotation);
  if (moved.type === 'draw') {
    moved.points = moved.points.map(([x, y]) => [x + deltaX, y + deltaY]);
  } else if (moved.type === 'text' || moved.type === 'image') {
    moved.position = [moved.position[0] + deltaX, moved.position[1] + deltaY];
  } else {
    moved.start = [moved.start[0] + deltaX, moved.start[1] + deltaY];
    moved.end = [moved.end[0] + deltaX, moved.end[1] + deltaY];
  }
  return moved;
}

function resizeAnnotation(
  annotation: PdfAnnotation,
  bounds: AnnotationBounds,
  screenPoint: PdfPoint,
  viewport: PdfViewport,
): PdfAnnotation {
  const resized = cloneAnnotation(annotation);
  const width = Math.max(1, bounds.right - bounds.left);
  const height = Math.max(1, bounds.bottom - bounds.top);
  const scale = Math.max(0.1, (screenPoint[0] - bounds.left) / width, (screenPoint[1] - bounds.top) / height);

  if (annotation.type === 'text' && resized.type === 'text') {
    resized.size = Math.max(4, annotation.size * scale);
  } else if (annotation.type === 'image' && resized.type === 'image') {
    resized.width = Math.max(10, annotation.width * scale);
    resized.height = Math.max(10, annotation.height * scale);
  } else if (annotation.type === 'draw' && resized.type === 'draw') {
    resized.points = annotation.points.map((point) => {
      const [x, y] = viewport.convertToViewportPoint(...point);
      return viewport.convertToPdfPoint(
        bounds.left + (x - bounds.left) * scale,
        bounds.top + (y - bounds.top) * scale,
      );
    });
  } else if ((annotation.type === 'mask' || annotation.type === 'highlight' || annotation.type === 'box')
    && (resized.type === 'mask' || resized.type === 'highlight' || resized.type === 'box')) {
    resized.end = viewport.convertToPdfPoint(screenPoint[0], screenPoint[1]);
  }
  return resized;
}

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

const AtelierPDFCanvas: React.FC<AtelierPDFCanvasProps> = ({
  page,
  zoom,
  tool,
  text,
  fontSize,
  color,
  selectedAnnotationId,
  imageToPlace,
  onSelectAnnotation,
  onAddAnnotation,
  onChangeAnnotation,
  onStatus,
  onError,
}) => {
  const pageCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<PdfViewport | null>(null);
  const pointerTaskRef = useRef<PointerTask | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [viewport, setViewport] = useState<PdfViewport | null>(null);
  const [previewAnnotation, setPreviewAnnotation] = useState<PdfAnnotation | null>(null);
  const onErrorRef = useRef(onError);
  const pdfPage = page.pdfPage;
  const rotation = pageRotation(page);
  onErrorRef.current = onError;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    const observer = new ResizeObserver(() => setContainerWidth(stage.clientWidth));
    observer.observe(stage);
    setContainerWidth(stage.clientWidth);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = pageCanvasRef.current;
    if (!canvas || containerWidth <= 0) return undefined;

    const baseViewport = pdfPage.getViewport({ scale: 1, rotation });
    const scale = Math.min(1.8, (containerWidth - 24) / baseViewport.width) * zoom;
    const nextViewport = pdfPage.getViewport({ scale, rotation });
    const context = canvas.getContext('2d');
    if (!context) {
      onErrorRef.current('The browser could not display this PDF page.');
      return undefined;
    }

    canvas.width = Math.ceil(nextViewport.width);
    canvas.height = Math.ceil(nextViewport.height);
    const overlayCanvas = overlayCanvasRef.current;
    if (overlayCanvas) {
      overlayCanvas.width = canvas.width;
      overlayCanvas.height = canvas.height;
    }

    viewportRef.current = nextViewport;
    setViewport(nextViewport);
    const renderTask = pdfPage.render({ canvasContext: context, viewport: nextViewport });
    renderTask.promise.catch((error: unknown) => {
      if (error instanceof Error && error.name !== 'RenderingCancelledException') {
        onErrorRef.current(`Could not render this PDF page: ${error.message}`);
      }
    });

    return () => renderTask.cancel();
  }, [containerWidth, pdfPage, rotation, zoom]);

  useEffect(() => {
    const canvas = overlayCanvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !viewport) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    page.annotations.forEach((annotation) => {
      const current = previewAnnotation?.id === annotation.id ? previewAnnotation : annotation;
      drawAnnotation(context, current, viewport, page);
    });

    if (previewAnnotation && !page.annotations.some((annotation) => annotation.id === previewAnnotation.id)) {
      drawAnnotation(context, previewAnnotation, viewport, page);
    }

    const selected = previewAnnotation?.id === selectedAnnotationId
      ? previewAnnotation
      : page.annotations.find((annotation) => annotation.id === selectedAnnotationId);
    if (selected) {
      const bounds = getAnnotationBounds(selected, viewport, context);
      context.save();
      context.strokeStyle = '#1769e0';
      context.fillStyle = '#1769e0';
      context.setLineDash([5, 4]);
      context.strokeRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
      context.setLineDash([]);
      context.fillRect(bounds.right - 8, bounds.bottom - 8, 16, 16);
      context.restore();
    }
  }, [page, previewAnnotation, selectedAnnotationId, viewport]);

  function getPdfPoint(event: PointerEvent<HTMLCanvasElement>): PdfPoint | null {
    const currentViewport = viewportRef.current;
    if (!currentViewport) return null;
    const [x, y] = getScreenPoint(event);
    return currentViewport.convertToPdfPoint(x, y);
  }

  function handlePointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    const currentViewport = viewportRef.current;
    const overlay = overlayCanvasRef.current;
    if (!currentViewport || !overlay) return;
    const screenPoint = getScreenPoint(event);
    const pdfPoint = currentViewport.convertToPdfPoint(...screenPoint);
    const context = overlay.getContext('2d');
    if (!context) return;

    if (tool === 'select') {
      const selected = page.annotations.find((annotation) => annotation.id === selectedAnnotationId);
      const selectedBounds = selected ? getAnnotationBounds(selected, currentViewport, context) : null;
      const resizeSelected = selectedBounds
        && Math.hypot(screenPoint[0] - selectedBounds.right, screenPoint[1] - selectedBounds.bottom) < 18;
      const hit = resizeSelected
        ? selected
        : [...page.annotations].reverse().find((annotation) => {
            const bounds = getAnnotationBounds(annotation, currentViewport, context);
            return screenPoint[0] >= bounds.left - 5
              && screenPoint[0] <= bounds.right + 5
              && screenPoint[1] >= bounds.top - 5
              && screenPoint[1] <= bounds.bottom + 5;
          });

      if (!hit) {
        onSelectAnnotation(null);
        setPreviewAnnotation(null);
        return;
      }

      onSelectAnnotation(hit.id);
      pointerTaskRef.current = {
        mode: resizeSelected ? 'resize' : 'move',
        original: cloneAnnotation(hit),
        preview: cloneAnnotation(hit),
        start: pdfPoint,
        bounds: getAnnotationBounds(hit, currentViewport, context),
        moved: false,
      };
      setPreviewAnnotation(cloneAnnotation(hit));
      overlay.setPointerCapture(event.pointerId);
      return;
    }

    if (tool === 'text') {
      if (!text.trim()) {
        onStatus('Enter text before clicking on the page.');
        return;
      }
      onAddAnnotation({
        id: createId(),
        type: 'text',
        position: pdfPoint,
        rotation: pageRotation(page),
        text,
        size: fontSize,
        color,
      });
      setPreviewAnnotation(null);
      return;
    }

    if (tool === 'image') {
      if (!imageToPlace) {
        onStatus('Choose an image before clicking on the page.');
        return;
      }
      const width = 150;
      onAddAnnotation({
        ...imageToPlace,
        id: createId(),
        position: pdfPoint,
        rotation: pageRotation(page),
        width,
        height: width * imageToPlace.height / imageToPlace.width,
      });
      return;
    }

    const annotation: PdfAnnotation = tool === 'draw'
      ? { id: createId(), type: 'draw', points: [pdfPoint, pdfPoint], rotation: pageRotation(page), color }
      : {
          id: createId(),
          type: tool,
          start: pdfPoint,
          end: pdfPoint,
          rotation: pageRotation(page),
          color,
        };
    pointerTaskRef.current = { mode: 'create', annotation };
    setPreviewAnnotation(annotation);
    overlay.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLCanvasElement>): void {
    const task = pointerTaskRef.current;
    const currentViewport = viewportRef.current;
    if (!task || !currentViewport) return;

    if (task.mode === 'create') {
      const point = getPdfPoint(event);
      if (!point) return;
      const next = task.annotation.type === 'draw'
        ? { ...task.annotation, points: [...task.annotation.points, point] }
        : task.annotation.type === 'mask' || task.annotation.type === 'highlight' || task.annotation.type === 'box'
          ? { ...task.annotation, end: point }
          : task.annotation;
      task.annotation = next;
      setPreviewAnnotation(next);
      return;
    }

    const screenPoint = getScreenPoint(event);
    const pdfPoint = currentViewport.convertToPdfPoint(...screenPoint);
    const changed = Math.hypot(screenPoint[0] - currentViewport.convertToViewportPoint(...task.start)[0],
      screenPoint[1] - currentViewport.convertToViewportPoint(...task.start)[1]) > 1;
    task.moved = task.moved || changed;

    if (task.mode === 'move') {
      task.preview = moveAnnotation(
        task.original,
        pdfPoint[0] - task.start[0],
        pdfPoint[1] - task.start[1],
      );
      setPreviewAnnotation(task.preview);
    } else {
      task.preview = resizeAnnotation(task.original, task.bounds, screenPoint, currentViewport);
      setPreviewAnnotation(task.preview);
    }
  }

  function handlePointerUp(): void {
    const task = pointerTaskRef.current;
    pointerTaskRef.current = null;
    if (!task) return;

    if (task.mode === 'create') {
      onAddAnnotation(task.annotation);
    } else if (task.moved) {
      onChangeAnnotation(task.preview);
    }
    setPreviewAnnotation(null);
  }

  return (
    <div className="atelier-stage" ref={stageRef}>
      <div className="atelier-page-canvas" style={viewport ? { width: viewport.width, height: viewport.height } : undefined}>
        <canvas ref={pageCanvasRef} aria-label={`PDF page ${page.sourcePageIndex + 1}`} />
        <canvas
          ref={overlayCanvasRef}
          className="atelier-annotation-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="PDF annotation editor"
        />
      </div>
    </div>
  );
};

export default AtelierPDFCanvas;
