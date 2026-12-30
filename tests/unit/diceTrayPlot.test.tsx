// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DiceTrayPlot } from '../../src/app/react/components/dice/DiceTrayPlot';
import type { TrayPlot } from '../../src/app/react/components/dice/diceTrayStatus';

afterEach(cleanup);

const plot: TrayPlot = { sides: ['plot'], applies: () => true };

describe('Plot choice in the dice tray', () => {
  it('names the radio group Plot and disables Plot when a die is already present', () => {
    render(<DiceTrayPlot plot={plot} side="plot" moot onChange={() => undefined} />);

    expect(screen.getByRole('radiogroup', { name: 'Plot' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Plot' }).getAttribute('aria-disabled')).toBe('true');
  });
});
