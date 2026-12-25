import { useEffect, useRef } from 'react';
import { Chart, type ChartConfiguration } from 'chart.js';

export function ChartCanvas({
  config,
  className = '',
  height,
  style,
}: {
  config: ChartConfiguration;
  className?: string;
  height?: number;
  style?: React.CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let instance: Chart | null = null;
    try {
      instance = new Chart(canvas, config);
    } catch {
      // jsdom without canvas context
    }
    return () => {
      try {
        instance?.destroy();
      } catch {
        // ignore destroy errors in mocked environments
      }
    };
  }, [config]);

  return <canvas ref={canvasRef} className={className} height={height} style={style} />;
}
