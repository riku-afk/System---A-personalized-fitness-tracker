import {
  DEFAULT_PHOTO_VIEW,
  MAX_ZOOM,
  clampView,
  fitView,
  minZoom,
  moveBy,
  photoPlacement,
  zoomBy,
  type Photo,
} from './photoFrame';

// The card is 360 wide: 640 tall as a story, 450 as a post, 360 as a square.
const landscape: Photo = { uri: 'l', width: 4000, height: 3000 };
const portrait: Photo = { uri: 'p', width: 3000, height: 4000 };
const tiny: Photo = { uri: 't', width: 90, height: 160 };

describe('photoPlacement', () => {
  it('covers the card and centers a landscape photo on a story', () => {
    const p = photoPlacement(landscape, DEFAULT_PHOTO_VIEW, 'story');
    expect(p.height).toBeCloseTo(640);
    expect(p.width).toBeCloseTo((4000 / 3000) * 640);
    expect(p.top).toBeCloseTo(0);
    expect(p.left).toBeCloseTo((360 - p.width) / 2);
  });

  it('covers the card with a portrait photo on a square', () => {
    const p = photoPlacement(portrait, DEFAULT_PHOTO_VIEW, 'square');
    expect(p.width).toBeCloseTo(360);
    expect(p.height).toBeCloseTo(480);
    expect(p.top).toBeCloseTo(-60);
  });

  it('shows a photo with the same shape as the card exactly', () => {
    expect(photoPlacement(tiny, DEFAULT_PHOTO_VIEW, 'story')).toMatchObject({
      width: 360,
      height: 640,
      left: 0,
      top: 0,
    });
  });
});

describe('zoom', () => {
  it('zooms in and out, never past the limits', () => {
    const once = zoomBy(landscape, DEFAULT_PHOTO_VIEW, 1.25, 'story');
    expect(once.zoom).toBeCloseTo(1.25);
    expect(zoomBy(landscape, once, 100, 'story').zoom).toBe(MAX_ZOOM);
    expect(zoomBy(landscape, DEFAULT_PHOTO_VIEW, 0.0001, 'story').zoom).toBeCloseTo(
      minZoom(landscape, 'story'),
    );
  });

  it('fits the whole photo: the least zoom is where it just fits inside the card', () => {
    // 360 / 4000 across against 640 / 3000 down: the width is what limits it.
    expect(minZoom(landscape, 'story')).toBeCloseTo(360 / 4000 / (640 / 3000));
    const fit = photoPlacement(landscape, fitView(landscape, 'story'), 'story');
    expect(fit.width).toBeCloseTo(360);
    expect(fit.height).toBeLessThan(640);
    expect(fit.left).toBeCloseTo(0);
  });

  it('has nothing to fit when the photo already has the shape of the card', () => {
    expect(minZoom(tiny, 'story')).toBeCloseTo(1);
  });
});

describe('moving', () => {
  it('moves by a part of the card, from pixels on the preview', () => {
    const zoomed = zoomBy(landscape, DEFAULT_PHOTO_VIEW, 2, 'story');
    const moved = moveBy(landscape, zoomed, 34, -64, 340, 'story');
    expect(moved.fx).toBeCloseTo(0.1);
    expect(moved.fy).toBeCloseTo(-64 / (340 * (16 / 9)));
  });

  it('stops at the edge of the photo, so no gap opens up', () => {
    const view = moveBy(landscape, DEFAULT_PHOTO_VIEW, 100000, 100000, 340, 'story');
    const p = photoPlacement(landscape, view, 'story');
    expect(p.left).toBeCloseTo(0);
    expect(p.top).toBeCloseTo(0);
    const other = photoPlacement(
      landscape,
      moveBy(landscape, DEFAULT_PHOTO_VIEW, -100000, 0, 340, 'story'),
      'story',
    );
    expect(other.left + other.width).toBeCloseTo(360);
  });

  it('cannot move up or down when the photo is exactly as tall as the card', () => {
    const view = moveBy(landscape, DEFAULT_PHOTO_VIEW, 0, 500, 340, 'story');
    expect(view.fy).toBe(0);
  });

  it('lets a fitted photo slide inside the card but not out of it', () => {
    const view = moveBy(landscape, fitView(landscape, 'story'), 0, 100000, 340, 'story');
    const p = photoPlacement(landscape, view, 'story');
    expect(p.top).toBeCloseTo(640 - p.height);
  });
});

describe('clampView', () => {
  it('pulls an old view back inside after the shape changes', () => {
    const wide = { zoom: 1, fx: 0.4, fy: 0 };
    const clamped = clampView(landscape, wide, 'square');
    const p = photoPlacement(landscape, clamped, 'square');
    expect(p.left).toBeLessThanOrEqual(0.0001);
    expect(p.left + p.width).toBeGreaterThanOrEqual(359.9999);
  });
});
