import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import AdminLayout from "../AdminLayout";
import { FilterChips, PageHeader, Pagination, StatusBadge, formatDate, formatMoney } from "../components/AdminUI";
import { Button, Modal } from "../../components/ui";
import { API_URL, authHeaders } from "../../api/config";
import "./AdminOrders.css";

const PAGE_SIZE = 10;
const STATUS_FILTERS = [
  { value: "All", label: "All" },
  { value: "Pending", label: "Pending" },
  { value: "Completed", label: "Completed" },
];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("All");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [confirmOrder, setConfirmOrder] = useState(null);
  const [completing, setCompleting] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/orders?page=1&pageSize=500`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Failed to load orders");
      const data = await res.json();
      setOrders(Array.isArray(data) ? data : data?.data ?? []);
    } catch (err) {
      console.error(err);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const completeOrder = async () => {
    setCompleting(true);
    try {
      const res = await fetch(`${API_URL}/admin/orders/${confirmOrder.orderId}/complete`, {
        method: "POST",
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not complete the order");
      toast.success(`Order #${confirmOrder.orderId} completed and paid`);
      setConfirmOrder(null);
      fetchOrders();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCompleting(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (filterStatus !== "All" && o.status !== filterStatus) return false;
      if (!term) return true;
      return (
        String(o.orderId).includes(term) ||
        (o.customer || "").toLowerCase().includes(term) ||
        (o.items || []).some((i) => (i.productName || "").toLowerCase().includes(term))
      );
    });
  }, [orders, filterStatus, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const paginated = filteredOrders.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <AdminLayout>
      <PageHeader
        title="Orders"
        subtitle={loading ? "Loading…" : `${filteredOrders.length} of ${orders.length} orders`}
        actions={<Button variant="secondary" onClick={fetchOrders}>Refresh</Button>}
      />

      <div className="adm-toolbar">
        <input
          type="search"
          className="ui-input adm-search"
          placeholder="Search by customer, order # or product…"
          aria-label="Search orders"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
        />
        <FilterChips
          options={STATUS_FILTERS}
          value={filterStatus}
          onChange={(v) => {
            setFilterStatus(v);
            setCurrentPage(1);
          }}
          label="Order status"
        />
      </div>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Customer</th>
              <th>Items</th>
              <th className="num">Total</th>
              <th>Status</th>
              <th>Payment</th>
              <th>Date</th>
              <th className="actions"><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={8} className="adm-empty">{loading ? "Loading orders…" : "No orders match your filters"}</td>
              </tr>
            ) : (
              paginated.map((order) => (
                <tr key={order.orderId}>
                  <td className="strong">#{order.orderId}</td>
                  <td>{order.customer}</td>
                  <td>
                    <ul className="adm-order-items">
                      {(order.items || []).map((i, idx) => (
                        <li key={idx}>
                          {i.productName} <span className="muted">× {i.quantity}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="num strong">{formatMoney(order.totalAmount)}</td>
                  <td><StatusBadge>{order.status}</StatusBadge></td>
                  <td><StatusBadge>{order.paymentStatus === "Pending" ? "Unpaid" : order.paymentStatus}</StatusBadge></td>
                  <td className="nowrap muted">{formatDate(order.orderDate)}</td>
                  <td className="actions">
                    {order.status !== "Completed" && (
                      <Button size="sm" onClick={() => setConfirmOrder(order)}>
                        Complete
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={currentPage} totalPages={totalPages} onChange={setCurrentPage} />

      <Modal
        open={Boolean(confirmOrder)}
        onClose={() => setConfirmOrder(null)}
        title={`Complete order #${confirmOrder?.orderId ?? ""}?`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOrder(null)}>Cancel</Button>
            <Button loading={completing} onClick={completeOrder}>Charge &amp; complete</Button>
          </>
        }
      >
        {confirmOrder && (
          <p>
            <strong>{formatMoney(confirmOrder.totalAmount)}</strong> will be charged to{" "}
            <strong>{confirmOrder.customer}</strong>'s wallet and the order marked as completed.
          </p>
        )}
      </Modal>
    </AdminLayout>
  );
}
