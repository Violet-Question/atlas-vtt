import { beforeEach, describe, expect, it, vi } from 'vitest';

const artwork = vi.hoisted(() => ({
  ready: true,
  plotReady: true,
  redraw: vi.fn(),
  load: vi.fn((): Promise<void> => Promise.resolve()),
}));

vi.mock('../../../src/app/dice3d/dieArtwork', () => ({
  buildTextures: (): unknown => ({ map: null, bumpMap: null, redraw: artwork.redraw }),
  diceArtworkReady: (): boolean => artwork.ready,
  plotArtworkReady: (): boolean => artwork.plotReady,
  loadDiceArtwork: artwork.load,
}));

import { dieAssets } from '../../../src/app/dice3d/dieMesh';

describe('die face repaints', () => {
  beforeEach(() => {
    artwork.redraw.mockClear();
    artwork.load.mockClear();
    artwork.ready = true;
    artwork.plotReady = true;
  });

  it('paints faces once when their artwork is already there', async () => {
    artwork.ready = true;
    dieAssets(8);
    await Promise.resolve();
    expect(artwork.load).not.toHaveBeenCalled();
    expect(artwork.redraw).not.toHaveBeenCalled();
  });

  it('paints faces once more when their artwork arrives after them', async () => {
    artwork.ready = false;
    dieAssets(12);
    await artwork.load.mock.results[0]?.value;
    await Promise.resolve();
    expect(artwork.redraw).toHaveBeenCalledTimes(1);
  });

  it('loads artwork once for a waiting Plot d6', async () => {
    artwork.plotReady = false;
    dieAssets(6, undefined, 'plot');
    await artwork.load.mock.results[0]?.value;
    await Promise.resolve();
    expect(artwork.load).toHaveBeenCalledTimes(1);
    expect(artwork.redraw).toHaveBeenCalledTimes(1);
  });

  it('keeps ordinary d6 and Plot d6 texture assets separate', () => {
    const ordinary = dieAssets(6);
    const plot = dieAssets(6, undefined, 'plot');
    expect(plot).not.toBe(ordinary);
  });

  it('does not wait for Plot artwork when creating an ordinary d6', async () => {
    artwork.ready = true;
    artwork.plotReady = false;
    dieAssets(6);
    await Promise.resolve();
    expect(artwork.load).not.toHaveBeenCalled();
  });
});
