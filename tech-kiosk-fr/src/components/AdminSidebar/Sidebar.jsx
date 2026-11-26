import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  FiBox,
  FiChevronsLeft,
  FiChevronsRight,
  FiFileText,
  FiGrid,
  FiLogOut,
  FiShoppingBag,
  FiShoppingCart,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { logout } from "../../utils/auth";
import "./Sidebar.css";

const MENU = [
  { name: "Dashboard", icon: <FiGrid />, path: "/admin/dashboard" },
  { name: "Orders", icon: <FiShoppingCart />, path: "/admin/orders" },
  { name: "Products", icon: <FiBox />, path: "/admin/products" },
  { name: "Users", icon: <FiUsers />, path: "/admin/users" },
  { name: "Shop for customer", icon: <FiShoppingBag />, path: "/admin/shop" },
  { name: "Transaction log", icon: <FiFileText />, path: "/admin/logs" },
];

/**
 * Admin navigation.
 * Desktop: fixed column, collapsible to icons. Small screens: off-canvas drawer (open/onClose from AdminLayout).
 */
export default function Sidebar({ open = false, onClose }) {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <>
      {open && <div className="sidebar-overlay" onClick={onClose} aria-hidden="true" />}

      <aside className={`sidebar ${collapsed ? "is-collapsed" : ""} ${open ? "is-open" : ""}`} aria-label="Admin navigation">
        <div className="sidebar__header">
          <span className="sidebar__brand">
            {collapsed ? (
              <span className="sidebar__brand-mark">T</span>
            ) : (
              <>
                Tech<span>Shack</span>
                <small>Admin</small>
              </>
            )}
          </span>
          <button type="button" className="sidebar__close" onClick={onClose} aria-label="Close menu">
            <FiX />
          </button>
        </div>

        <nav className="sidebar__nav">
          {MENU.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `sidebar__link ${isActive ? "is-active" : ""}`}
              title={collapsed ? item.name : undefined}
            >
              <span className="sidebar__icon">{item.icon}</span>
              <span className="sidebar__label">{item.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <button
            type="button"
            className="sidebar__link sidebar__collapse"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expand sidebar" : undefined}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <span className="sidebar__icon">{collapsed ? <FiChevronsRight /> : <FiChevronsLeft />}</span>
            <span className="sidebar__label">Collapse</span>
          </button>
          <button
            type="button"
            className="sidebar__link sidebar__logout"
            onClick={handleLogout}
            title={collapsed ? "Log out" : undefined}
          >
            <span className="sidebar__icon"><FiLogOut /></span>
            <span className="sidebar__label">Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
