import React, { useEffect, useState } from 'react';
import api from '../services/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { format } from 'date-fns';

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function AdminDashboard() {
  const [range, setRange] = useState({
    start: new Date(Date.now() - 7 * 86400000),
    end: new Date(),
  });
  const [data, setData] = useState({
    utilization: [],
    popularSlots: [],
    averageWaitlist: [],
  });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.get('/admin/analytics', {
        params: {
          start: range.start.toISOString(),
          end: range.end.toISOString(),
        },
      });
      setData(
        res.data.data || {
          utilization: [],
          popularSlots: [],
          averageWaitlist: [],
        }
      );
    } catch (e) {
      console.error('Failed to load analytics', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Admin Analytics</h1>
          <div className="flex items-center space-x-2">
            <input
              type="date"
              value={format(range.start, 'yyyy-MM-dd')}
              onChange={(e) =>
                setRange((r) => ({ ...r, start: new Date(e.target.value) }))
              }
              className="input"
            />
            <input
              type="date"
              value={format(range.end, 'yyyy-MM-dd')}
              onChange={(e) =>
                setRange((r) => ({ ...r, end: new Date(e.target.value) }))
              }
              className="input"
            />
            <button onClick={load} className="btn btn-primary">
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="card">Loading...</div>
        ) : (
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-12 lg:col-span-6 card">
              <h3 className="font-semibold mb-4">Resource Utilization (%)</h3>
              <div style={{ width: '100%', height: 320 }}>
                <ResponsiveContainer>
                  <BarChart data={data.utilization}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="resourceName"
                      tick={{ fontSize: 12 }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={60}
                    />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="utilizationPercent" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="col-span-12 lg:col-span-6 card">
              <h3 className="font-semibold mb-4">Average Waitlist Length</h3>
              <div style={{ width: '100%', height: 320 }}>
                <ResponsiveContainer>
                  <BarChart data={data.averageWaitlist}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="resourceName"
                      tick={{ fontSize: 12 }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={60}
                    />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="averageWaitlist" fill="#f59e0b" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="col-span-12 card">
              <h3 className="font-semibold mb-4">
                Popular Time Slots (by start hour)
              </h3>
              <div style={{ width: '100%', height: 360 }}>
                <ResponsiveContainer>
                  <BarChart data={data.popularSlots}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="resourceName"
                      tick={{ fontSize: 12 }}
                      interval={0}
                      angle={-20}
                      textAnchor="end"
                      height={60}
                    />
                    <YAxis />
                    <Tooltip
                      formatter={(v, n, p) =>
                        n === 'startHour' ? `${v}:00` : v
                      }
                      labelFormatter={(l) => `Hour ${l}:00`}
                    />
                    <Bar dataKey="bookingsCount" fill="#22c55e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
