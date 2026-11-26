import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import AdminLayout from "../AdminLayout";
import { PageHeader, Pagination, StatusBadge, formatMoney } from "../components/AdminUI";
import { Button } from "../../components/ui";
import { API_URL, authHeaders } from "../../api/config";
import "./ShopforUsers.css";

const PAGE_SIZE = 8;
const DELIVERY_FEE = 80;
const PLACEHOLDER_IMG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44'><rect width='44' height='44' fill='%23cfd8dc'/></svg>";

const readJson = async (res) => {
  const text = await res.text();
  return text ? JSON.parse(text) : null;
};

export default function ShopForUser() {
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [cart, setCart] = useState([]);
  const [account, setAccount] = useState(null);
  const [search, setSearch] = useState("");
  const [quantityMap, setQuantityMap] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [deliveryMethod, setDeliveryMethod] = useState("pickup");
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  /* ---------------- DATA ---------------- */
  const fetchUsers = useCallback(async () => {
    const res = await fetch(`${API_URL}/admin/users?page=1&pageSize=500`, { headers: authHeaders() });
    const data = await readJson(res);
    // only customers can be shopped for
    setUsers((data?.data || []).filter((u) => !(u.roles || []).includes("Admin")));
  }, []);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/product`, { headers: authHeaders() });
      const data = await readJson(res);
      setProducts(Array.isArray(data) ? data : data?.data || []);
    } catch {
      toast.error("Failed to load products");
    }
  }, []);

  const fetchCartAndAccount = useCallback(async (userId) => {
    if (!userId) return;
    try {
      const [cartRes, accRes] = await Promise.all([
        fetch(`${API_URL}/admin/cart/summary/${userId}`, { headers: authHeaders() }),
        fetch(`${API_URL}/user/account/${userId}`, { headers: authHeaders() }),
      ]);
      const cartData = cartRes.ok ? await readJson(cartRes) : null;
      setCart(cartData?.items || []);
      setAccount(accRes.ok ? await readJson(accRes) : null);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load the customer's cart or wallet");
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetchProducts();
  }, [fetchUsers, fetchProducts]);

  useEffect(() => {
    setCart([]);
    setAccount(null);
    if (selectedUserId) fetchCartAndAccount(selectedUserId);
  }, [selectedUserId, fetchCartAndAccount]);

  const selectedUser = users.find((u) => u.id === Number(selectedUserId));

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((p) => !term || p.name.toLowerCase().includes(term) || (p.category || "").toLowerCase().includes(term));
  }, [products, search]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const pageProducts = filteredProducts.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const itemsTotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const fee = deliveryMethod === "delivery" ? DELIVERY_FEE : 0;
  const grandTotal = itemsTotal + fee;
  const balance = Number(account?.balance ?? 0);
  const canAfford = balance >= grandTotal;

  /* ---------------- CART ---------------- */
  const addToCart = async (product) => {
    if (!selectedUserId) return toast.warning("Choose a customer first");
    const qty = quantityMap[product.productId] || 1;
    if (qty > product.quantity) return toast.error(`Only ${product.quantity} in stock`);

    try {
      const res = await fetch(`${API_URL}/admin/cart/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ userId: Number(selectedUserId), productId: product.productId, quantity: qty }),
      });
      const data = await readJson(res).catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not add to cart");

      toast.success(`${product.name} × ${qty} added`);
      setQuantityMap((prev) => ({ ...prev, [product.productId]: 1 }));
      await Promise.all([fetchCartAndAccount(selectedUserId), fetchProducts()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const removeFromCart = async (cartItemId) => {
    try {
      const res = await fetch(`${API_URL}/admin/cart/remove/${cartItemId}`, { method: "DELETE", headers: authHeaders() });
      if (!res.ok) throw new Error("Could not remove the item");
      await Promise.all([fetchCartAndAccount(selectedUserId), fetchProducts()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCheckout = async () => {
    if (!cart.length) return toast.warning("The cart is empty");
    if (!canAfford) return toast.error("The customer's balance is too low");

    setCheckoutLoading(true);
    try {
      const res = await fetch(`${API_URL}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ userId: Number(selectedUserId), deliveryMethod }),
      });
      const data = await readJson(res).catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Checkout failed");

      toast.success(`Order placed for ${selectedUser?.name} · ${formatMoney(data?.totalAmount ?? grandTotal)} charged`);
      await Promise.all([fetchCartAndAccount(selectedUserId), fetchProducts()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <AdminLayout>
      <PageHeader
        title="Shop for a customer"
        subtitle="Build an order at the counter and charge it to the customer's wallet."
        actions={
          <Button
            variant="secondary"
            onClick={() => {
              fetchUsers();
              fetchProducts();
              if (selectedUserId) fetchCartAndAccount(selectedUserId);
            }}
          >
            Refresh
          </Button>
        }
      />

      <div className="shop-grid">
        <section>
          <div className="adm-toolbar">
            <select
              className="adm-select shop-customer"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              aria-label="Customer"
            >
              <option value="">Choose a customer…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email})
                </option>
              ))}
            </select>
            <input
              type="search"
              className="ui-input adm-search"
              placeholder="Search products…"
              aria-label="Search products"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num">Price</th>
                  <th>Stock</th>
                  <th>Qty</th>
                  <th className="actions"><span className="visually-hidden">Add</span></th>
                </tr>
              </thead>
              <tbody>
                {pageProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="adm-empty">No products found</td>
                  </tr>
                ) : (
                  pageProducts.map((p) => {
                    const unavailable = !p.isAvailable || p.quantity <= 0;
                    return (
                      <tr key={p.productId} className={unavailable ? "is-dimmed" : ""}>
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
                        <td>{unavailable ? <StatusBadge tone="danger">Unavailable</StatusBadge> : p.quantity}</td>
                        <td>
                          <input
                            className="qty-input"
                            type="number"
                            min="1"
                            max={p.quantity}
                            value={quantityMap[p.productId] || 1}
                            disabled={unavailable}
                            aria-label={`Quantity of ${p.name}`}
                            onChange={(e) =>
                              setQuantityMap((prev) => ({
                                ...prev,
                                [p.productId]: Math.min(Math.max(Number(e.target.value) || 1, 1), p.quantity),
                              }))
                            }
                          />
                        </td>
                        <td className="actions">
                          <Button size="sm" disabled={unavailable || !selectedUserId} onClick={() => addToCart(p)}>
                            <FiPlus aria-hidden="true" /> Add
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
        </section>

        <aside className="adm-panel shop-cart" aria-label="Customer cart">
          <h2 className="adm-panel__title">
            {selectedUser ? `${selectedUser.name}'s cart` : "Cart"}
          </h2>

          {!selectedUser ? (
            <p className="muted-text">Choose a customer to start an order.</p>
          ) : (
            <>
              <p className="shop-balance">
                Wallet balance <strong>{formatMoney(balance)}</strong>
              </p>

              {cart.length === 0 ? (
                <p className="muted-text">No items yet. Add products from the list.</p>
              ) : (
                <ul className="shop-cart__items">
                  {cart.map((i) => (
                    <li key={i.cartItemId}>
                      <span>
                        {i.productName}
                        <span className="adm-sub">{i.quantity} × {formatMoney(i.unitPrice)}</span>
                      </span>
                      <span className="shop-cart__line">
                        {formatMoney(i.unitPrice * i.quantity)}
                        <button
                          type="button"
                          className="shop-cart__remove"
                          onClick={() => removeFromCart(i.cartItemId)}
                          aria-label={`Remove ${i.productName}`}
                        >
                          <FiTrash2 />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <fieldset className="shop-delivery">
                <legend className="visually-hidden">Delivery method</legend>
                {["pickup", "delivery"].map((m) => (
                  <label key={m} className={`shop-delivery__option ${deliveryMethod === m ? "is-active" : ""}`}>
                    <input type="radio" name="delivery" value={m} checked={deliveryMethod === m} onChange={() => setDeliveryMethod(m)} />
                    {m === "pickup" ? "Pickup (free)" : `Delivery (${formatMoney(DELIVERY_FEE)})`}
                  </label>
                ))}
              </fieldset>

              <dl className="shop-totals">
                <div><dt>Items</dt><dd>{formatMoney(itemsTotal)}</dd></div>
                <div><dt>Delivery</dt><dd>{formatMoney(fee)}</dd></div>
                <div className="shop-totals__grand"><dt>Total</dt><dd>{formatMoney(grandTotal)}</dd></div>
                <div><dt>Balance after</dt><dd className={canAfford ? "" : "shop-short"}>{formatMoney(balance - grandTotal)}</dd></div>
              </dl>

              {!canAfford && cart.length > 0 && (
                <p className="form-error">Balance is {formatMoney(grandTotal - balance)} short. Top up the wallet under Users first.</p>
              )}

              <Button block size="lg" loading={checkoutLoading} disabled={!cart.length || !canAfford} onClick={handleCheckout}>
                Charge {formatMoney(grandTotal)}
              </Button>
            </>
          )}
        </aside>
      </div>
    </AdminLayout>
  );
}
