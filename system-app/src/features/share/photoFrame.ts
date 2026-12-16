import { SHAPE_RATIO, type CardShape } from '@/features/share/cardData';

/**
 * Where the picked photo sits inside the card. The user can move and zoom it, so a photo that is
 * too wide, too tall or too big can be shown the way they want. All pure, so it is tested without
 * any gesture or screen.
 *
 * A view is relative to the card, so it survives changing the shape:
 * - `zoom` 1 means the photo just covers the card (the default). Less than 1 shrinks it until the
 *   whole photo fits inside the card ("fit"). More than 1 zooms in.
 * - `fx` and `fy` are how far the photo is moved, as a part of the card's width and height.
 */

export interface Photo {
  uri: string;
  width: number;
  height: number;
}

export interface PhotoView {
  zoom: number;
  fx: number;
  fy: number;
}

export const DEFAULT_PHOTO_VIEW: PhotoView = { zoom: 1, fx: 0, fy: 0 };
export const MAX_ZOOM = 4;
/** One tap of the zoom buttons. */
export const ZOOM_STEP = 1.25;

/** The card in design units: 360 wide, as tall as the shape says. */
const CARD_WIDTH = 360;
const cardSize = (shape: CardShape) => ({
  width: CARD_WIDTH,
  height: CARD_WIDTH * SHAPE_RATIO[shape],
});

/** Scale that makes the photo cover the whole card, and the one that fits all of it inside. */
function scales(photo: Photo, shape: CardShape) {
  const card = cardSize(shape);
  const across = card.width / photo.width;
  const down = card.height / photo.height;
  return { card, cover: Math.max(across, down), contain: Math.min(across, down) };
}

/** Smallest zoom: the whole photo visible. */
export function minZoom(photo: Photo, shape: CardShape): number {
  const { cover, contain } = scales(photo, shape);
  return contain / cover;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Keeps the zoom in range and the photo from being dragged out of the card. */
export function clampView(photo: Photo, view: PhotoView, shape: CardShape): PhotoView {
  const { card, cover } = scales(photo, shape);
  const zoom = clamp(view.zoom, minZoom(photo, shape), MAX_ZOOM);
  const width = photo.width * cover * zoom;
  const height = photo.height * cover * zoom;
  // How far the photo can move before an edge of it would cross the middle of the card.
  const limitX = Math.abs(width - card.width) / 2 / card.width;
  const limitY = Math.abs(height - card.height) / 2 / card.height;
  return { zoom, fx: clamp(view.fx, -limitX, limitX), fy: clamp(view.fy, -limitY, limitY) };
}

export interface Placement {
  width: number;
  height: number;
  left: number;
  top: number;
}

/** Size and position of the photo inside the card, in design units. */
export function photoPlacement(photo: Photo, view: PhotoView, shape: CardShape): Placement {
  const { card, cover } = scales(photo, shape);
  const v = clampView(photo, view, shape);
  const width = photo.width * cover * v.zoom;
  const height = photo.height * cover * v.zoom;
  return {
    width,
    height,
    left: (card.width - width) / 2 + v.fx * card.width,
    top: (card.height - height) / 2 + v.fy * card.height,
  };
}

/** Zooms by `factor` (1.25 = a quarter closer), keeping the photo inside its limits. */
export function zoomBy(photo: Photo, view: PhotoView, factor: number, shape: CardShape): PhotoView {
  return clampView(photo, { ...view, zoom: view.zoom * factor }, shape);
}

/** Moves by a distance in pixels on a preview that is `previewWidth` wide. */
export function moveBy(
  photo: Photo,
  view: PhotoView,
  dx: number,
  dy: number,
  previewWidth: number,
  shape: CardShape,
): PhotoView {
  const previewHeight = previewWidth * SHAPE_RATIO[shape];
  return clampView(
    photo,
    { ...view, fx: view.fx + dx / previewWidth, fy: view.fy + dy / previewHeight },
    shape,
  );
}

/** Shows the whole photo, centered. */
export function fitView(photo: Photo, shape: CardShape): PhotoView {
  return { zoom: minZoom(photo, shape), fx: 0, fy: 0 };
}
