import type { EChartsOption } from 'echarts';
import type { CategoryTotal, CurrencyCode, ExpenseCategory, WeeklyTrendPoint } from '../../types/finance';
import { getCategoryMeta } from '../../lib/categories';
import { formatMoney } from '../../lib/currency';

const MONO_CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  food_drinks: '#ffffff',
  subscriptions: '#d4d4d8',
  transport: '#a1a1aa',
  study: '#e4e4e7',
  entertainment: '#71717a',
  shopping: '#b4b4bc',
  health: '#8b8b95',
  bills: '#52525b',
  other: '#3f3f46',
};

export function getMonoCategoryColor(category: ExpenseCategory): string {
  return MONO_CATEGORY_COLORS[category] ?? '#a1a1aa';
}

export function buildCategoryDonutOption(
  totals: CategoryTotal[],
  currency: CurrencyCode,
  compact = false,
): EChartsOption {
  const grandTotal = totals.reduce((s, c) => s + c.total, 0);

  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(14, 14, 16, 0.96)',
      borderColor: 'rgba(255, 255, 255, 0.22)',
      textStyle: { color: '#ffffff', fontFamily: 'Atkinson Hyperlegible, sans-serif', fontSize: 12 },
      formatter: (params: unknown) => {
        const item = params as { name?: string; value?: number; percent?: number };
        return `<strong>${item.name ?? ''}</strong><br/>${formatMoney(item.value ?? 0, currency)} (${Math.round(item.percent ?? 0)}%)`;
      },
    },
    legend: compact
      ? { show: false }
      : {
          bottom: 0,
          textStyle: { color: '#a1a1aa', fontSize: 11, fontFamily: 'Atkinson Hyperlegible, sans-serif' },
          itemWidth: 10,
          itemHeight: 10,
        },
    series: [
      {
        name: 'Spending',
        type: 'pie',
        radius: compact ? ['52%', '80%'] : ['50%', '74%'],
        center: compact ? ['50%', '50%'] : ['50%', '43%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#0e0e10',
          borderWidth: 2,
        },
        label: {
          show: !compact,
          color: '#e4e4e7',
          fontSize: 11,
          formatter: '{d}%',
        },
        data: totals.map((c) => ({
          name: getCategoryMeta(c.category).label,
          value: Math.round(c.total * 100) / 100,
          itemStyle: { color: getMonoCategoryColor(c.category) },
        })),
      },
    ],
    graphic:
      grandTotal > 0
        ? [
            {
              type: 'text',
              left: 'center',
              top: compact ? '43%' : '39%',
              style: {
                text: formatMoney(grandTotal, currency),
                fill: '#ffffff',
                fontSize: compact ? 13 : 17,
                fontWeight: 700,
                fontFamily: 'Space Grotesk, sans-serif',
              },
            },
            {
              type: 'text',
              left: 'center',
              top: compact ? '55%' : '48%',
              style: {
                text: 'Total',
                fill: '#71717a',
                fontSize: 10,
                fontFamily: 'JetBrains Mono, monospace',
              },
            },
          ]
        : undefined,
  };
}

export function buildWeeklySpendBarOption(
  points: WeeklyTrendPoint[],
  weeklyBudget: number,
  currency: CurrencyCode,
): EChartsOption {
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      backgroundColor: 'rgba(14, 14, 16, 0.96)',
      borderColor: 'rgba(255, 255, 255, 0.22)',
      textStyle: { color: '#ffffff', fontFamily: 'Atkinson Hyperlegible, sans-serif', fontSize: 12 },
      formatter: (params: unknown) => {
        const list = Array.isArray(params) ? params : [params];
        const first = list[0] as { axisValue?: string } | undefined;
        const lines = list.map((entry) => {
          const e = entry as { marker?: string; seriesName?: string; value?: number };
          return `${e.marker ?? ''}${e.seriesName ?? ''}: <strong>${formatMoney(e.value ?? 0, currency)}</strong>`;
        });
        return `<strong>${first?.axisValue ?? ''}</strong><br/>${lines.join('<br/>')}`;
      },
    },
    legend: {
      bottom: 0,
      textStyle: { color: '#a1a1aa', fontSize: 11 },
      itemWidth: 10,
      itemHeight: 10,
    },
    grid: { top: 24, right: 18, bottom: 52, left: 54 },
    xAxis: {
      type: 'category',
      data: points.map((pt) => pt.label),
      axisLabel: { color: '#a1a1aa', fontSize: 11, fontFamily: 'JetBrains Mono, monospace' },
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.12)' } },
    },
    yAxis: {
      type: 'value',
      axisLabel: {
        color: '#a1a1aa',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace',
        formatter: (v: number) => formatMoney(v, currency, { showDecimals: false }),
      },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
    },
    series: [
      {
        name: 'Small Spends',
        type: 'bar',
        stack: 'spend',
        barMaxWidth: 38,
        itemStyle: { color: '#ffffff', borderRadius: [0, 0, 4, 4] },
        data: points.map((pt) => Math.round(pt.smallTotal * 100) / 100),
      },
      {
        name: 'Larger Spends',
        type: 'bar',
        stack: 'spend',
        barMaxWidth: 38,
        itemStyle: { color: '#52525b', borderRadius: [6, 6, 0, 0] },
        data: points.map((pt) => Math.round(pt.largeTotal * 100) / 100),
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: 'rgba(255,255,255,0.65)', type: 'dashed', width: 1.5 },
          label: {
            color: '#e4e4e7',
            fontSize: 10,
            fontFamily: 'JetBrains Mono, monospace',
            formatter: `Budget ${formatMoney(weeklyBudget, currency, { showDecimals: false })}`,
            position: 'insideEndTop',
          },
          data: [{ yAxis: weeklyBudget }],
        },
      },
    ],
  };
}
