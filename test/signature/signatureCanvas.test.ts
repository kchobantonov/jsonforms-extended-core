import { expect, it, vi } from 'vite-plus/test';
import {
  hasDefaultSignatureInk,
  isSignatureImage,
  mountSignatureCanvas,
  resolveSignaturePen,
  signatureCanvasSize,
} from '../../src/signature/index.js';

const png =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const prefix = 'data:image/png;base64,';

it('bounds the draw buffer and accepts only dimensioned PNG images', () => {
  expect(signatureCanvasSize(8192)).toEqual({ width: 4096, height: 120 });
  expect(signatureCanvasSize(0)).toEqual({ width: 640, height: 240 });
  expect(isSignatureImage(png)).toBe(true);
  for (const value of [
    null,
    '',
    prefix,
    png + 'X',
    prefix + '*'.repeat(48),
    prefix + 'A'.repeat(48),
    prefix + 'A'.repeat(2 ** 21),
  ]) {
    expect(isSignatureImage(value)).toBe(false);
  }
  for (const [width, height] of [
    [0, 1],
    [1, 0],
    [1, 4097],
    [4097, 1],
    [4096, 4096],
  ]) {
    const bytes = Buffer.from(png.slice(prefix.length), 'base64');
    bytes.writeUInt32BE(width, 16);
    bytes.writeUInt32BE(height, 20);
    expect(isSignatureImage(prefix + bytes.toString('base64'))).toBe(false);
  }
});

it('uses a themed default pen or keeps the authored pen and paper', () => {
  expect(resolveSignaturePen({})).toEqual({
    color: '#182230',
    width: 3,
    themedInk: true,
    background: undefined,
  });
  expect(
    resolveSignaturePen({
      signaturePenColor: '#ABC',
      signatureBackgroundColor: '#f1e9dc',
      signatureStrokeWidth: 12,
    }),
  ).toEqual({
    color: '#ABC',
    background: '#f1e9dc',
    width: 12,
    themedInk: false,
  });
  for (const width of [0, 13, '1']) {
    expect(
      resolveSignaturePen({
        signatureStrokeWidth: width,
        signaturePenColor: 'red',
      }),
    ).toMatchObject({ width: 3, themedInk: true });
  }
});

it('treats only transparent default ink like a themeable silhouette', () => {
  const pixels = vi.fn();
  const getContext = vi.fn(() => ({
    drawImage: vi.fn(),
    getImageData: pixels,
  }));
  const image = {
    naturalWidth: 2,
    naturalHeight: 1,
    ownerDocument: { createElement: () => ({ getContext }) },
  };
  const detect = () =>
    hasDefaultSignatureInk(image as unknown as HTMLImageElement);
  const blank = [0, 0, 0, 0];
  const ink = [24, 34, 48, 255];
  for (const [data, expected] of [
    [[...blank, ...ink], true],
    [blank, false],
    [ink, false],
    [[255, 34, 48, 255], false],
    [[24, 255, 48, 255], false],
    [[24, 34, 255, 255], false],
  ]) {
    pixels.mockReturnValue({ data });
    expect(detect()).toBe(expected);
  }
  pixels.mockImplementationOnce(() => {
    throw Error('unreadable');
  });
  expect(detect()).toBe(false);
  image.naturalWidth = 0;
  expect(detect()).toBe(false);
});

it('keeps pointer ownership through drawing, exports paper and detaches on disposal', () => {
  const context = {
    lineWidth: 1,
    beginPath: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    moveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    lineTo: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    fillRect: vi.fn(),
  };
  const toDataURL = vi.fn(() => png);
  const createElement = vi.fn(() => ({ getContext: () => context, toDataURL }));
  const capture = vi.fn();
  const release = vi.fn();
  const canvas = Object.assign(new EventTarget(), {
    width: 640,
    height: 240,
    getContext: () => context,
    toDataURL,
    ownerDocument: { createElement },
    setPointerCapture: capture,
    hasPointerCapture: () => true,
    releasePointerCapture: release,
    getBoundingClientRect: () => ({ width: 320, height: 120, left: 0, top: 0 }),
  });
  const send = (type: string, extras = {}) =>
    canvas.dispatchEvent(
      Object.assign(new Event(type), {
        pointerId: 1,
        button: 0,
        clientX: 10,
        clientY: 20,
        ...extras,
      }),
    );
  const onInk = vi.fn();
  let editable = false;
  const drawing = mountSignatureCanvas(
    canvas as unknown as HTMLCanvasElement,
    () => editable,
    onInk,
    resolveSignaturePen({ signatureBackgroundColor: '#f1e9dc' }),
  )!;

  send('pointerdown');
  expect(capture).not.toHaveBeenCalled();
  editable = true;
  send('pointerdown', { button: 1 });
  send('pointerdown');
  send('pointermove', { pointerId: 2, clientX: 80 });
  expect(context.stroke).not.toHaveBeenCalled();
  send('pointermove', {
    getCoalescedEvents: () => [
      { clientX: 15, clientY: 25 },
      { clientX: 25, clientY: 35 },
    ],
  });
  expect(context.quadraticCurveTo).toHaveBeenCalledTimes(2);
  send('pointerup', { clientX: 35, clientY: 45 });
  expect(release).toHaveBeenCalledWith(1);
  expect(onInk).toHaveBeenCalledExactlyOnceWith(true);
  expect(drawing.exportImage()).toBe(png);
  expect(createElement).toHaveBeenCalledExactlyOnceWith('canvas');
  expect(context.fillRect).toHaveBeenCalledWith(0, 0, 640, 240);
  expect(context.drawImage).toHaveBeenCalledWith(canvas, 0, 0);
  drawing.clear();
  expect(onInk.mock.lastCall).toEqual([false]);
  drawing.dispose();
  send('pointerdown');
  expect(capture).toHaveBeenCalledTimes(1);
});
