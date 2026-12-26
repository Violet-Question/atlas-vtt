import { getDomHost } from '../host/dom';
/**
 * The faces of the dice: cut from card stock and lettered in pencil.
 *
 * A computed wood grain used to live here: fractal growth rings in the albedo,
 * the same strokes as grooves in the relief, numerals from `fillText` in gold
 * with a darker rim. It looked expensive and was the only thing on the sheet
 * that came out of a drawing program; next to it every glyph, every card and
 * the title itself is a pencil stroke.
 *
 * Both now come baked (`tools/pencil-die-faces.mjs` in the original project):
 * the numerals as drawings on the same net as everything else, the ground as a
 * cut from the same paper layer that lies under the whole sheet. The only thing
 * computed here is **which numeral goes into which cell**.
 *
 * The images arrive later: until they do, the body shows the bare card tone,
 * and `dieAssets` redraws the faces once they are there.
 */

import * as THREE from 'three';

import CARD_URL from '../assets/dice3d/card.webp?inline';
import PLOT_URL from '../assets/dice3d/plot.webp?inline';
import { CELL, atlasLayout } from './atlasCell';
import type { DiceFont } from './diceLook';
import { dieGeometry, type DieSides } from './dieGeometry';
import { loadImage, loadNumerals, numeralsReady, paintNumeral } from './dieNumerals';
import { paintTensNumeral } from './tensNumerals';
import { activeLook, paintCard, paintWear, stockFor, type ResolvedLook } from './dieSkin';
import { prepareDye } from './dyedCard';
import { FACE_CELL_REACH } from './faceFrame';

let cardStock: HTMLImageElement | null = null;
let cardPending: Promise<void> | null = null;
let plotStock: HTMLImageElement | null = null;
let plotPending: Promise<void> | null = null;

/** Whether faces painted now would have their card stock and the numerals of `font`. */
export function diceArtworkReady(font: DiceFont): boolean {
  return cardStock !== null && numeralsReady(font);
}

export function plotArtworkReady(): boolean {
  return plotStock !== null;
}

/**
 * Fetches the card stock and the numeral sheet of a font, once each, in the
 * background. If it fails the die stays a piece of card without numbers: ugly,
 * but it does not hold up the throw.
 */
export function loadDiceArtwork(font: DiceFont = activeLook().font): Promise<void> {
  cardPending ??= loadImage(CARD_URL)
    .then((card) => {
      cardStock = card;
      prepareDye(card);
    })
    .catch(() => undefined);
  plotPending ??= loadImage(PLOT_URL)
    .then((plot) => {
      plotStock = plot;
    })
    .catch(() => undefined);
  return Promise.all([cardPending, plotPending, loadNumerals(font)]).then(() => undefined);
}

/**
 * Paints the numerals of a body into a drawing atlas. `paint` gets the cell
 * centre in pixels per face and paints ground and numeral; the last cell stays
 * the blank ground for chamfers and corners.
 */
export function drawAtlas(
  sides: DieSides,
  paint: (ctx: CanvasRenderingContext2D, cell: { x: number; y: number; value: number | null }) => void,
): HTMLCanvasElement {
  const { cols, rows } = atlasLayout(sides);
  const canvas = getDomHost().createCanvas();
  canvas.width = cols * CELL;
  canvas.height = rows * CELL;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return canvas;
  const values = dieGeometry(sides).values;
  for (let i = 0; i <= sides; i++) {
    const x = (i % cols) * CELL + CELL / 2;
    const y = Math.floor(i / cols) * CELL + CELL / 2;
    ctx.save();
    paint(ctx, { x, y, value: i < sides ? values[i]! : null });
    ctx.restore();
  }
  return canvas;
}

export interface DieTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  redraw: () => void;
}

/**
 * How a body's faces are numbered: as its own (`plain`), or as a percentile roll's tens die,
 * which reads 10 to 90 and 00 (`tensNumerals.ts`).
 */
export type FaceArtwork = 'plain' | 'tens' | 'plot';

const PLOT_FACE_WIDTH = 160;
const PLOT_FACE_HEIGHT = 160;
const PLOT_SCALE = 0.65;

/** Paints the Plot face for `value` from the six-face horizontal artwork sheet. */
export function paintPlot(ctx: CanvasRenderingContext2D, x: number, y: number, value: number): void {
  if (plotStock === null || value < 1 || value > 6) return;
  const sourceX = (value - 1) * PLOT_FACE_WIDTH;
  const size = CELL * PLOT_SCALE;
  if (plotStock.width < PLOT_FACE_WIDTH * 6 || plotStock.height < PLOT_FACE_HEIGHT) return;
  ctx.drawImage(
    plotStock,
    sourceX,
    0,
    PLOT_FACE_WIDTH,
    PLOT_FACE_HEIGHT,
    x - size / 2,
    y - size / 2,
    size,
    size,
  );
}

/** The numeral of the face standing for `value`, numbered as `numbers` says. */
function paintFace(ctx: CanvasRenderingContext2D, x: number, y: number, sides: DieSides, value: number, artwork: FaceArtwork, font: DiceFont, ink: string | null): void {
  if (artwork === 'tens') paintTensNumeral(ctx, x, y, value, font, ink);
  else if (artwork === 'plot') paintPlot(ctx, x, y, value);
  else paintNumeral(ctx, x, y, sides, value, font, ink);
}

/** The faces of a body as `look` paints them: card, wear and numerals. */
function albedoAtlas(sides: DieSides, look: ResolvedLook, numbers: FaceArtwork): HTMLCanvasElement {
  const stock = stockFor(cardStock, look.body);
  return drawAtlas(sides, (ctx, { x, y, value }) => {
    paintCard(ctx, x, y, sides * 31 + (value ?? 0) * 7 + 5, stock, look.body);
    paintWear(ctx, x, y, value === null, look);
    if (value !== null) paintFace(ctx, x, y, sides, value, numbers, look.font, look.ink);
  });
}

/**
 * The relief of a body: the card's tooth, and the numerals a touch deeper.
 * The tooth is the bare card's whatever the look's colour: a dye does not
 * change the paper's surface, and every colour of a kind shares this relief.
 */
function bumpAtlas(sides: DieSides, look: ResolvedLook, artwork: FaceArtwork): HTMLCanvasElement {
  return drawAtlas(sides, (ctx, { x, y, value }) => {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(x - CELL / 2, y - CELL / 2, CELL, CELL);
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.filter = 'grayscale(1) contrast(2.1)';
    paintCard(ctx, x, y, sides * 31 + (value ?? 0) * 7 + 5, cardStock, null);
    ctx.restore();
    if (value === null) return;
    if (artwork !== 'plot') {
      ctx.save();
      ctx.globalAlpha = 0.7;
      paintFace(ctx, x, y, sides, value, artwork, look.font, null);
      ctx.restore();
    }
  });
}

/**
 * The atlas of a body: one cell per face holding card and numeral. The last
 * cell stays bare card; it carries the chamfers and corners.
 *
 * Plus a relief. It comes from **the same two images**: the paper's grain is
 * the tooth, and where graphite lies it lies *in* the tooth, a touch deeper.
 * Randomised separately, the relief would look like scratches on a photo of
 * paper.
 */
export function buildTextures(sides: DieSides, artwork: FaceArtwork = 'plain'): DieTextures {
  // Read at every redraw, so a new look reaches the faces with `refreshDieArtwork`.
  const textures = {
    map: new THREE.CanvasTexture(albedoAtlas(sides, activeLook(), artwork)),
    bumpMap: new THREE.CanvasTexture(bumpAtlas(sides, activeLook(), artwork)),
  };
  textures.map.colorSpace = THREE.SRGBColorSpace;
  for (const tex of Object.values(textures)) tex.anisotropy = 4;

  return {
    ...textures,
    redraw: (): void => {
      textures.map.image = albedoAtlas(sides, activeLook(), artwork);
      textures.bumpMap.image = bumpAtlas(sides, activeLook(), artwork);
      for (const tex of Object.values(textures)) tex.needsUpdate = true;
    },
  };
}

/**
 * The faces of a body in a colour of its own (a dice set's): only the albedo,
 * since the relief is cut alike whatever the colour, and the body shares its
 * kind's. The font is the active look's, read at every redraw.
 */
export function buildColouredMap(sides: DieSides, look: () => ResolvedLook, numbers: FaceArtwork = 'plain'): { map: THREE.CanvasTexture; redraw: () => void } {
  const map = new THREE.CanvasTexture(albedoAtlas(sides, look(), numbers));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return {
    map,
    redraw: (): void => {
      map.image = albedoAtlas(sides, look(), numbers);
      map.needsUpdate = true;
    },
  };
}
