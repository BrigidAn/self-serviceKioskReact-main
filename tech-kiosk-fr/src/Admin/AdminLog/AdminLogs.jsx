import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import AdminLayout from "../AdminLayout";
import { FilterChips, PageHeader, Pagination, StatusBadge, formatDate, formatMoney } from "../components/AdminUI";
import { Button } from "../../components/ui";
import { API_URL, authHeaders } from "../../api/config";

const PAGE_SIZE = 15;

// Transaction types written by the API: "credit" (shopper top-up), "TopUp" (admin top-up), "Checkout" (purchase)
const TYPE_INFO = {
  credit: { label: "Wallet top-up", group: "topup", tone: "success" },
  deposit: { label: "Wallet top-up", group: "topup", tone: "success" },
  topup: { label: "Admin top-up", group: "topup", tone: "info" },
  admin_topup: { label: "Admin top-up", group: "topup", tone: "info" },
  checkout: { label: "Purchase", group: "purchase", tone: "warning" },
  purchase: { label: "Purchase", group: "purchase", tone: "warning" },
};
const typeInfo = (type) => TYPE_INFO[String(type).toLowerCase()] || { label: type, group: "other", tone: "neutral" };

const FILTERS = [
  { value: "all", label: "All" },
  { value: "topup", label: "Top-ups" },
  { value: "purchase", label: "Purchases" },
];

export default function AdminLogs() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/transactions?page=1&pageSize=500`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Failed to load transactions");
      const data = await res.json();
      setTransactions((data.data || []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
    } catch (err) {
      console.error(err);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return transactions.filter((t) => {
      if (filter !== "all" && typeInfo(t.type).group !== filter) return false;
      return !term || (t.accountOwner || "").toLowerCase().includes(term) || (t.description || "").toLowerCase().includes(term);
    });
  }, [transactions, filter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <AdminLayout>
      <PageHeader
        title="Transaction log"
        subtitle="Every wallet top-up and purchase, newest first."
        actions={<Button variant="secondary" onClick={fetchTransactions}>Refresh</Button>}
      />

      <div className="adm-toolbar">
        <input
          type="search"
          className="ui-input adm-search"
          placeholder="Search by customer or description…"
          aria-label="Search transactions"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
        />
        <FilterChips
          options={FILTERS}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setCurrentPage(1);
          }}
          label="Transaction type"
        />
      </div>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
              <th>Type</th>
              <th>Description</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {page.length === 0 ? (
              <tr>
                <td colSpan={5} className="adm-empty">{loading ? "Loading transactions…" : "No transactions found"}</td>
              </tr>
            ) : (
              page.map((t) => {
                const info = typeInfo(t.type);
                const isDebit = info.group === "purchase";
                return (
                  <tr key={t.transactionId}>
                    <td className="nowrap muted">{formatDate(t.createdAt)}</td>
                    <td>{t.accountOwner || "—"}</td>
                    <td><StatusBadge tone={info.tone}>{info.label}</StatusBadge></td>
                    <td className="muted">{t.description || "—"}</td>
                    <td className="num strong">
                      {isDebit ? "−" : "+"} {formatMoney(Math.abs(t.totalAmount))}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={currentPage} totalPages={totalPages} onChange={setCurrentPage} />
    </AdminLayout>
  );
}
