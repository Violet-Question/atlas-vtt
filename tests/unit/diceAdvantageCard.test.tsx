// @vitest-environment jsdom
import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DiceToast } from '../../src/app/react/components/dice/DiceToast';
import type { DiceRollResult } from '../../src/app/types/diceTypes';

afterEach(cleanup);

const noAvatar = (): null => null;

function card(result: DiceRollResult): HTMLElement {
  const { container } = render(<DiceToast result={result} phase="visible" lingerMs={10000} onDismiss={() => undefined} useAvatar={noAvatar} />);
  return container;
}

const advantaged: DiceRollResult = {
  id: 'r', timestamp: 0, formula: '1d20+5', modifiers: 5, total: 22, advantage: 'advantage',
  rolls: [{ die: 'd20', value: 4, max: 20, dropped: true }, { die: 'd20', value: 17, max: 20 }],
};

describe('a roll on its card', () => {
  it('shows the Plot face, modifier, and outcome alongside the roll', () => {
    const plot: DiceRollResult = {
      id: 'plot',
      timestamp: 0,
      formula: '1d20+5 plot',
      modifiers: 5,
      total: 26,
      advantage: 'advantage',
      rolls: [
        { die: 'd20', value: 11, max: 20, dropped: true },
        { die: 'd20', value: 11, max: 20 },
        { die: 'dp', value: 4, max: 6, actual: 2, custom: 'plot', outcome: 'complication', modifier: 4 },
      ],
    };

    const el = card(plot);
    expect(el.querySelector('.atlas-rolled-dice')?.textContent?.replace(/\u00a0/g, ' '))
      .toBe('(11) (dropped) · 11 · Plot 2 → +4 (Complication) + 5');
  });

  it('shows a Plot result in the 2D toast without advantage', () => {
    const result: DiceRollResult = {
      id: 'plot-only',
      timestamp: 0,
      formula: '1d20',
      modifiers: 0,
      total: 17,
      plotResult: 'opportunity',
      rolls: [
        { die: 'd20', value: 17, max: 20 },
        { die: 'dp', value: 0, max: 6, actual: 5, custom: 'plot', outcome: 'opportunity', modifier: 0 },
      ],
    };

    const el = card(result);
    expect(el.querySelector('.atlas-rolled-dice')?.textContent).toContain('Plot 5 → 0 (Opportunity)');
  });

  it('names the side and lists its dice, the kept one in bold and the dropped one lighter in brackets', () => {
    const el = card(advantaged);
    expect(el.querySelector('.atlas-dice-toast__formula')?.textContent).toBe('1d20+5 · Advantage');
    expect(el.querySelector('.atlas-rolled-dice__die--kept')?.textContent).toBe('17');
    expect(el.querySelector('.atlas-rolled-dice__die--dropped')?.textContent).toBe('(4) (dropped)');
    expect(el.querySelector('s')).toBeNull();
    expect(el.querySelector('.atlas-rolled-dice')?.textContent?.replace(/\u00a0/g, ' ')).toBe('(4) (dropped) · 17 + 5');
  });

  it('marks the dropped die among the details', () => {
    const el = card(advantaged);
    fireEvent.click(screen.getByText('Details'));
    const badges = [...el.querySelectorAll('.atlas-dice-toast__die-badge:not(.atlas-dice-toast__die-badge--modifier)')];
    // The modifier has its chip too, so the chips add up to the total.
    expect([...el.querySelectorAll('.atlas-dice-toast__die-badge--modifier')].map((chip) => chip.textContent)).toEqual(['+5']);
    expect(badges.map((badge) => [badge.textContent, badge.classList.contains('atlas-dice-toast__die-badge--dropped')])).toEqual([['d20: (4)', true], ['d20: 17', false]]);
    expect(badges[1]?.classList.contains('atlas-die-badge--kept')).toBe(true);
  });

  it('shows a roll without advantage as before', () => {
    const el = card({ id: 'p', timestamp: 0, formula: '1d20+5', modifiers: 5, total: 17, rolls: [{ die: 'd20', value: 12, max: 20 }] });
    expect(el.querySelector('.atlas-roll-advantage')).toBeNull();
    expect(el.querySelector('.atlas-dice-toast__formula')?.textContent).toBe('1d20+5');
  });
});
