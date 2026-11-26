import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { FiMenu } from "react-icons/fi";
import Sidebar from "../components/AdminSidebar/Sidebar";
import "./AdminLayout.css";
import "./admin-ui.css";

/** Shell for every admin page: sidebar (drawer on small screens) + scrollable content. */
export default function AdminLayout({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile drawer whenever the page changes.
  useEffect(() => setDrawerOpen(false), [pathname]);

  return (
    <div className="admin-shell">
      <Sidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} />

      <div className="admin-body">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-topbar__menu"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            aria-expanded={drawerOpen}
          >
            <FiMenu />
          </button>
          <span className="admin-topbar__brand">
            Tech<span>Shack</span> <small>Admin</small>
          </span>
        </header>

        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
