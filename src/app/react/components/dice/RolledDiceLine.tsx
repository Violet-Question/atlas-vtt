import React from 'react';
import { cn } from '../../../../utils/cn';
import { explodes } from '../../../tools/diceExplosion';
import type { RolledDie } from '../../../tools/diceFormula';
import { plotDieText } from '../../../tools/diceLabels';
import { keptModifiersText } from '../../../tools/namedModifiers';
import type { DiceRollResult } from '../../../types/diceTypes';
import { t } from '../../../i18n';

/** A space a line never breaks at: a die's name stays with its number. */
const KEEP = '\u00a0';

/** A die and the dice its explosion rolled, as one entry of the line. */
interface Chunk {
  text: string;
  dropped: boolean;
}

/** A die's number, `6!` where it exploded. */
const valueAt = (rolls: readonly RolledDie[], index: number): string => `${rolls[index]!.value}${explodes(rolls, index) ? '!' : ''}`;

function chunksOf(rolls: readonly RolledDie[]): Chunk[] {
  const chunks: Chunk[] = [];
  rolls.forEach((roll, i) => {
    if (roll.custom === 'plot') {
      chunks.push({ text: plotDieText(roll), dropped: false });
      return;
    }

    const value = valueAt(rolls, i);
    const last = chunks.at(-1);
    if (roll.exploded && last) {
      last.text += `${KEEP}${roll.negative ? '−' : '+'}${KEEP}${value}`;
      return;
    }
    const signed = roll.negative ? `−${value}` : value;
    chunks.push({ text: roll.name ? `${roll.name}${KEEP}${signed}` : signed, dropped: roll.dropped === true || roll.rerolled === true });
  });
  return chunks;
}

/**
 * Whether a roll's line lists its dice: Plot needs its face and outcome, and
 * dropped dice or advantage changes which rolls contribute to the total.
 */
export function listsDice(result: Pick<DiceRollResult, 'rolls' | 'advantage' | 'linear'>): boolean {
  if (result.linear === false) return false;
  return result.advantage !== undefined || result.rolls.some((roll) => roll.dropped || roll.custom === 'plot');
}

/**
 * A roll's dice as a line: Plot shows its face, modifier, and outcome; the
 * kept dice are bold and dropped dice lighter and in brackets, then modifiers.
 */
export function RolledDiceLine({ result, className }: { result: Pick<DiceRollResult, 'rolls' | 'modifiers' | 'namedModifiers' | 'diceSet'>; className?: string }): React.ReactElement {
  const chunks = chunksOf(result.rolls);
  return (
    <span className={cn('atlas-rolled-dice', className)}>
      {result.diceSet && <span>{`${result.diceSet.name} · `}</span>}
      {chunks.map((chunk, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' · '}
          {chunk.dropped ? (
            // In brackets, never struck: a strike across a 1 reads as a 4.
            <span className="atlas-rolled-dice__die atlas-rolled-dice__die--dropped">
              {`(${chunk.text})`}
              <span className="atlas-rolled-dice__hidden">{` (${t('dice.droppedDie')})`}</span>
            </span>
          ) : (
            <span className="atlas-rolled-dice__die atlas-rolled-dice__die--kept">{chunk.text}</span>
          )}
        </React.Fragment>
      ))}
      {keptModifiersText(result)}
    </span>
  );
}

/** "Advantage" or "Disadvantage" beside a roll made with it. */
export function AdvantageTag({ side, className }: { side: DiceRollResult['advantage']; className?: string }): React.ReactElement | null {
  if (!side) return null;
  return (
    <span className={cn('atlas-roll-advantage', `atlas-roll-advantage--${side}`, className)}>
      {side === 'advantage' ? t('dice.advantage') : t('dice.disadvantage')}
    </span>
  );
}

/** "Opportunity", "Complication", "No Plot Result" beside a roll made with it. */
export function PlotTag({ plotResult, className }: { plotResult: DiceRollResult['plotResult']; className?: string }): React.ReactElement | null {
  if (!plotResult) return null;
  return (
    <span className={cn('atlas-roll-plot', `atlas-roll-plot--${plotResult}`, className)}>
      {t('dice.plot')}{(plotResult === 'opportunity' || plotResult === 'complication') && ' · '}{plotResult === 'opportunity' && t('dice.opportunity')}{plotResult === 'complication' && t('dice.complication')}
    </span>
  );
}