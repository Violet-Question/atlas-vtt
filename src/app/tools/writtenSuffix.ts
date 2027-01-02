/**
 * Advantage written into a formula: `1d20+5 adv`, `+3 dis`, or the word alone
 * for the set's dice. The word stands last, after a space, as Avrae writes it,
 * and asks for the same side Shift-click and Alt-click do, so the dice set's
 * rule for that side decides what it does (2d20 keep the best, Draw Steel's
 * edge, Call of Cthulhu's bonus die).
 */

import type { AdvantageSide } from '../types/diceSetTypes';

const SIDE_WORDS: Readonly<Record<string, AdvantageSide>> = { adv: 'advantage', dis: 'disadvantage' };

const WRITTEN_SIDE = /(?:^|[ \t]+)(adv|dis)[ \t]*$/i;
const WRITTEN_PLOT = /(?:^|[ \t]+)(plot)[ \t]*$/i;
const WRITTEN_SUFFIX = /(?:^|[ \t]+)(adv|dis|plot)[ \t]*$/i;

export interface WrittenSide {
  /** The formula without the word. */
  formula: string;
  /** The side the word asks for; null where none is written. */
  advantageSide: AdvantageSide | null;
  /** The word as it is written (`adv`, `Dis`); empty where none is. */
  word: string;
}

export interface WrittenPlot {
  readonly formula: string;
  readonly plot: boolean;
  readonly word: string;
}

export interface WrittenSuffixes {
  readonly formula: string;
  readonly advantageSide: AdvantageSide | null;
  readonly plotSide: boolean;
  readonly advantageWord: string;
  readonly plotWord: string;
  readonly valid: boolean;
}

/** `formula` split into the formula it rolls and the side its last word asks for. */
export function writtenSide(formula: string): WrittenSide {
  const word = WRITTEN_SIDE.exec(formula);
  if (!word) return { formula, advantageSide: null, word: '' };
  const written = word[1]!;
  return { formula: formula.slice(0, word.index), advantageSide: SIDE_WORDS[written.toLowerCase()] ?? null, word: written };
}

export function writtenPlot(formula: string): WrittenPlot {
  const word = WRITTEN_PLOT.exec(formula);
  if (!word) return { formula, plot: false, word: '' };
  const written = word[1]!;
  return { formula: formula.slice(0, word.index), plot: true, word: written };
}

/** Splits final advantage/disadvantage and Plot suffixes in either order. */
export function writtenSuffixes(formula: string): WrittenSuffixes {
  let remaining = formula;
  let advantageSide: AdvantageSide | null = null;
  let plotSide = false;
  let advantageWord = '';
  let plotWord = '';
  let valid = true;

  for (let count = 0; count < 3; count++) {
    const word = WRITTEN_SUFFIX.exec(remaining);
    if (!word) break;

    const written = word[1]!.toLowerCase();
    if (written === 'plot') {
      if (plotSide) valid = false;
      plotSide = true;
      plotWord = word[1]!;
    } else {
      if (advantageSide !== null) valid = false;
      advantageSide = SIDE_WORDS[written] ?? null;
      advantageWord = word[1]!;
    }
    remaining = remaining.slice(0, word.index).trimEnd();
  }

  if (!valid) return { formula, advantageSide: null, plotSide: false, advantageWord: '', plotWord: '', valid: false };
  return { formula: remaining, advantageSide, plotSide, advantageWord, plotWord, valid: true };
}

/** `text` changed by `change` before a side written last (`2d20 + 3 adv`), which stays last. */
export function changedBeforeSide(text: string, change: (formula: string) => string): string {
  const suffixes = writtenSuffixes(text);
  if (!suffixes.valid) return change(text);
  const changed = change(suffixes.formula).trimEnd();
  const suffix = [
    ...(suffixes.advantageWord === '' ? [] : [suffixes.advantageWord]),
    ...(suffixes.plotWord === '' ? [] : [suffixes.plotWord]),
  ].join(' ');
  if (changed === '') return suffix;
  return suffix === '' ? changed : `${changed} ${suffix}`;
}

/** The side a roll is made with when the formula writes one and a click or the tray asks for one: opposite sides cancel. */
export function combinedAdvantageSide(writtenAdvantageSide: AdvantageSide | null, askedAdvantageSide: AdvantageSide | null | undefined): AdvantageSide | null {
  if (!writtenAdvantageSide) return askedAdvantageSide ?? null;
  if (!askedAdvantageSide) return writtenAdvantageSide;
  return writtenAdvantageSide === askedAdvantageSide ? writtenAdvantageSide : null;
}
