import React from 'react';
import { SegmentedControl } from '../../../packages/components/primitives/SegmentedControl';
import type { PlotSide } from '../../../types/diceSetTypes';
import type { TrayPlotChoice } from '../../../tools/diceTrayMemory';
import { plotSideLabel, type TrayPlot} from './diceTrayStatus';
import { TRAY_SURFACE } from './diceTrayPool';
import { t } from '../../../i18n';

/** The keys that choose a side while the tray is open (`useDiceTrayKeys`), shown in each option's tooltip. */
export const SIDE_KEYS: Readonly<Record<TrayPlotChoice, string>> = { normal: 'c', plot: 'o' };

interface DiceTrayPlotProps {
  plot: TrayPlot;
  side: TrayPlotChoice;
  /** A formula already containing a Plot die cannot receive another. */
  moot: boolean;
  onChange: (side: TrayPlotChoice) => void;
}

/**
 * Normal or Plot. A radio group with one tab stop whose arrow keys choose (WAI-ARIA);
 * N and O choose from anywhere in the open tray.
 */
export function DiceTrayPlot({ plot, side, moot, onChange }: DiceTrayPlotProps): React.ReactElement {
  const sideOption = (value: PlotSide): { value: PlotSide; label: string; shortcut: string; disabled?: boolean; hint?: string } => ({
    value,
    label: plotSideLabel(value),
    shortcut: SIDE_KEYS[value].toUpperCase(),
    ...(moot && { disabled: true, hint: t('diceRoll.plotOnlyOnce') }),
  });

  return (
    <SegmentedControl<TrayPlotChoice>
      className="atlas-segmented--fit atlas-dice-tray__advantage"
      ariaLabel={t('dice.plot')}
      value={moot ? 'normal' : side}
      roving
      followFocus
      tooltipOutside={TRAY_SURFACE}
      // A middle option's tooltip stands under it, over the share row's words, never over a control.
      tooltipSide="bottom"
      options={[{ value: 'normal', label: t('dice.normal'), shortcut: SIDE_KEYS.normal.toUpperCase() }, ...plot.sides.map(sideOption)]}
      onChange={onChange}
    />
  );
}
