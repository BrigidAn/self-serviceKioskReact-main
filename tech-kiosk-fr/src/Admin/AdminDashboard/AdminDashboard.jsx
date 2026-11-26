import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import { FiAlertTriangle, FiDollarSign, FiShoppingCart, FiUsers } from "react-icons/fi";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import AdminLayout from "../AdminLayout";
import { FilterChips, PageHeader, StatCard, StatusBadge, formatDate, formatMoney } from "../components/AdminUI";
import { API_URL, authHeaders } from "../../api/config";
import "./AdminDashboard.css";

const REFRESH_MS = 30000;
const LOW_STOCK = 5;

const ORDER_FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
];

/** Orders per day for the last 7 calendar days (days without orders count as 0). */
function lastSevenDays(orders) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    days.push({ key: d.toDateString(), date: d.toLocaleDateString("en-ZA", { weekday: "short", day: "numeric" }), orders: 0 });
  }
  orders.forEach((o) => {
    const day = days.find((d) => d.key === new Date(o.orderDate).toDateString());
    if (day) day.orders += 1;
  });
  return days;
}

export default function AdminDashboard() {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState("all");

  const fetchDashboardData = useCallback(async () => {
    try {
      const [productsRes, usersRes, ordersRes] = await Promise.all([
        fetch(`${API_URL}/product`, { headers: authHeaders() }),
        fetch(`${API_URL}/admin/users?page=1&pageSize=1`, { headers: authHeaders() }),
        fetch(`${API_URL}/admin/orders?page=1&pageSize=200`, { headers: authHeaders() }),
      ]);
      if (!productsRes.ok || !usersRes.ok || !ordersRes.ok) throw new Error("Failed to load dashboard data");

      const productsData = await productsRes.json();
      const usersData = await usersRes.json();
      const ordersData = await ordersRes.json();

      setProducts(Array.isArray(productsData) ? productsData : productsData.data || []);
      setTotalUsers(usersData.total ?? 0);
      setOrders(
        (ordersData.data || []).slice().sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate))
      );
    } catch (error) {
      console.error(error);
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
    const id = setInterval(fetchDashboardData, REFRESH_MS);
    return () => clearInterval(id);
  }, [fetchDashboardData]);

  const revenue = orders.filter((o) => o.paymentStatus === "Paid").reduce((s, o) => s + Number(o.totalAmount), 0);
  const pendingCount = orders.filter((o) => o.status?.toLowerCase() === "pending").length;
  const lowStockCount = products.filter((p) => Number(p.quantity) <= LOW_STOCK).length;
  const chartData = useMemo(() => lastSevenDays(orders), [orders]);

  const recentOrders = orders
    .filter((o) => orderFilter === "all" || o.status?.toLowerCase() === orderFilter)
    .slice(0, 6);

  const show = (value) => (loading ? "—" : value);

  return (
    <AdminLayout>
      <PageHeader title="Dashboard" subtitle="Sales, orders and stock at a glance. Refreshes every 30 seconds." />

      <section className="adm-stats" aria-label="Key figures">
        <StatCard icon={<FiDollarSign />} label="Revenue (paid orders)" value={show(formatMoney(revenue))} />
        <StatCard icon={<FiShoppingCart />} label={`Orders · ${pendingCount} pending`} value={show(orders.length)} />
        <StatCard icon={<FiUsers />} label="Registered users" value={show(totalUsers)} />
        <StatCard
          icon={<FiAlertTriangle />}
          label={`Low stock (≤ ${LOW_STOCK})`}
          value={show(lowStockCount)}
          tone={lowStockCount > 0 ? "warning" : undefined}
        />
      </section>

      <div className="dash-grid">
        <section className="adm-panel">
          <div className="dash-panel-head">
            <h2 className="adm-panel__title">Recent orders</h2>
            <FilterChips options={ORDER_FILTERS} value={orderFilter} onChange={setOrderFilter} label="Order status" />
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th className="num">Total</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="adm-empty">{loading ? "Loading…" : "No orders yet"}</td>
                  </tr>
                ) : (
                  recentOrders.map((o) => (
                    <tr key={o.orderId}>
                      <td className="strong">#{o.orderId}</td>
                      <td className="nowrap">{o.customer}</td>
                      <td className="num">{formatMoney(o.totalAmount)}</td>
                      <td><StatusBadge>{o.status}</StatusBadge></td>
                      <td className="nowrap muted">{formatDate(o.orderDate)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <Link to="/admin/orders" className="dash-link">View all orders →</Link>
        </section>

        <section className="adm-panel">
          <h2 className="adm-panel__title">Orders, last 7 days</h2>
          <div className="dash-chart">
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.12)" vertical={false} />
                <XAxis dataKey="date" stroke="rgba(255,255,255,0.7)" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis stroke="rgba(255,255,255,0.7)" allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip
                  contentStyle={{ background: "rgba(24,48,58,0.95)", border: "1px solid rgba(255,255,255,0.25)", borderRadius: 12, color: "#fff" }}
                  labelStyle={{ color: "#c9dbe3" }}
                  itemStyle={{ color: "#00ffea" }}
                />
                <Line type="monotone" dataKey="orders" stroke="#00ffea" strokeWidth={3} dot={{ r: 4, fill: "#00ffea" }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
