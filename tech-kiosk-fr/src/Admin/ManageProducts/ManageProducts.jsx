import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { FiAlertTriangle, FiBox, FiPlus, FiSlash } from "react-icons/fi";
import AdminLayout from "../AdminLayout";
import { FilterChips, PageHeader, Pagination, StatCard, StatusBadge, formatMoney } from "../components/AdminUI";
import DeleteConfirmPopup from "../../components/DeleteConfirmPopup";
import { Button, Modal } from "../../components/ui";
import { API_URL, authHeaders } from "../../api/config";
import "./ManageProducts.css";

const PAGE_SIZE = 8;
const LOW_STOCK = 5;
const CATEGORIES = [
  { value: "Accessories", label: "Accessories" },
  { value: "Earbuds", label: "Earbuds" },
  { value: "Headsets", label: "Headsets" },
  { value: "Robots", label: "Robots" },
  { value: "VR", label: "Virtual Reality" },
];
const EMPTY_FORM = { name: "", description: "", price: "", category: "", quantity: 0, supplierId: "", file: null };
const PLACEHOLDER_IMG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44'><rect width='44' height='44' fill='%23cfd8dc'/></svg>";

export default function ManageProducts() {
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const [deleteTarget, setDeleteTarget] = useState(null);

  /* ---------------- DATA ---------------- */
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/product`, { headers: authHeaders() });
      if (!res.ok) throw new Error("Failed to load products");
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.data ?? [];
      setProducts(list.slice().sort((a, b) => a.productId - b.productId));
    } catch (err) {
      console.error(err);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchSuppliers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/supplier`, { headers: authHeaders() });
      if (res.ok) setSuppliers(await res.json());
    } catch (err) {
      console.error("Failed to load suppliers", err);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
    fetchSuppliers();
  }, [fetchProducts, fetchSuppliers]);

  const supplierName = (p) =>
    p.supplierName || suppliers.find((s) => s.supplierId === p.supplierId)?.name || (p.supplierId ? `#${p.supplierId}` : "—");

  const lowStockCount = products.filter((p) => Number(p.quantity) <= LOW_STOCK).length;
  const unavailableCount = products.filter((p) => !p.isAvailable).length;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => {
      if (lowStockOnly && Number(p.quantity) > LOW_STOCK) return false;
      if (category !== "all" && p.category !== category) return false;
      return !term || p.name.toLowerCase().includes(term) || (p.description || "").toLowerCase().includes(term);
    });
  }, [products, search, category, lowStockOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageProducts = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const resetPage = () => setCurrentPage(1);

  /* ---------------- FORM ---------------- */
  const validateForm = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Product name is required";
    if (!form.description.trim()) e.description = "Description is required";
    if (!form.price) e.price = "Price is required";
    else if (Number(form.price) <= 0) e.price = "Price must be greater than 0";
    if (form.quantity === "" || form.quantity === null) e.quantity = "Quantity is required";
    else if (Number(form.quantity) < 0) e.quantity = "Quantity cannot be negative";
    if (!form.category) e.category = "Please select a category";
    if (!form.supplierId) e.supplierId = "Please select a supplier";
    if (!isEditing && !fileRef.current?.files?.length) e.image = "Product image is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const openAdd = () => {
    setIsEditing(false);
    setEditingId(null);
    setForm({ ...EMPTY_FORM, supplierId: suppliers[0]?.supplierId ?? "" });
    setErrors({});
    setImagePreview(null);
    setShowModal(true);
  };

  const openEdit = (p) => {
    setIsEditing(true);
    setEditingId(p.productId);
    setForm({
      name: p.name || "",
      description: p.description || "",
      price: p.price ?? "",
      category: p.category || "",
      quantity: p.quantity ?? 0,
      supplierId: p.supplierId ?? "",
      file: null,
    });
    setErrors({});
    setImagePreview(p.imageUrl || null);
    setShowModal(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setForm((f) => ({ ...f, file }));
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const buildFormData = () => {
    const fd = new FormData();
    fd.append("Name", form.name.trim());
    fd.append("Description", form.description || "");
    fd.append("Price", Number(form.price));
    fd.append("Category", form.category);
    fd.append("Quantity", Number(form.quantity));
    fd.append("SupplierId", Number(form.supplierId));
    if (form.file) fd.append("File", form.file);
    return fd;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSaving(true);
    try {
      let res;
      if (isEditing) {
        res = form.file
          ? await fetch(`${API_URL}/product/${editingId}`, { method: "PUT", headers: authHeaders(), body: buildFormData() })
          : await fetch(`${API_URL}/product/${editingId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json", ...authHeaders() },
              body: JSON.stringify({
                Name: form.name.trim(),
                Description: form.description || "",
                Price: Number(form.price),
                Category: form.category,
                Quantity: Number(form.quantity),
                SupplierId: Number(form.supplierId),
                ImageUrl: imagePreview,
              }),
            });
      } else {
        res = await fetch(`${API_URL}/product`, { method: "POST", headers: authHeaders(), body: buildFormData() });
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || "Failed to save product");
      }

      toast.success(isEditing ? "Product updated" : "Product added");
      setShowModal(false);
      fetchProducts();
    } catch (err) {
      console.error(err);
      toast.error(err.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- ACTIONS ---------------- */
  const toggleAvailability = async (p) => {
    try {
      const res = await fetch(`${API_URL}/product/${p.productId}/availability`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ isAvailable: !p.isAvailable }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || "Failed to update availability");
      }
      toast.success(`${p.name} is now ${p.isAvailable ? "hidden from" : "visible in"} the shop`);
      setProducts((prev) => prev.map((x) => (x.productId === p.productId ? { ...x, isAvailable: !p.isAvailable } : x)));
    } catch (err) {
      console.error(err);
      toast.error(err.message);
    }
  };

  const confirmDelete = async () => {
    const p = deleteTarget;
    try {
      const res = await fetch(`${API_URL}/product/${p.productId}`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || "Delete failed");
      }
      toast.success(`"${p.name}" deleted`);
      setDeleteTarget(null);
      fetchProducts();
    } catch (err) {
      console.error(err);
      toast.error(err.message);
    }
  };

  const stockBadge = (p) => {
    const q = Number(p.quantity) || 0;
    if (q === 0) return <StatusBadge tone="danger">Out of stock</StatusBadge>;
    if (q <= LOW_STOCK) return <StatusBadge tone="warning">Low · {q}</StatusBadge>;
    return <span className="strong">{q}</span>;
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Products"
        subtitle="Manage the catalogue, stock levels and what customers can see."
        actions={
          <>
            <Button variant="secondary" onClick={fetchProducts}>Refresh</Button>
            <Button onClick={openAdd}><FiPlus aria-hidden="true" /> Add product</Button>
          </>
        }
      />

      <section className="adm-stats" aria-label="Catalogue figures">
        <StatCard icon={<FiBox />} label="Products" value={loading ? "—" : products.length} />
        <StatCard
          icon={<FiAlertTriangle />}
          label={lowStockOnly ? `Low stock (≤ ${LOW_STOCK}) · showing only these` : `Low stock (≤ ${LOW_STOCK}) · click to filter`}
          value={loading ? "—" : lowStockCount}
          tone={lowStockCount > 0 ? "warning" : undefined}
          active={lowStockOnly}
          onClick={() => {
            setLowStockOnly((v) => !v);
            resetPage();
          }}
        />
        <StatCard icon={<FiSlash />} label="Hidden from shop" value={loading ? "—" : unavailableCount} />
      </section>

      <div className="adm-toolbar">
        <input
          type="search"
          className="ui-input adm-search"
          placeholder="Search products…"
          aria-label="Search products"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            resetPage();
          }}
        />
        <FilterChips
          options={[{ value: "all", label: "All" }, ...CATEGORIES]}
          value={category}
          onChange={(v) => {
            setCategory(v);
            resetPage();
          }}
          label="Category"
        />
      </div>

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="num">Price</th>
              <th>Stock</th>
              <th>Supplier</th>
              <th>Status</th>
              <th className="actions"><span className="visually-hidden">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {pageProducts.length === 0 ? (
              <tr>
                <td colSpan={6} className="adm-empty">{loading ? "Loading products…" : "No products match your filters"}</td>
              </tr>
            ) : (
              pageProducts.map((p) => (
                <tr key={p.productId} className={p.isAvailable ? "" : "is-dimmed"}>
                  <td>
                    <span className="product-cell">
                      <img
                        className="adm-thumb"
                        src={p.imageUrl || PLACEHOLDER_IMG}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.src = PLACEHOLDER_IMG;
                        }}
                      />
                      <span>
                        <span className="strong">{p.name}</span>
                        <span className="adm-sub">{p.category}</span>
                      </span>
                    </span>
                  </td>
                  <td className="num">{formatMoney(p.price)}</td>
                  <td>{stockBadge(p)}</td>
                  <td className="muted">{supplierName(p)}</td>
                  <td><StatusBadge tone={p.isAvailable ? "success" : "neutral"}>{p.isAvailable ? "Visible" : "Hidden"}</StatusBadge></td>
                  <td className="actions">
                    <Button size="sm" variant="secondary" onClick={() => openEdit(p)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleAvailability(p)}>
                      {p.isAvailable ? "Hide" : "Show"}
                    </Button>
                    <Button size="sm" variant="ghost" className="btn-danger-text" onClick={() => setDeleteTarget(p)}>
                      Delete
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination page={currentPage} totalPages={totalPages} onChange={setCurrentPage} />

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={isEditing ? "Edit product" : "Add product"}
        size="lg"
        closeOnOverlay={false}
        footer={
          <>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" form="product-form" loading={saving}>
              {isEditing ? "Save changes" : "Add product"}
            </Button>
          </>
        }
      >
        <form id="product-form" className="product-form" onSubmit={handleSubmit} noValidate>
          <label className="form-field">
            Name
            <input name="name" value={form.name} onChange={handleFormChange} />
            {errors.name && <span className="form-error">{errors.name}</span>}
          </label>

          <label className="form-field product-form__wide">
            Description
            <textarea name="description" value={form.description} onChange={handleFormChange} rows={3} />
            {errors.description && <span className="form-error">{errors.description}</span>}
          </label>

          <label className="form-field">
            Price (R)
            <input name="price" type="number" step="0.01" min="0" value={form.price} onChange={handleFormChange} />
            {errors.price && <span className="form-error">{errors.price}</span>}
          </label>

          <label className="form-field">
            Quantity in stock
            <input name="quantity" type="number" min="0" value={form.quantity} onChange={handleFormChange} />
            {errors.quantity && <span className="form-error">{errors.quantity}</span>}
          </label>

          <label className="form-field">
            Category
            <select name="category" value={form.category} onChange={handleFormChange}>
              <option value="">Select a category</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            {errors.category && <span className="form-error">{errors.category}</span>}
          </label>

          <label className="form-field">
            Supplier
            <select name="supplierId" value={form.supplierId} onChange={handleFormChange}>
              <option value="">Select a supplier</option>
              {suppliers.map((s) => (
                <option key={s.supplierId} value={s.supplierId}>{s.name}</option>
              ))}
            </select>
            {errors.supplierId && <span className="form-error">{errors.supplierId}</span>}
          </label>

          <label className="form-field product-form__wide">
            Product image {isEditing && <span className="muted-text">(leave empty to keep the current one)</span>}
            <input ref={fileRef} type="file" accept="image/*" onChange={handleFileSelect} />
            {errors.image && <span className="form-error">{errors.image}</span>}
          </label>

          {imagePreview && (
            <div className="preview-wrap product-form__wide">
              <img src={imagePreview} alt="Selected product" />
            </div>
          )}
        </form>
      </Modal>

      <DeleteConfirmPopup
        show={Boolean(deleteTarget)}
        message={`"${deleteTarget?.name}" will be permanently removed from the catalogue.`}
        onDelete={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
