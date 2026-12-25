import type { ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { CatatSummaryBar, type CatatSummaryBarProps } from './CatatSummaryBar';
import { KewajibanSummaryBar, type KewajibanSummaryBarProps } from './KewajibanSummaryBar';
import { AnalisisSummaryBar, type AnalisisSummaryBarProps } from './AnalisisSummaryBar';
import { TabunganSummaryBar, type TabunganSummaryBarProps } from './TabunganSummaryBar';
import { LaporanSummaryBar, type LaporanSummaryBarProps } from './LaporanSummaryBar';
import { DataSummaryBar, type DataSummaryBarProps } from './DataSummaryBar';
import { AdminSummaryBar, type AdminSummaryBarProps } from './AdminSummaryBar';
import { DompetPanelReact, type DompetPanelReactProps } from './DompetPanelReact';

const roots = new WeakMap<HTMLElement, Root>();

export function mountReactElement(container: HTMLElement | null, element: ReactNode): () => void {
  if (!container) return () => {};
  let root = roots.get(container);
  if (!root) {
    root = createRoot(container);
    roots.set(container, root);
  }
  flushSync(() => {
    root!.render(element);
  });
  return () => {
    const active = roots.get(container);
    if (active) {
      active.unmount();
      roots.delete(container);
    }
  };
}

export const mountCatatSummary = (el: HTMLElement | null, props: CatatSummaryBarProps) =>
  mountReactElement(el, <CatatSummaryBar {...props} />);

export const mountKewajibanSummary = (el: HTMLElement | null, props: KewajibanSummaryBarProps) =>
  mountReactElement(el, <KewajibanSummaryBar {...props} />);

export const mountAnalisisSummary = (el: HTMLElement | null, props: AnalisisSummaryBarProps) =>
  mountReactElement(el, <AnalisisSummaryBar {...props} />);

export const mountTabunganSummary = (el: HTMLElement | null, props: TabunganSummaryBarProps) =>
  mountReactElement(el, <TabunganSummaryBar {...props} />);

export const mountLaporanSummary = (el: HTMLElement | null, props: LaporanSummaryBarProps) =>
  mountReactElement(el, <LaporanSummaryBar {...props} />);

export const mountDataSummary = (el: HTMLElement | null, props: DataSummaryBarProps) =>
  mountReactElement(el, <DataSummaryBar {...props} />);

export const mountAdminSummary = (el: HTMLElement | null, props: AdminSummaryBarProps) =>
  mountReactElement(el, <AdminSummaryBar {...props} />);

export const mountDompetReact = (el: HTMLElement | null, props: DompetPanelReactProps) =>
  mountReactElement(el, <DompetPanelReact {...props} />);
