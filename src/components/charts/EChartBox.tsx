import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as echarts from 'echarts';
import type { ECharts, EChartsOption } from 'echarts';

export interface EChartBoxHandle {
  getDataUrl: (pixelRatio?: number) => string | null;
  getInstance: () => ECharts | null;
}

interface EChartBoxProps {
  option: EChartsOption;
  theme: 'dark' | 'light';
  className?: string;
  height?: number | string;
  ariaLabel: string;
  onPointClick?: (params: {
    dataIndex: number;
    seriesName?: string;
    value?: unknown;
    name?: string;
  }) => void;
}

export const EChartBox = forwardRef<EChartBoxHandle, EChartBoxProps>(
  function EChartBox({ option, theme, className = '', height = 430, ariaLabel, onPointClick }, ref) {
    const containerRef = useRef<HTMLDivElement>(null);
    const instanceRef = useRef<ECharts | null>(null);
    const clickCbRef = useRef(onPointClick);
    clickCbRef.current = onPointClick;

    useImperativeHandle(ref, () => ({
      getDataUrl: (pixelRatio = 2) => {
        if (!instanceRef.current) return null;
        return instanceRef.current.getDataURL({
          type: 'png',
          pixelRatio,
          backgroundColor: '#050505',
        });
      },
      getInstance: () => instanceRef.current,
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const chart = echarts.init(el, undefined, { renderer: 'canvas' });
      instanceRef.current = chart;

      chart.on('click', (params: unknown) => {
        const p = params as {
          dataIndex?: number;
          seriesName?: string;
          value?: unknown;
          name?: string;
        };
        if (typeof p.dataIndex === 'number' && clickCbRef.current) {
          clickCbRef.current({
            dataIndex: p.dataIndex,
            seriesName: p.seriesName,
            value: p.value,
            name: p.name,
          });
        }
      });

      const ro = new ResizeObserver(() => {
        if (instanceRef.current && !instanceRef.current.isDisposed()) {
          instanceRef.current.resize();
        }
      });
      ro.observe(el);

      return () => {
        ro.disconnect();
        if (!chart.isDisposed()) {
          chart.dispose();
        }
        instanceRef.current = null;
      };
    }, []);

    useEffect(() => {
      const chart = instanceRef.current;
      if (!chart || chart.isDisposed()) return;
      chart.setOption(option, { notMerge: true, lazyUpdate: false });
    }, [option, theme]);

    return (
      <div
        ref={containerRef}
        role="img"
        aria-label={ariaLabel}
        style={{ height: typeof height === 'number' ? `${height}px` : height, width: '100%' }}
        className={`relative select-none ${className}`}
      />
    );
  },
);
