import type { DiceTool } from '../../../tools/DiceTool';
import type { DicePreset } from '../../../types/dicePresetTypes';
import type { AdvantageSide, PlotSide } from '../../../types/diceSetTypes';
import { presetSet } from './presetLook';

/** Rolls a saved roll through `diceTool`, as the tray does: a formula as written, designed dice as their own set (its names, colours and rules). */
export function rollSavedRoll(diceTool: Pick<DiceTool, 'rollDice'>, preset: DicePreset, advantageside: AdvantageSide | null = null, plotside: PlotSide | null = null): void {
  const set = presetSet(preset);
  // A side the set has no rule for rolls as it is.
  const advantage = advantageside && (!set || set[advantageside]) ? advantageside : undefined;
  const plot = plotside && (!set || set[plotside]) ? plotside : undefined;
  diceTool.rollDice(preset.formula, undefined, undefined, { ...(set && { set }), ...(advantage && { advantage }), ...(plot && { plot })});
}
