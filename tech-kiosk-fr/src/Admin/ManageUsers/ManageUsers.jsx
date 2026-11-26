import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FiEye, FiEyeOff, FiUserPlus } from "react-icons/fi";
import AdminLayout from "../AdminLayout";
import { FilterChips, PageHeader, Pagination, StatusBadge, formatMoney } from "../components/AdminUI";
import { Button, Modal } from "../../components/ui";
import { API_URL, authHeaders } from "../../api/config";
import "./ManageUsers.css";

const PAGE_SIZE = 10;
const MAX_TOPUP = 1500;
const ROLE_FILTERS = [
  { value: "all", label: "All" },
  { value: "User", label: "Customers" },
  { value: "Admin", label: "Admins" },
];
const EMPTY_NEW_USER = { name: "", email: "", password: "", role: "User" };

export default function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const [topUpUser, setTopUpUser] = useState(null);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [roleUser, setRoleUser] = useState(null);
  const [newRole, setNewRole] = useState("User");
  const [creating, setCreating] = useState(false);
  const [newUser, setNewUser] = useState(EMPTY_NEW_USER);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  /* ---------------- DATA ---------------- */
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/users?page=1&pageSize=500`, { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error("Failed to load users");
      setUsers(data.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && !(u.roles || []).includes(roleFilter)) return false;
      return !term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term);
    });
  }, [users, search, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const pageUsers = filteredUsers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  /* ---------------- TOP UP ---------------- */
  const amount = Number(topUpAmount);
  const topUpError =
    topUpAmount === "" ? "" : !(amount > 0) ? "Enter an amount greater than 0" : amount > MAX_TOPUP ? `Maximum R${MAX_TOPUP} per top-up` : "";

  const submitTopUp = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/admin/topup`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ UserId: topUpUser.id, Amount: amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Top-up failed");
      toast.success(`${formatMoney(amount)} added to ${topUpUser.name}'s wallet`);
      setTopUpUser(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- ROLE ---------------- */
  const submitRole = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/auth/assign-role`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ userId: String(roleUser.id), role: newRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Role update failed");
      toast.success(`${roleUser.name} is now ${newRole === "Admin" ? "an admin" : "a customer"}`);
      setRoleUser(null);
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- CREATE ---------------- */
  const createErrors = {
    name: newUser.name.trim() ? "" : "Name is required",
    email: !newUser.email.trim()
      ? "Email is required"
      : users.some((u) => u.email.toLowerCase() === newUser.email.trim().toLowerCase())
      ? "A user with this email already exists"
      : "",
    password:
      newUser.password.length >= 8 && /\d/.test(newUser.password) && /[a-z]/.test(newUser.password)
        ? ""
        : "At least 8 characters, with a lowercase letter and a number",
  };
  const [touched, setTouched] = useState({});
  const createValid = !Object.values(createErrors).some(Boolean);

  const submitCreate = async (e) => {
    e?.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (!createValid) return;

    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newUser.name.trim(), email: newUser.email.trim(), password: newUser.password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = Array.isArray(data) ? data.map((d) => d.description).join(" ") : data.message;
        throw new Error(msg || "Could not create the user");
      }

      if (newUser.role === "Admin") {
        // registration doesn't return the id, so look the new user up to assign the role
        const lookup = await fetch(`${API_URL}/admin/users?page=1&pageSize=5&search=${encodeURIComponent(newUser.email.trim())}`, {
          headers: authHeaders(),
        });
        const created = (await lookup.json()).data?.find((u) => u.email.toLowerCase() === newUser.email.trim().toLowerCase());
        if (created) {
          await fetch(`${API_URL}/auth/assign-role`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...authHeaders() },
            body: JSON.stringify({ userId: String(created.id), role: "Admin" }),
          });
        }
      }

      toast.success(`${newUser.name.trim()} was added`);
      setCreating(false);
      setNewUser(EMPTY_NEW_USER);
      setTouched({});
      fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const fieldError = (key) => touched[key] && createErrors[key];

  return (
    <AdminLayout>
      <PageHeader
        title="Users"
        subtitle={loading ? "Loading…" : `${users.length} accounts`}
        actions={
          <Button
            onClick={() => {
              setNewUser(EMPTY_NEW_USER);
              setTouched({});
              setCreating(true);
            }}
          >
            <FiUserPlus aria-hidden="true" /> Add user
          </Button>
        }
      />

      <div className="adm-toolbar">
        <input
          type="search"
          className="ui-input adm-search"
          placeholder="Search by name or email…"
          aria-label="Search users"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
        />
        <FilterChips
          options={ROLE_FILTERS}
          value={roleFilter}
          onChange={(v) => {
            setRoleFilter(v);
            setCurrentPage(1);
          }}
          label="Role"
        />
      </div>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th className="num">Wallet balance</th>
              <th className="actions"><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {pageUsers.length === 0 ? (
              <tr>
                <td colSpan={4} className="adm-empty">{loading ? "Loading users…" : "No users match your search"}</td>
              </tr>
            ) : (
              pageUsers.map((u) => {
                const isAdmin = (u.roles || []).includes("Admin");
                return (
                  <tr key={u.id}>
                    <td>
                      <span className="user-cell">
                        <span className="user-avatar" aria-hidden="true">{(u.name || "?").charAt(0).toUpperCase()}</span>
                        <span>
                          <span className="strong">{u.name}</span>
                          <span className="adm-sub">{u.email}</span>
                        </span>
                      </span>
                    </td>
                    <td><StatusBadge tone={isAdmin ? "info" : "neutral"}>{isAdmin ? "Admin" : "Customer"}</StatusBadge></td>
                    <td className="num strong">{formatMoney(u.balance)}</td>
                    <td className="actions">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setTopUpUser(u);
                          setTopUpAmount("");
                        }}
                      >
                        Top up
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setRoleUser(u);
                          setNewRole(isAdmin ? "Admin" : "User");
                        }}
                      >
                        Change role
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={currentPage} totalPages={totalPages} onChange={setCurrentPage} />

      {/* ---------- Top-up ---------- */}
      <Modal
        open={Boolean(topUpUser)}
        onClose={() => setTopUpUser(null)}
        title={`Top up ${topUpUser?.name ?? ""}'s wallet`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTopUpUser(null)}>Cancel</Button>
            <Button loading={saving} disabled={!topUpAmount || Boolean(topUpError)} onClick={submitTopUp}>
              Add {amount > 0 && !topUpError ? formatMoney(amount) : "funds"}
            </Button>
          </>
        }
      >
        <p className="muted-text">Current balance: <strong>{formatMoney(topUpUser?.balance)}</strong></p>
        <label className="form-field">
          Amount (max R{MAX_TOPUP})
          <input
            type="number"
            min="0.01"
            max={MAX_TOPUP}
            step="0.01"
            inputMode="decimal"
            value={topUpAmount}
            onChange={(e) => setTopUpAmount(e.target.value)}
            autoFocus
          />
          {topUpError && <span className="form-error">{topUpError}</span>}
        </label>
      </Modal>

      {/* ---------- Role ---------- */}
      <Modal
        open={Boolean(roleUser)}
        onClose={() => setRoleUser(null)}
        title={`Change ${roleUser?.name ?? ""}'s role`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRoleUser(null)}>Cancel</Button>
            <Button loading={saving} onClick={submitRole}>Save role</Button>
          </>
        }
      >
        <label className="form-field">
          Role
          <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
            <option value="User">Customer</option>
            <option value="Admin">Admin</option>
          </select>
        </label>
        {newRole === "Admin" && <p className="muted-text">Admins can manage products, users, orders and wallets.</p>}
      </Modal>

      {/* ---------- Create ---------- */}
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Add user"
        closeOnOverlay={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" form="create-user-form" loading={saving}>Create user</Button>
          </>
        }
      >
        <form id="create-user-form" className="form-stack" onSubmit={submitCreate} noValidate>
          <label className="form-field">
            Full name
            <input
              value={newUser.name}
              onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              autoFocus
            />
            {fieldError("name") && <span className="form-error">{createErrors.name}</span>}
          </label>

          <label className="form-field">
            Email
            <input
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            />
            {fieldError("email") && <span className="form-error">{createErrors.email}</span>}
          </label>

          <label className="form-field">
            Password
            <span className="password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                value={newUser.password}
                onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
                onBlur={() => setTouched((t) => ({ ...t, password: true }))}
              />
              <button
                type="button"
                className="eye-icon"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </span>
            {fieldError("password") && <span className="form-error">{createErrors.password}</span>}
          </label>

          <label className="form-field">
            Role
            <select value={newUser.role} onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value }))}>
              <option value="User">Customer</option>
              <option value="Admin">Admin</option>
            </select>
          </label>
        </form>
      </Modal>
    </AdminLayout>
  );
}
