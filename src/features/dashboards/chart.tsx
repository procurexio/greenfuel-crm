"use client";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  LineChart,
  Line,
  Legend,
} from "recharts";
import type { Row } from "../reports/schemas";
const colors = [
  "#115b44",
  "#2355a5",
  "#9b4317",
  "#744099",
  "#007687",
  "#a72d4e",
];
export function Chart({
  data,
  trend = false,
}: {
  data: Row[];
  trend?: boolean;
}) {
  if (!data.length) return null;
  return (
    <div
      className="min-w-0 text-xs"
      style={{ height: trend ? 300 : Math.max(130, data.length * 36 + 34) }}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {trend ? (
          <LineChart data={data} margin={{ left: -18, right: 15, top: 12 }}>
            <CartesianGrid strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="Month" minTickGap={18} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            {[
              "Registered",
              "Closures",
              "Repeats",
              "Site resolved",
              "Plant repaired",
              "Delivered",
            ].map((key, i) => (
              <Line
                key={key}
                name={key}
                dataKey={key}
                stroke={colors[i]}
                strokeWidth={2}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        ) : (
          <BarChart layout="vertical" data={data} margin={{ right: 24 }}>
            <XAxis type="number" allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="Group"
              width={112}
              interval={0}
              tickFormatter={(v) =>
                String(v).length > 17 ? String(v).slice(0, 16) + "…" : String(v)
              }
            />
            <Tooltip />
            <Bar
              dataKey="Total"
              barSize={16}
              radius={[0, 5, 5, 0]}
              fill="#147257"
              isAnimationActive={false}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
