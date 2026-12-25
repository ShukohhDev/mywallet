import type { AppState, Language } from './finance';
import type { DerivedState } from '../lib/derive';

export interface NotifyOptions {
  error?: boolean;
  undo?: () => void;
}

export type NotifyFn = (text: string, options?: NotifyOptions) => void;
export type UpdateStateFn = (recipe: (prev: AppState) => AppState) => void;
export type GetStateFn = () => AppState;

export interface BasePanelProps {
  lang?: Language;
  notify?: NotifyFn;
}

export interface StatePanelProps extends BasePanelProps {
  state: AppState;
  getState?: GetStateFn;
  update?: UpdateStateFn;
}

export interface DerivedPanelProps extends StatePanelProps {
  derived: DerivedState;
}
