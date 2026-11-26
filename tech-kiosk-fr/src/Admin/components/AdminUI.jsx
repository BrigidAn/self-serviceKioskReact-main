import React from "react";
import { Button } from "../../components/ui";
import "../admin-ui.css";

/** Page title, optional subtitle and right-aligned action buttons. */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="adm-header">
      <div>
        <h1 className="adm-header__title">{title}</h1>
        {subtitle && <p className="adm-header__subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="adm-header__actions">{actions}</div>}
    </header>
  );
}

/** KPI card. Pass onClick to make it a toggle (e.g. a filter). */
export function StatCard({ icon, label, value, tone, active, onClick }) {
  const className = `adm-stat ${tone ? `adm-stat--${tone}` : ""} ${active ? "is-active" : ""}`;
  const content = (
    <>
      {icon && <span className="adm-stat__icon" aria-hidden="true">{icon}</span>}
      <span>
        <span className="adm-stat__value">{value}</span>
        <span className="adm-stat__label">{label}</span>
      </span>
    </>
  );

  return onClick ? (
    <button type="button" className={className} onClick={onClick} aria-pressed={Boolean(active)}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

/** Single-select filter chips. options: [{ value, label }] */
export function FilterChips({ options, value, onChange, label = "Filter" }) {
  return (
    <div className="adm-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={`adm-chip ${value === o.value ? "is-active" : ""}`}
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const STATUS_TONES = {
  completed: "success",
  paid: "success",
  available: "success",
  admin: "info",
  pending: "warning",
  unpaid: "warning",
  "low stock": "warning",
  unavailable: "danger",
  "out of stock": "danger",
  failed: "danger",
};

/** Colored status pill; the tone is picked from the text unless given. */
export function StatusBadge({ children, tone }) {
  const key = String(children ?? "").toLowerCase();
  return <span className={`adm-badge adm-badge--${tone || STATUS_TONES[key] || "neutral"}`}>{children}</span>;
}

/** Compact pagination: Prev · 1 2 3 · Next */
export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="adm-pagination" aria-label="Pagination">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Prev
      </Button>
      <span className="adm-pagination__info">
        Page {page} of {totalPages}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next →
      </Button>
    </nav>
  );
}

export const formatMoney = (n) =>
  `R ${Number(n || 0).toLocaleString("en-ZA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatDate = (d) =>
  new Date(d).toLocaleString("en-ZA", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
