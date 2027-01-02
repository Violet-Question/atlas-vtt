import type { AdvantageSide, SharedRollDice } from '../protocol/index.ts';
import { rollingRules } from '../../gameSystems/diceSets';
import { completeFormula } from '../../tools/completeFormula';
import { ruledAdvantageSides, ruledPlotSides, withAdvantage } from '../../tools/diceAdvantage';
import { writtenSuffixes } from '../../tools/writtenSuffix.ts';
import type { DiceRules } from '../../types/diceRulesTypes';
import type { PlotSide, RollingDice } from '../../types/diceSetTypes';
import type { TokenEntity } from '../../types';
import type { DiceSource } from './atlasDice.ts';
import { withPlot } from 'src/app/tools/customDice.ts';

/** The dice a roll by `rules` is made with, as a page needs them to offer advantage (`SharedRollDice`). */
export function sharedRollDice(rules: DiceRules | RollingDice): SharedRollDice {
  const rolling = rollingRules(rules);
  return {
    dice: rolling.dice.map(({ count, sides }) => ({ count, sides })),
    sides: ruledAdvantageSides(rolling),
    plotSides: ruledPlotSides(rolling),
  };
}

/** The map's dice, as a page offers advantage on a roll by them; null while the tab has no dice. */
export function mapRollDice(dice: DiceSource | null): SharedRollDice | null {
  return dice === null ? null : sharedRollDice(dice.rules());
}

/** What a token's own set is read by (`DiceSource.setFor`): the token, its character's statblock, and the library token its asset and art name. */
export const diceKey = (token: TokenEntity): string => JSON.stringify([token.id, token.kind, token.kind === 'character' ? token.statblockPath ?? null : null, token.assetId ?? null, token.imagePath]);

/** The dice of a token's own set (its character's template's), as `PlayerRolls` rolls for it; undefined where it rolls with the map's. */
export function tokenRollDice(dice: DiceSource | null, token: TokenEntity | undefined): SharedRollDice | undefined {
  const set = token === undefined ? undefined : dice?.setFor?.(token);
  return set === undefined ? undefined : sharedRollDice(set);
}

/**
 * The side a player's roll of `formula` is made with by `rules`: the side asked for where the set has
 * a rule for it, the roll holds the set's dice and the rule keeps it within the dice's limits; none
 * otherwise, and the roll is made plain, as a statblock's roll is where its menu offers no side. A side
 * the formula writes (`+4 adv`) is left to the dice tool, which cancels it with the side asked for.
 */
export function playerAdvantageSide(formula: string, rules: DiceRules | RollingDice, asked: AdvantageSide | undefined): AdvantageSide | undefined {
  if (asked === undefined) return undefined;
  const suffixes = writtenSuffixes(formula);
  if (!suffixes.valid) return undefined;
  const complete = completeFormula(suffixes.formula, rules);
  if (!complete.ok) return undefined;
  const helped = withAdvantage(complete.parsed, [], rollingRules(rules), asked);
  return helped !== null && !('ok' in helped) ? asked : undefined;
}

export function playerPlotSide(formula: string, rules: DiceRules | RollingDice, asked: PlotSide | undefined): PlotSide | undefined {
  if (asked === undefined) return undefined;
  const suffixes = writtenSuffixes(formula);
  if (!suffixes.valid) return undefined;
  const complete = completeFormula(suffixes.formula, rules);
  if (!complete.ok) return undefined;
  const helped = withPlot(complete.parsed);
  return 'ok' in helped && helped.ok ? asked : undefined;
}