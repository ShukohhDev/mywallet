import { createRoot, type Root } from 'react-dom/client';
import { BerandaView, type BerandaViewProps } from './BerandaView';

const roots = new WeakMap<HTMLElement, Root>();

export function mountBerandaReact(container: HTMLElement | null, props: BerandaViewProps): () => void {
  if (!container) return () => {};
  let root = roots.get(container);
  if (!root) {
    root = createRoot(container);
    roots.set(container, root);
  }
  root.render(<BerandaView {...props} />);
  return () => {
    const active = roots.get(container);
    if (active) {
      active.unmount();
      roots.delete(container);
    }
  };
}
