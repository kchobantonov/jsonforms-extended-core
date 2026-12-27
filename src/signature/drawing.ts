import { signatureHeight } from './dimensions.js';
import type { SignaturePen } from './pen.js';

interface Point {
  x: number;
  y: number;
}

/** A fixed backing store preserves the drawing when CSS resizes the surface. */
export function mountSignatureCanvas(
  canvas: HTMLCanvasElement,
  canDraw: () => boolean,
  onInk: (hasInk: boolean) => void,
  pen: SignaturePen,
) {
  let context: CanvasRenderingContext2D | null;
  try {
    context = canvas.getContext('2d');
  } catch {
    context = null;
  }
  if (!context) return undefined;
  const drawing = context;
  drawing.fillStyle = pen.color;
  drawing.strokeStyle = pen.color;
  drawing.lineWidth = (pen.width * canvas.height) / signatureHeight;
  drawing.lineCap = 'round';
  let pointer: number | undefined;
  let last: Point | undefined;
  let end: Point | undefined;

  function point(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return undefined;
    return {
      x: ((event.clientX - bounds.left) * canvas.width) / bounds.width,
      y: ((event.clientY - bounds.top) * canvas.height) / bounds.height,
    };
  }

  function start(event: PointerEvent) {
    if (pointer !== undefined || event.button !== 0 || !canDraw()) return;
    const next = point(event);
    if (!next) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    last = end = next;
    drawing.beginPath();
    drawing.arc(next.x, next.y, drawing.lineWidth / 2, 0, Math.PI * 2);
    drawing.fill();
    onInk(true);
  }

  function move(event: PointerEvent) {
    if (pointer !== event.pointerId || !canDraw()) return;
    const samples = event.getCoalescedEvents?.() ?? [];
    for (const sample of samples.length ? samples : [event]) {
      const next = point(sample);
      if (!next || !last || !end || (next.x === last.x && next.y === last.y))
        continue;
      const midpoint = { x: (last.x + next.x) / 2, y: (last.y + next.y) / 2 };
      drawing.beginPath();
      drawing.moveTo(end.x, end.y);
      drawing.quadraticCurveTo(last.x, last.y, midpoint.x, midpoint.y);
      drawing.stroke();
      end = midpoint;
      last = next;
    }
  }

  function stop() {
    const captured = pointer;
    pointer = undefined;
    last = end = undefined;
    if (captured !== undefined && canvas.hasPointerCapture(captured)) {
      canvas.releasePointerCapture(captured);
    }
  }

  function finish(event: PointerEvent) {
    if (pointer !== event.pointerId) return;
    if (last && end && (last.x !== end.x || last.y !== end.y)) {
      drawing.beginPath();
      drawing.moveTo(end.x, end.y);
      drawing.lineTo(last.x, last.y);
      drawing.stroke();
    }
    stop();
  }

  function lift(event: PointerEvent) {
    move(event);
    finish(event);
  }

  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', finish);
  canvas.addEventListener('lostpointercapture', finish);

  return {
    clear() {
      stop();
      drawing.clearRect(0, 0, canvas.width, canvas.height);
      onInk(false);
    },
    exportImage() {
      if (!pen.background) return canvas.toDataURL('image/png');
      const image = canvas.ownerDocument.createElement('canvas');
      image.width = canvas.width;
      image.height = canvas.height;
      const output = image.getContext('2d');
      if (!output) throw new Error('Cannot composite signature background');
      output.fillStyle = pen.background;
      output.fillRect(0, 0, image.width, image.height);
      output.drawImage(canvas, 0, 0);
      return image.toDataURL('image/png');
    },
    dispose() {
      canvas.removeEventListener('pointerdown', start);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', lift);
      canvas.removeEventListener('pointercancel', finish);
      canvas.removeEventListener('lostpointercapture', finish);
      stop();
    },
  };
}
