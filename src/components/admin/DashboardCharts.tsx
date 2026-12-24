"use client";

import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@/lib/utils";

export interface ChartData {
  daily: { label: string; value: number }[];
  monthly: { label: string; value: number }[];
  yearly: { label: string; value: number }[];
  topProducts: { name: string; qty: number; revenue: number }[];
  categorySales: { label: string; value: number }[];
}

const COLORS = ["#8a5239", "#e0a03a", "#b4235a", "#4a2a1e", "#c38a6d", "#6b3e2c", "#f0b95c", "#a96a4b"];

export function DashboardCharts({ data }: { data: ChartData }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ChartCard title="Daily sales (last 14 days)">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data.daily} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0e6de" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} />
            <Tooltip formatter={(v) => formatINR(Number(v))} />
            <Line type="monotone" dataKey="value" name="Sales" stroke="#8a5239" strokeWidth={2.5} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Monthly sales (last 6 months)">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data.monthly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0e6de" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} />
            <Tooltip formatter={(v) => formatINR(Number(v))} />
            <Bar dataKey="value" name="Sales" fill="#e0a03a" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Yearly sales">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data.yearly} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0e6de" />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} />
            <Tooltip formatter={(v) => formatINR(Number(v))} />
            <Bar dataKey="value" name="Sales" fill="#4a2a1e" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Most sold products (by quantity)">
        {data.topProducts.length === 0 ? <Empty /> : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data.topProducts} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0e6de" />
              <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <Tooltip />
              <Bar dataKey="qty" name="Units" fill="#b4235a" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      <ChartCard title="Category-wise sales">
        {data.categorySales.length === 0 ? <Empty /> : (
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data.categorySales} dataKey="value" nameKey="label" innerRadius={55} outerRadius={95} paddingAngle={2}>
                {data.categorySales.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => formatINR(Number(v))} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="admin-card">
      <h3 className="mb-3 text-sm font-semibold text-cocoa-900">{title}</h3>
      {children}
    </div>
  );
}

function Empty() {
  return <div className="grid h-[240px] place-items-center text-sm text-cocoa-400">No data yet — sales will appear here.</div>;
}
