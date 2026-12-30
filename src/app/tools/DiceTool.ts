import type { DiceRollResult } from '../types/diceTypes';
import type { DiceRollOrigin } from '../types/diceRollOrigin';
import { EventEmitter } from '../utils/typedEmitter';
import type { DiceRules } from '../types/diceRulesTypes';
import type { AdvantageSide, DiceSet, PlotSide, RolledWithSet, RollingDice } from '../types/diceSetTypes';
import { rollingRules } from '../gameSystems/diceSets';
import { completeFormula, type CompleteFormula } from './completeFormula';
import { withAdvantage, type AdvantagedFormula } from './diceAdvantage';
import { combinedAdvantageSide, writtenSuffixes } from './writtenAdvantage';
import { getDiceCrit } from './diceCrit';
import { rollFormula } from './diceFormula';
import { dressSetDice } from './diceAppearance';
import type { FormulaError, ParsedFormula } from './parseFormula';
import { emptyTrayMemory, type DiceTrayMemory } from './diceTrayMemory';
import { withPlot } from './customDice';

/** How a roll is made besides its formula. */
export interface RollOptions {
  /** Rolls a bare bonus with this set instead of the collection's (a statblock's template's). */
  set?: DiceSet | undefined;
  /** Rolls with advantage or disadvantage, as the set's rule for that side says. */
  advantage?: AdvantageSide | undefined;
  /** Adds the Plot die to the roll. */
  plot?: PlotSide | undefined;
  /** Gives an explicit matching pool the set’s names and colours; never changes its dice. */
  setAppearance?: boolean | undefined;
}

export interface DiceToolState {
  isTrayOpen: boolean;
  rollHistory: DiceRollResult[];
  quickDice: string[]; // Quick access dice buttons
}

export interface DiceRollInputs {
  random: () => number;
  rollId: () => string;
  roller: () => string;
  onFormulaError: (error: FormulaError) => void;
}

export class DiceTool {
  public state: DiceToolState;
  private eventBus: EventEmitter;
  /** The dice this tool rolls a bare bonus with: its map's dice set. */
  readonly getDiceRules: () => DiceRules | RollingDice;
  /** What the dice tray holds while it is closed. */
  private trayMemory: DiceTrayMemory = emptyTrayMemory();

  /** `getDiceRules` gives the dice a bare bonus rolls with: the collection's dice set. */
  constructor(eventBus: EventEmitter, getDiceRules: () => DiceRules | RollingDice, private readonly inputs: DiceRollInputs) {
    this.eventBus = eventBus;
    this.getDiceRules = getDiceRules;
    this.state = {
      isTrayOpen: false,
      rollHistory: [],
      quickDice: ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']
    };
  }

  public toggleTray(): void {
    this.state.isTrayOpen = !this.state.isTrayOpen;
    this.eventBus.emit('dice-tray-toggled', this.state.isTrayOpen);
  }

  /**
   * Rolls `formula` for `source`. `origin` says which token of which scene the roll was
   * made for; it goes out with the `dice-rolled` event and is kept nowhere. `options` may
   * name a dice set instead of the collection's, ask for a side of advantage, or add Plot.
   */
  public rollDice(formula: string, source?: DiceRollResult['source'], origin?: DiceRollOrigin, options?: RollOptions): DiceRollResult | null {
    const result = this.parseAndRoll(formula, options);
    if (!result) return null;
    if (source) {
      result.source = source;
    }

    // Add to history
    this.state.rollHistory.unshift(result);

    // Keep only last 50 rolls
    if (this.state.rollHistory.length > 50) {
      this.state.rollHistory = this.state.rollHistory.slice(0, 50);
    }

    this.eventBus.emit('dice-rolled', result, origin);

    return result;
  }

  /** Rolls the formula; one without dice (`+3`) is added to the dice of the set. */
  private parseAndRoll(formula: string, options: RollOptions | undefined): DiceRollResult | null {
    const { rules, shown } = rollingWith(this.getDiceRules(), options?.set);
    return rollDiceFormula(formula, rules, this.inputs, shown, options?.advantage, options?.plot, options?.setAppearance);
  }

  /** The dice a roll of `set` (else the collection's) is made with, and their rules: what advantage can do. */
  public rollingDice(set?: DiceSet): RollingDice {
    return rollingRules(rollingWith(this.getDiceRules(), set).rules);
  }

  public clearHistory(): void {
    this.state.rollHistory = [];
    this.eventBus.emit('dice-history-cleared');
  }

  /** Whether a roll of `formula` would be refused, and why, without rolling anything: the tray's check as it is typed. */
  public checkRoll(formula: string, options?: RollOptions): FormulaError | null {
    const { rules } = rollingWith(this.getDiceRules(), options?.set);
    const prepared = prepareDiceRoll(formula, rules, options?.advantage, options?.plot);
    return 'code' in prepared ? prepared : null;
  }

  /** What the dice tray held when it closed. */
  public get tray(): DiceTrayMemory {
    return this.trayMemory;
  }

  public rememberTray(memory: DiceTrayMemory): void {
    this.trayMemory = memory;
  }

  public getQuickDice(): string[] {
    return this.state.quickDice;
  }

  public addQuickDie(die: string): void {
    if (!this.state.quickDice.includes(die)) {
      this.state.quickDice.push(die);
    }
  }

  public removeQuickDie(die: string): void {
    this.state.quickDice = this.state.quickDice.filter(d => d !== die);
  }

  public getState(): DiceToolState {
    return { ...this.state };
  }
}

/**
 * The dice a bare bonus rolls with: `set` where one is given (a statblock's
 * template's), else the collection's. A roll names the set (`shown`) only
 * where it is not the collection's own.
 */
export function rollingWith(
  collection: DiceRules | RollingDice, set: DiceSet | undefined,
): { rules: DiceRules | RollingDice; shown?: RolledWithSet } {
  if (!set) return { rules: collection };
  const own = 'id' in collection && collection.id === set.id;
  return own ? { rules: collection } : { rules: set, shown: { id: set.id, name: set.name } };
}

/** A formula checked against every limit, advantage included, and ready to roll. */
interface PreparedRoll {
  complete: CompleteFormula;
  rolling: RollingDice;
  looks: RollingDice['dice'];
  parsed: ParsedFormula;
  explodeRules: RollingDice;
  helped: AdvantagedFormula | null;
  /** The side the roll is made with: the one the formula writes (`adv`) and the one asked for, which cancel. */
  advantageSide: AdvantageSide | null;
  plotSide: PlotSide | null;
  plotWord: string;
}

/**
 * Checks `formula` (and the requested advantage or Plot die) before any randomness: the roll it makes, or
 * why it is refused. A side the formula writes that changes nothing (no rule for it, none of the set's dice)
 * is refused, so a typed word never does nothing silently; one only asked for rolls the formula as it is, as a click does.
 */
function prepareDiceRoll(formula: string, rules: DiceRules | RollingDice, advantage?: AdvantageSide, plot?: PlotSide): PreparedRoll | FormulaError {
  const rolling = rollingRules(rules);
  const suffixes = writtenSuffixes(formula);
  if (!suffixes.valid) return { ok: false, code: 'syntax' };
  const complete = completeFormula(suffixes.formula, rules);
  if (!complete.ok) return complete;
  const looks = complete.written ? [] : rolling.dice;
  const advantageSide = combinedAdvantageSide(suffixes.advantageSide, advantage);
  const helped = advantageSide ? withAdvantage(complete.parsed, looks, rolling, advantageSide) : null;

  if (helped && 'ok' in helped) return helped;
  if (suffixes.advantageSide && suffixes.advantageSide === advantageSide && !helped) return { ok: false, code: 'advantage' };
  const base = helped && !('ok' in helped) ? helped.formula : complete.parsed;

  const addsPlot = suffixes.plotSide || plot === 'plot';
  const finalFormula = addsPlot ? withPlot(base) : base;

  if ('ok' in finalFormula && !finalFormula.ok) return finalFormula;

  const plotWord = suffixes.plotWord === '' && plot === 'plot' ? 'plot' : suffixes.plotWord;
  return {
    complete,
    rolling,
    looks,
    parsed: finalFormula,
    explodeRules: helped?.explodeRules ?? rolling,
    helped,
    advantageSide,
    plotSide: addsPlot ? 'plot' : null,
    plotWord,
  };
}

/** Why the dice tool refuses to roll `formula` by `rules` with the requested sides, or null where it rolls it. Pure. */
export function diceRollProblem(formula: string, rules: DiceRules | RollingDice, advantage?: AdvantageSide, plot?: PlotSide): FormulaError | null {
  const prepared = prepareDiceRoll(formula, rules, advantage, plot);
  return 'code' in prepared ? prepared : null;
}

/**
 * Rolls a formula by a dice set (or a collection's dice rules), as the dice
 * tool does but without telling anyone: one without dice (`+3`) is added to
 * the set's dice, which take their names and colours, and an empty one rolls
 * them alone. Dice written out roll as written. `advantage`, and a side the
 * formula writes (`1d20+5 adv`), rolls a roll of the set's dice as its rule for
 * that side says. Plot adds a custom die after advantage. A formula it refuses (advantage taking it past a limit too)
 * is reported to `inputs.onFormulaError` and rolls nothing (null). `shown`
 * names the set on the result, where it is not the collection's own.
 */
export function rollDiceFormula(
  formula: string, rules: DiceRules | RollingDice, inputs: DiceRollInputs, shown?: RolledWithSet, advantage?: AdvantageSide, plot?: PlotSide, setAppearance = false,
): DiceRollResult | null {
  const prepared = prepareDiceRoll(formula, rules, advantage, plot);
  if ('code' in prepared) {
    inputs.onFormulaError(prepared);
    return null;
  }

  const { complete, rolling, looks, parsed, explodeRules, helped, advantageSide, plotSide } = prepared;
  const rollLooks = helped ? [...helped.looks, ...(plotSide ? [undefined] : [])] : [...looks, ...(plotSide ? [undefined] : [])];
  const { rolls, modifiers, named, total, linear, } = rollFormula(parsed, inputs.random, explodeRules, rollLooks);
  const plotResult = rolls.find(roll => roll.custom === 'plot')?.outcome

  return {
    id: inputs.rollId(),
    timestamp: Date.now(),
    formula: complete.formula,
    rolls: complete.written && setAppearance ? dressSetDice(rolls, rolling) : rolls,
    modifiers,
    ...(named.length > 0 && { namedModifiers: named }),
    total,
    ...(!linear && { linear: false as const }),
    crit: getDiceCrit(rolls, rolling),
    player: inputs.roller(),
    ...(shown && { diceSet: shown }),
    ...(helped && advantageSide && { advantage: advantageSide }),
    ...(plotResult && {plotResult: plotResult})
  };
}
