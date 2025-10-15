import React, { useEffect, useState } from 'react';
import api from '../../services/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { format } from 'date-fns';

export default function AnalyticsTab() {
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
    <div className="space-y-6">
      {/* Date Range Selector */}
      <div className="card">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-lg">Date Range</h3>
          <div className="flex items-center space-x-2">
            <input
              type="date"
              value={format(range.start, 'yyyy-MM-dd')}
              onChange={(e) =>
                setRange((r) => ({ ...r, start: new Date(e.target.value) }))
              }
              className="input"
            />
            <span className="text-gray-500">to</span>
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
      </div>

      {loading ? (
        <div className="card">Loading...</div>
      ) : (
        <>
          {/* Resource Utilization */}
          <div className="card">
            <h3 className="font-semibold text-lg mb-4">Resource Utilization (%)</h3>
            <p className="text-sm text-gray-600 mb-4">
              Percentage of available slots that were booked
            </p>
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

          {/* Average Waitlist Length */}
          <div className="card">
            <h3 className="font-semibold text-lg mb-4">Average Waitlist Length</h3>
            <p className="text-sm text-gray-600 mb-4">
              Average number of users on the waitlist per resource
            </p>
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

          {/* Popular Time Slots */}
          <div className="card">
            <h3 className="font-semibold text-lg mb-4">
              Most Popular Time Slots
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Number of bookings by start hour
            </p>
            <div style={{ width: '100%', height: 360 }}>
              <ResponsiveContainer>
                <BarChart data={data.popularSlots}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="startHour"
                    label={{ value: 'Hour of Day', position: 'insideBottom', offset: -5 }}
                  />
                  <YAxis label={{ value: 'Bookings', angle: -90, position: 'insideLeft' }} />
                  <Tooltip
                    formatter={(value) => [`${value} bookings`]}
                    labelFormatter={(label) => `Hour ${label}:00`}
                  />
                  <Bar dataKey="bookingsCount" fill="#22c55e" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
