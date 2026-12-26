import { checkFormula } from './formulaChecks';
import type {
  DiceTerm,
  FormulaError,
  FormulaNode,
  ParsedFormula,
} from './formulaTypes';

export type CustomDieId = 'plot';

export interface CustomDieRoll {
  readonly actual: number;
  readonly modifier: number;
  readonly outcome: 'complication' | 'neutral' | 'opportunity';
}

export function rollPlotDie(face: number): CustomDieRoll {
  if (face === 1) {
    return { actual: face, modifier: 2, outcome: 'complication' };
  }

  if (face === 2) {
    return { actual: face, modifier: 4, outcome: 'complication' };
  }

  if (face <= 4) {
    return { actual: face, modifier: 0, outcome: 'neutral' };
  }

  return { actual: face, modifier: 0, outcome: 'opportunity' };
}

/** Adds one Plot die after a formula has already applied advantage or disadvantage. */
export function withPlot(formula: ParsedFormula): ParsedFormula | FormulaError {
  const plot: DiceTerm = {
    kind: 'dice',
    count: 1,
    faces: 6,
    custom: { id: 'plot', faces: 6 },
    negative: false,
  };
  const terms = [...formula.terms, plot];
  const expression: FormulaNode = {
    kind: 'operation',
    operator: '+',
    left: formula.expression,
    right: { kind: 'term', term: plot },
  };
  const problem = checkFormula(expression, terms);
  if (problem) return { ok: false, code: problem };
  return { ok: true, terms, expression, linear: formula.linear };
}