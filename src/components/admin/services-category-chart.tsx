'use client';

import { useEffect, useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface CategoryData {
  name: string;
  value: number;
  count: number;
  color: string;
}

export function ServicesCategoryChart() {
  const [data, setData] = useState<CategoryData[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadCategoryData();
  }, []);

  const loadCategoryData = async () => {
    try {
      setLoading(true);

      // Get completed appointments with service details
      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          services (
            category,
            price
          )
        `)
        .eq('status', 'COMPLETED');

      if (error) throw error;

      // Group by category and calculate revenue
      const categoryStats: Record<string, { revenue: number; count: number }> = {};

      appointments?.forEach(appointment => {
        const category = appointment.services?.category;
        const price = appointment.services?.price || 0;

        if (category) {
          if (!categoryStats[category]) {
            categoryStats[category] = { revenue: 0, count: 0 };
          }
          categoryStats[category].revenue += price;
          categoryStats[category].count += 1;
        }
      });

      // Define colors for each category
      const categoryColors = {
        'Haarschnitte': '#3B82F6',     // Blue
        'Färben': '#8B5CF6',           // Purple
        'Styling': '#10B981',          // Green
        'Behandlungen': '#F59E0B',     // Orange
        'Pflege': '#EC4899',           // Pink
      };

      // Convert to chart data format
      const chartData: CategoryData[] = Object.entries(categoryStats)
        .map(([category, stats]) => ({
          name: category,
          value: stats.revenue,
          count: stats.count,
          color: categoryColors[category as keyof typeof categoryColors] || '#6B7280',
        }))
        .sort((a, b) => b.value - a.value);

      setData(chartData);
    } catch (error) {
      console.error('Error loading category data:', error);
    } finally {
      setLoading(false);
    }
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-background border rounded-lg shadow-lg p-3">
          <p className="font-medium">{data.name}</p>
          <p className="text-sm text-primary">
            Umsatz: {formatSwissPrice(data.value)}
          </p>
          <p className="text-sm text-muted-foreground">
            Termine: {data.count}
          </p>
          <p className="text-sm text-muted-foreground">
            ⌀ {formatSwissPrice(data.value / data.count)}
          </p>
        </div>
      );
    }
    return null;
  };

  const CustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
    if (percent < 0.05) return null; // Don't show label for slices < 5%

    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor={x > cx ? 'start' : 'end'}
        dominantBaseline="central"
        className="text-xs font-medium"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-64 bg-muted animate-pulse rounded" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex justify-between">
              <div className="h-4 w-20 bg-muted animate-pulse rounded" />
              <div className="h-4 w-16 bg-muted animate-pulse rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>Keine Umsatzdaten verfügbar</p>
      </div>
    );
  }

  const totalRevenue = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="space-y-4">
      {/* Chart */}
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={false}
              label={CustomLabel}
              outerRadius={80}
              fill="#8884d8"
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Legend with Details */}
      <div className="space-y-3">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="text-sm font-medium">{item.name}</span>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold">
                {formatSwissPrice(item.value)}
              </p>
              <p className="text-xs text-muted-foreground">
                {item.count} Termine • {((item.value / totalRevenue) * 100).toFixed(1)}%
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="pt-3 border-t">
        <div className="flex justify-between items-center">
          <span className="text-sm font-medium">Gesamt-Umsatz:</span>
          <span className="text-lg font-bold">{formatSwissPrice(totalRevenue)}</span>
        </div>
        <div className="flex justify-between items-center text-muted-foreground">
          <span className="text-xs">Termine gesamt:</span>
          <span className="text-xs">
            {data.reduce((sum, item) => sum + item.count, 0)}
          </span>
        </div>
      </div>
    </div>
  );
}