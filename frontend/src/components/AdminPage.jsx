import React, { useEffect, useState } from "react";
import { apiRequest, formatINR } from "../api";

export default function AdminPage({ categories, onRefreshCategories, showToast }) {
  const [tab, setTab] = useState("overview");
  const [metrics, setMetrics] = useState(null);
  const [charts, setCharts] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [itemFilter, setItemFilter] = useState("all"); // all | pending | approved | rejected
  const [rentals, setRentals] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedUserDetail, setSelectedUserDetail] = useState(null);
  const [loadingUserDetail, setLoadingUserDetail] = useState(false);

  const [catForm, setCatForm] = useState({
    id: null,
    name: "",
    description: "",
    icon: "bi-box-seam",
  });

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [ov, uRes, iRes, rRes, dRes, repRes] = await Promise.all([
        apiRequest("/api/admin/overview"),
        apiRequest("/api/admin/users"),
        apiRequest("/api/admin/items"),
        apiRequest("/api/admin/rentals"),
        apiRequest("/api/admin/disputes"),
        apiRequest("/api/admin/reports"),
      ]);
      setMetrics(ov.metrics);
      setCharts(ov.charts);
      setUsers(uRes.users || []);
      setItems(iRes.items || []);
      setRentals(rRes.rentals || []);
      setDisputes(dRes.disputes || []);
      setReports(repRes.reports || []);
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const openUserDetail = async (userId) => {
    setLoadingUserDetail(true);
    setSelectedUserDetail({ loading: true });
    try {
      const data = await apiRequest(`/api/admin/users/${userId}`);
      setSelectedUserDetail(data);
    } catch (err) {
      showToast(err.message, "danger");
      setSelectedUserDetail(null);
    } finally {
      setLoadingUserDetail(false);
    }
  };

  const userAction = async (userId, action, note = "") => {
    try {
      await apiRequest(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ action, note }),
      });
      showToast(`User updated (${action.replace("_", " ")}).`, "success");
      await loadAdminData();
      if (selectedUserDetail?.user?.id === userId) {
        openUserDetail(userId);
      }
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const itemAction = async (itemId, action, askNote = false) => {
    let note = "";
    if (askNote) {
      const input = window.prompt("Optional note/reason for item owner:", "");
      if (input === null) return;
      note = input;
    }
    try {
      await apiRequest(`/api/admin/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ action, note }),
      });
      showToast(
        action === "approve"
          ? "Rental listing confirmed and approved!"
          : `Listing updated (${action}).`,
        action === "approve" ? "success" : "info"
      );
      loadAdminData();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const resolveDispute = async (d, penalizeUser) => {
    const deductionStr = window.prompt(
      "Enter deposit deduction amount (₹):",
      String(d.claimed_amount || 0)
    );
    if (deductionStr === null) return;
    const note = window.prompt("Resolution note:", "Reviewed evidence and finalized settlement.");
    if (note === null) return;
    try {
      await apiRequest(`/api/admin/disputes/${d.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "resolved",
          resolved_deduction: Number(deductionStr || 0),
          resolution_note: note,
          penalize_user: penalizeUser,
        }),
      });
      showToast("Dispute resolved.", "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const handleReport = async (rep, options) => {
    try {
      await apiRequest(`/api/admin/reports/${rep.id}`, {
        method: "PATCH",
        body: JSON.stringify(options),
      });
      showToast("Report updated.", "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const saveCategory = async (e) => {
    e.preventDefault();
    try {
      if (catForm.id) {
        await apiRequest(`/api/categories/${catForm.id}`, {
          method: "PUT",
          body: JSON.stringify(catForm),
        });
        showToast("Category updated.", "success");
      } else {
        await apiRequest("/api/categories", {
          method: "POST",
          body: JSON.stringify(catForm),
        });
        showToast("Category added.", "success");
      }
      setCatForm({ id: null, name: "", description: "", icon: "bi-box-seam" });
      onRefreshCategories?.();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const deleteCategory = async (catId) => {
    try {
      await apiRequest(`/api/categories/${catId}`, { method: "DELETE" });
      showToast("Category removed.", "info");
      onRefreshCategories?.();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const pendingItemsCount = items.filter(
    (i) => i.approval_status === "pending" && i.availability_status !== "removed"
  ).length;
  const pendingUsersCount = users.filter((u) => u.student_id_status === "pending").length;
  const openIssuesCount =
    disputes.filter((d) => d.status === "open").length +
    reports.filter((r) => r.status === "open").length;

  const filteredItems = items.filter((i) => {
    if (itemFilter === "all") return true;
    if (itemFilter === "removed") return i.availability_status === "removed";
    return i.approval_status === itemFilter && i.availability_status !== "removed";
  });

  // Visualization helpers
  const funnel = charts?.verification_funnel || {};
  const totalStu = Math.max(funnel.total_students || 1, 1);
  const verifiedPct = Math.round(((funnel.fully_verified || 0) / totalStu) * 100);
  const donutDash = 2 * Math.PI * 44;
  const donutOffset = donutDash - (verifiedPct / 100) * donutDash;

  const rentalEntries = Object.entries(charts?.rental_breakdown || {});
  const maxRentalCount = Math.max(...rentalEntries.map(([, c]) => c), 1);
  const catBreakdown = charts?.category_breakdown || [];
  const maxCatCount = Math.max(...catBreakdown.map((c) => c.count), 1);

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <div>
          <span className="badge bg-dark mb-1">Dedicated Administrator Portal</span>
          <h3 className="fw-bold mb-1">RentMate Admin Dashboard & Analytics</h3>
          <p className="text-muted small mb-0">
            Approve rental listings, inspect full user & Aadhaar records, monitor rentals, and
            resolve disputes.
          </p>
        </div>
        <button className="btn btn-outline-primary btn-sm" onClick={loadAdminData}>
          <i className="bi bi-arrow-clockwise me-1"></i>Refresh Data
        </button>
      </div>

      <div className="rm-admin-shell">
        {/* Modern Desktop Sidebar (collapses cleanly on mobile) */}
        <aside className="rm-admin-sidebar shadow-sm">
          <div className="small text-uppercase text-secondary fw-semibold px-2 mb-2">
            Admin Navigation
          </div>
          <div className="d-flex flex-column gap-1">
            {[
              { id: "overview", label: "Dashboard & Charts", icon: "bi-bar-chart-line" },
              {
                id: "items",
                label: "Listing Approvals",
                icon: "bi-check2-square",
                badge: pendingItemsCount,
              },
              {
                id: "users",
                label: "Users & Aadhaar",
                icon: "bi-people",
                badge: pendingUsersCount,
              },
              { id: "rentals", label: "Rentals & Ledger", icon: "bi-arrow-left-right" },
              {
                id: "disputes",
                label: "Disputes & Reports",
                icon: "bi-shield-exclamation",
                badge: openIssuesCount,
              },
              { id: "categories", label: "Categories", icon: "bi-tags" },
            ].map((item) => (
              <button
                key={item.id}
                className={`rm-admin-nav-btn ${tab === item.id ? "active" : ""}`}
                onClick={() => setTab(item.id)}
              >
                <span>
                  <i className={`bi ${item.icon} me-2`}></i>
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="badge bg-warning text-dark rounded-pill">{item.badge}</span>
                )}
              </button>
            ))}
          </div>
        </aside>

        {/* Main Workspace */}
        <section>
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary"></div>
            </div>
          ) : (
            <>
              {tab === "overview" && metrics && (
                <div className="d-flex flex-column gap-4">
                  {/* KPI Cards */}
                  <div className="row g-3">
                    {[
                      {
                        label: "Total Students",
                        val: metrics.users_total,
                        icon: "bi-people",
                        color: "primary",
                      },
                      {
                        label: "Aadhaar Authenticated",
                        val: metrics.aadhaar_verified_users,
                        icon: "bi-person-vcard",
                        color: "success",
                      },
                      {
                        label: "Pending Listing Approvals",
                        val: metrics.pending_item_approvals,
                        icon: "bi-hourglass-top",
                        color: "warning",
                        onClick: () => {
                          setItemFilter("pending");
                          setTab("items");
                        },
                      },
                      {
                        label: "Approved Active Items",
                        val: metrics.items_active,
                        icon: "bi-box-seam",
                        color: "info",
                      },
                      {
                        label: "Active Rentals",
                        val: metrics.rentals_active,
                        icon: "bi-lightning",
                        color: "primary",
                      },
                      {
                        label: "Pending ID Reviews",
                        val: metrics.pending_verifications,
                        icon: "bi-card-checklist",
                        color: "warning",
                      },
                      {
                        label: "Rental Volume",
                        val: formatINR(metrics.total_rental_volume),
                        icon: "bi-currency-rupee",
                        color: "success",
                      },
                      {
                        label: "Held Escrow Deposits",
                        val: formatINR(metrics.held_deposits),
                        icon: "bi-safe",
                        color: "dark",
                      },
                    ].map((m, idx) => (
                      <div className="col-sm-6 col-xl-3" key={idx}>
                        <div
                          className={`card rm-stat-card shadow-sm p-3 h-100 ${
                            m.onClick ? "cursor-pointer" : ""
                          }`}
                          onClick={m.onClick}
                        >
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <span className="text-muted small fw-semibold">{m.label}</span>
                            <i className={`bi ${m.icon} text-${m.color} fs-5`}></i>
                          </div>
                          <div className="fs-3 fw-bold">{m.val}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Visualizations Row */}
                  <div className="row g-4">
                    {/* Verification Funnel + Donut */}
                    <div className="col-lg-6">
                      <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                        <h6 className="fw-bold mb-3">
                          <i className="bi bi-pie-chart-fill text-primary me-2"></i>
                          Verification & Aadhaar Authentication Funnel
                        </h6>
                        <div className="row align-items-center g-3">
                          <div className="col-sm-4 text-center">
                            <svg width="112" height="112" viewBox="0 0 112 112">
                              <circle
                                cx="56"
                                cy="56"
                                r="44"
                                fill="none"
                                stroke="#e2e8f0"
                                strokeWidth="12"
                              />
                              <circle
                                cx="56"
                                cy="56"
                                r="44"
                                fill="none"
                                stroke="#16a34a"
                                strokeWidth="12"
                                strokeDasharray={donutDash}
                                strokeDashoffset={donutOffset}
                                strokeLinecap="round"
                                transform="rotate(-90 56 56)"
                              />
                              <text
                                x="56"
                                y="54"
                                textAnchor="middle"
                                fontSize="20"
                                fontWeight="700"
                                fill="#0f172a"
                              >
                                {verifiedPct}%
                              </text>
                              <text
                                x="56"
                                y="70"
                                textAnchor="middle"
                                fontSize="10"
                                fill="#64748b"
                              >
                                Verified
                              </text>
                            </svg>
                          </div>
                          <div className="col-sm-8">
                            {[
                              { label: "Gmail / Email Verified", val: funnel.email_verified || 0, color: "bg-info" },
                              { label: "Mobile SMS Verified", val: funnel.phone_verified || 0, color: "bg-primary" },
                              { label: "Aadhaar e-KYC OTP", val: funnel.aadhaar_verified || 0, color: "bg-success" },
                              { label: "Fully Approved Students", val: funnel.fully_verified || 0, color: "bg-dark" },
                            ].map((row, idx) => (
                              <div className="mb-2" key={idx}>
                                <div className="d-flex justify-content-between small mb-1">
                                  <span>{row.label}</span>
                                  <strong>
                                    {row.val}/{funnel.total_students || 0}
                                  </strong>
                                </div>
                                <div className="progress" style={{ height: "7px" }}>
                                  <div
                                    className={`progress-bar ${row.color}`}
                                    style={{ width: `${Math.round((row.val / totalStu) * 100)}%` }}
                                  ></div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Rental Status Bar Visualization */}
                    <div className="col-lg-6">
                      <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                        <h6 className="fw-bold mb-3">
                          <i className="bi bi-bar-chart-fill text-success me-2"></i>
                          Rental Activity Breakdown
                        </h6>
                        {rentalEntries.length === 0 ? (
                          <div className="text-muted small">No rental records yet.</div>
                        ) : (
                          rentalEntries.map(([st, count]) => (
                            <div className="mb-3" key={st}>
                              <div className="d-flex justify-content-between small mb-1">
                                <span className="text-capitalize fw-semibold">{st}</span>
                                <strong>{count}</strong>
                              </div>
                              <div className="progress" style={{ height: "10px" }}>
                                <div
                                  className={`progress-bar ${
                                    st === "completed"
                                      ? "bg-success"
                                      : st === "active"
                                      ? "bg-primary"
                                      : st === "pending"
                                      ? "bg-warning"
                                      : st === "disputed"
                                      ? "bg-danger"
                                      : "bg-info"
                                  }`}
                                  style={{
                                    width: `${Math.round((count / maxRentalCount) * 100)}%`,
                                  }}
                                ></div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Listings by Category Visualization */}
                    <div className="col-12">
                      <div className="card border-0 shadow-sm rounded-4 p-4">
                        <h6 className="fw-bold mb-3">
                          <i className="bi bi-grid-3x3-gap-fill text-info me-2"></i>
                          Listings Distribution by Category
                        </h6>
                        <div className="row g-3">
                          {catBreakdown.map((c) => (
                            <div className="col-md-6" key={c.name}>
                              <div className="d-flex justify-content-between small mb-1">
                                <span className="fw-semibold">{c.name}</span>
                                <span>{c.count} item(s)</span>
                              </div>
                              <div className="progress" style={{ height: "9px" }}>
                                <div
                                  className="progress-bar bg-primary"
                                  style={{
                                    width: `${Math.round((c.count / maxCatCount) * 100)}%`,
                                  }}
                                ></div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {tab === "items" && (
                <div>
                  <div className="d-flex flex-wrap gap-2 mb-3">
                    {[
                      { id: "all", label: `All (${items.length})` },
                      { id: "pending", label: `Pending Approval (${pendingItemsCount})` },
                      {
                        id: "approved",
                        label: `Approved (${items.filter((i) => i.approval_status === "approved" && i.availability_status !== "removed").length})`,
                      },
                      {
                        id: "rejected",
                        label: `Rejected (${items.filter((i) => i.approval_status === "rejected").length})`,
                      },
                      {
                        id: "removed",
                        label: `Removed (${items.filter((i) => i.availability_status === "removed").length})`,
                      },
                    ].map((f) => (
                      <button
                        key={f.id}
                        className={`btn btn-sm rounded-pill ${
                          itemFilter === f.id ? "btn-primary" : "btn-outline-secondary bg-white"
                        }`}
                        onClick={() => setItemFilter(f.id)}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                    <div className="table-responsive">
                      <table className="table table-hover align-middle mb-0 small">
                        <thead className="table-light">
                          <tr>
                            <th>Item</th>
                            <th>Category</th>
                            <th>Owner</th>
                            <th>Price / Deposit</th>
                            <th>Admin Approval</th>
                            <th>Availability</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredItems.length === 0 ? (
                            <tr>
                              <td colSpan="7" className="text-center py-4 text-muted">
                                No items in this filter.
                              </td>
                            </tr>
                          ) : (
                            filteredItems.map((it) => (
                              <tr key={it.id}>
                                <td>
                                  <div className="fw-semibold">{it.name}</div>
                                  <div className="text-muted">{it.pickup_location}</div>
                                </td>
                                <td>{it.category_name}</td>
                                <td>{it.owner?.full_name}</td>
                                <td>
                                  {formatINR(it.daily_price)}/d · {formatINR(it.security_deposit)}
                                </td>
                                <td>
                                  <span
                                    className={`badge ${
                                      it.approval_status === "approved"
                                        ? "bg-success"
                                        : it.approval_status === "rejected"
                                        ? "bg-danger"
                                        : "bg-warning text-dark"
                                    }`}
                                  >
                                    {it.approval_status}
                                  </span>
                                </td>
                                <td>
                                  <span
                                    className={`badge ${
                                      it.availability_status === "removed"
                                        ? "bg-danger"
                                        : it.availability_status === "available"
                                        ? "bg-success-subtle text-success"
                                        : "bg-warning text-dark"
                                    }`}
                                  >
                                    {it.availability_status}
                                  </span>
                                </td>
                                <td>
                                  <div className="d-flex flex-wrap gap-1">
                                    {it.approval_status !== "approved" &&
                                      it.availability_status !== "removed" && (
                                        <button
                                          className="btn btn-success btn-sm"
                                          onClick={() => itemAction(it.id, "approve", false)}
                                        >
                                          Confirm & Approve
                                        </button>
                                      )}
                                    {it.approval_status === "pending" && (
                                      <button
                                        className="btn btn-outline-danger btn-sm"
                                        onClick={() => itemAction(it.id, "reject", true)}
                                      >
                                        Reject
                                      </button>
                                    )}
                                    {it.availability_status !== "removed" ? (
                                      <button
                                        className="btn btn-outline-secondary btn-sm"
                                        onClick={() => itemAction(it.id, "remove")}
                                      >
                                        Remove
                                      </button>
                                    ) : (
                                      <button
                                        className="btn btn-outline-success btn-sm"
                                        onClick={() => itemAction(it.id, "restore")}
                                      >
                                        Restore
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {tab === "users" && (
                <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 small">
                      <thead className="table-light">
                        <tr>
                          <th>Student</th>
                          <th>Student ID</th>
                          <th>Verification Checks</th>
                          <th>Account Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((u) => (
                          <tr key={u.id}>
                            <td>
                              <div className="fw-semibold">{u.full_name}</div>
                              <div className="text-muted">
                                {u.email} · {u.phone}
                              </div>
                              <div className="text-muted">
                                {u.institution_info} {u.department}
                              </div>
                            </td>
                            <td>
                              <code>{u.student_id_number}</code>
                              <div className="mt-1">
                                <span
                                  className={`badge ${
                                    u.student_id_status === "approved"
                                      ? "bg-success"
                                      : u.student_id_status === "pending"
                                      ? "bg-warning text-dark"
                                      : "bg-secondary"
                                  }`}
                                >
                                  ID: {u.student_id_status}
                                </span>
                              </div>
                            </td>
                            <td>
                              <div>Gmail: {u.email_verified ? "✓" : "✗"}</div>
                              <div>Phone: {u.phone_verified ? "✓" : "✗"}</div>
                              <div>
                                Aadhaar:{" "}
                                {u.aadhaar_verified ? (
                                  <span className="text-success">✓ {u.aadhaar_masked}</span>
                                ) : (
                                  <span className="text-muted">✗</span>
                                )}
                              </div>
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  u.account_status === "verified"
                                    ? "bg-success"
                                    : u.account_status === "suspended"
                                    ? "bg-danger"
                                    : "bg-warning text-dark"
                                }`}
                              >
                                {u.account_status}
                              </span>
                              <div className="text-muted mt-1">Violations: {u.violation_count}</div>
                            </td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                <button
                                  className="btn btn-outline-primary btn-sm"
                                  onClick={() => openUserDetail(u.id)}
                                >
                                  View All Details
                                </button>
                                {u.role !== "admin" && u.student_id_status !== "approved" && (
                                  <button
                                    className="btn btn-success btn-sm"
                                    onClick={() =>
                                      userAction(u.id, "approve_id", "Approved by admin")
                                    }
                                  >
                                    Approve ID
                                  </button>
                                )}
                                {u.role !== "admin" && u.student_id_status === "pending" && (
                                  <button
                                    className="btn btn-outline-danger btn-sm"
                                    onClick={() =>
                                      userAction(u.id, "reject_id", "ID unclear, please re-submit")
                                    }
                                  >
                                    Reject ID
                                  </button>
                                )}
                                {u.role !== "admin" && u.account_status !== "suspended" && (
                                  <button
                                    className="btn btn-outline-danger btn-sm"
                                    onClick={() => userAction(u.id, "suspend")}
                                  >
                                    Suspend
                                  </button>
                                )}
                                {u.role !== "admin" && u.account_status === "suspended" && (
                                  <button
                                    className="btn btn-outline-primary btn-sm"
                                    onClick={() => userAction(u.id, "activate")}
                                  >
                                    Reactivate
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "rentals" && (
                <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                  <div className="table-responsive">
                    <table className="table table-hover align-middle mb-0 small">
                      <thead className="table-light">
                        <tr>
                          <th>Agreement</th>
                          <th>Item</th>
                          <th>Renter → Owner</th>
                          <th>Dates</th>
                          <th>Total / Deposit</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rentals.map((r) => (
                          <tr key={r.id}>
                            <td>
                              <code>{r.agreement_code}</code>
                            </td>
                            <td className="fw-semibold">{r.item?.name}</td>
                            <td>
                              {r.renter?.full_name} → {r.owner?.full_name}
                            </td>
                            <td>
                              {r.start_date} to {r.end_date}
                            </td>
                            <td>
                              {formatINR(r.total_rental_amount)} /{" "}
                              {formatINR(r.security_deposit_amount)}
                            </td>
                            <td>
                              <span className="badge bg-primary">{r.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === "disputes" && (
                <div className="row g-4">
                  <div className="col-lg-6">
                    <h5 className="fw-bold mb-3">Damage & Rental Disputes</h5>
                    {disputes.length === 0 ? (
                      <div className="card p-4 border-0 shadow-sm text-muted small">
                        No disputes.
                      </div>
                    ) : (
                      disputes.map((d) => (
                        <div className="card border-0 shadow-sm rounded-4 p-3 mb-3" key={d.id}>
                          <div className="d-flex justify-content-between mb-1">
                            <strong>
                              {d.item_name} ({d.agreement_code})
                            </strong>
                            <span className="badge bg-dark">{d.status}</span>
                          </div>
                          <div className="small text-muted mb-2">
                            {d.reporter_name} vs {d.against_user_name} · Claim:{" "}
                            {formatINR(d.claimed_amount)}
                          </div>
                          <p className="small mb-2">{d.description}</p>
                          {d.status !== "resolved" && (
                            <div className="d-flex gap-2">
                              <button
                                className="btn btn-success btn-sm"
                                onClick={() => resolveDispute(d, false)}
                              >
                                Resolve Dispute
                              </button>
                              <button
                                className="btn btn-outline-danger btn-sm"
                                onClick={() => resolveDispute(d, true)}
                              >
                                Resolve + Add Violation
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="col-lg-6">
                    <h5 className="fw-bold mb-3">User & Listing Reports</h5>
                    {reports.length === 0 ? (
                      <div className="card p-4 border-0 shadow-sm text-muted small">
                        No reports.
                      </div>
                    ) : (
                      reports.map((rep) => (
                        <div className="card border-0 shadow-sm rounded-4 p-3 mb-3" key={rep.id}>
                          <div className="d-flex justify-content-between mb-1">
                            <strong>{rep.reason}</strong>
                            <span className="badge bg-secondary">{rep.status}</span>
                          </div>
                          <div className="small text-muted mb-2">
                            Reported by {rep.reporter_name} · Target:{" "}
                            {rep.target_item_name || rep.target_user_name}
                          </div>
                          <p className="small mb-2">{rep.details}</p>
                          {rep.status === "open" && (
                            <div className="d-flex flex-wrap gap-2">
                              <button
                                className="btn btn-outline-secondary btn-sm"
                                onClick={() =>
                                  handleReport(rep, {
                                    status: "dismissed",
                                    admin_action_note: "No policy violation",
                                  })
                                }
                              >
                                Dismiss
                              </button>
                              {rep.target_item_id && (
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() =>
                                    handleReport(rep, {
                                      status: "action_taken",
                                      remove_item: true,
                                      admin_action_note: "Listing removed",
                                    })
                                  }
                                >
                                  Remove Listing
                                </button>
                              )}
                              {rep.target_user_id && (
                                <button
                                  className="btn btn-outline-danger btn-sm"
                                  onClick={() =>
                                    handleReport(rep, {
                                      status: "action_taken",
                                      suspend_user: true,
                                      admin_action_note: "User suspended",
                                    })
                                  }
                                >
                                  Suspend User
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === "categories" && (
                <div className="row g-4">
                  <div className="col-md-5">
                    <div className="card border-0 shadow-sm rounded-4 p-4">
                      <h5 className="fw-bold mb-3">
                        {catForm.id ? "Edit Category" : "Add New Category"}
                      </h5>
                      <form onSubmit={saveCategory}>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Name *</label>
                          <input
                            type="text"
                            className="form-control"
                            value={catForm.name}
                            onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))}
                            required
                          />
                        </div>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Description</label>
                          <input
                            type="text"
                            className="form-control"
                            value={catForm.description}
                            onChange={(e) =>
                              setCatForm((p) => ({ ...p, description: e.target.value }))
                            }
                          />
                        </div>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold">
                            Bootstrap Icon Class
                          </label>
                          <input
                            type="text"
                            className="form-control"
                            value={catForm.icon}
                            onChange={(e) => setCatForm((p) => ({ ...p, icon: e.target.value }))}
                          />
                        </div>
                        <div className="d-flex gap-2">
                          <button className="btn btn-primary">
                            {catForm.id ? "Update" : "Create Category"}
                          </button>
                          {catForm.id && (
                            <button
                              type="button"
                              className="btn btn-outline-secondary"
                              onClick={() =>
                                setCatForm({
                                  id: null,
                                  name: "",
                                  description: "",
                                  icon: "bi-box-seam",
                                })
                              }
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </form>
                    </div>
                  </div>
                  <div className="col-md-7">
                    <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
                      <table className="table align-middle mb-0 small">
                        <thead className="table-light">
                          <tr>
                            <th>Category</th>
                            <th>Items</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {categories.map((c) => (
                            <tr key={c.id}>
                              <td>
                                <i className={`bi ${c.icon} me-2 text-primary`}></i>
                                <strong>{c.name}</strong>
                                <div className="text-muted">{c.description}</div>
                              </td>
                              <td>{c.item_count}</td>
                              <td>
                                <button
                                  className="btn btn-outline-primary btn-sm me-2"
                                  onClick={() =>
                                    setCatForm({
                                      id: c.id,
                                      name: c.name,
                                      description: c.description,
                                      icon: c.icon,
                                    })
                                  }
                                >
                                  Edit
                                </button>
                                <button
                                  className="btn btn-outline-danger btn-sm"
                                  onClick={() => deleteCategory(c.id)}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* Full User Details Modal for Admin */}
      {selectedUserDetail && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: "rgba(15, 23, 42, 0.6)" }}
        >
          <div className="modal-dialog modal-xl modal-dialog-scrollable">
            <div className="modal-content rounded-4 border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Full User Profile & Identity Record
                  {selectedUserDetail.user && ` — ${selectedUserDetail.user.full_name}`}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setSelectedUserDetail(null)}
                ></button>
              </div>
              <div className="modal-body p-4">
                {loadingUserDetail || selectedUserDetail.loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary"></div>
                  </div>
                ) : (
                  (() => {
                    const u = selectedUserDetail.user;
                    const uItems = selectedUserDetail.items || [];
                    const uRentals = selectedUserDetail.rentals || [];
                    const uTxns = selectedUserDetail.transactions || [];
                    const uDisputes = selectedUserDetail.disputes || [];
                    return (
                      <div className="row g-4 small">
                        <div className="col-md-6">
                          <div className="card bg-light border-0 rounded-3 p-3 h-100">
                            <h6 className="fw-bold mb-2">Personal & Academic Details</h6>
                            <div><strong>Full Name:</strong> {u.full_name}</div>
                            <div><strong>Email / Gmail:</strong> {u.email}</div>
                            <div><strong>Mobile:</strong> {u.phone}</div>
                            <div><strong>Student ID:</strong> <code>{u.student_id_number}</code></div>
                            <div><strong>Campus / Info:</strong> {u.institution_info || "—"}</div>
                            <div><strong>Department:</strong> {u.department || "—"}</div>
                            <div><strong>Account Status:</strong> {u.account_status}</div>
                            <div><strong>Rating:</strong> ★ {u.rating_avg} ({u.rating_count} reviews)</div>
                            <div><strong>Violations:</strong> {u.violation_count}</div>
                          </div>
                        </div>

                        <div className="col-md-6">
                          <div className="card bg-light border-0 rounded-3 p-3 h-100">
                            <h6 className="fw-bold mb-2">Aadhaar & Verification Documents</h6>
                            <div><strong>Mobile OTP:</strong> {u.phone_verified ? "Verified ✓" : "Pending"}</div>
                            <div><strong>Gmail / Email:</strong> {u.email_verified ? "Verified ✓" : "Pending"}</div>
                            <div>
                              <strong>Aadhaar Card:</strong>{" "}
                              {u.aadhaar_verified ? (
                                <span className="text-success fw-semibold">
                                  Authenticated ✓ ({u.aadhaar_masked})
                                </span>
                              ) : (
                                "Pending"
                              )}
                            </div>
                            {u.aadhaar_doc && (
                              <div>
                                <strong>Aadhaar Copy:</strong>{" "}
                                <a href={u.aadhaar_doc} target="_blank" rel="noreferrer">
                                  View Document
                                </a>
                              </div>
                            )}
                            <div><strong>Student ID Status:</strong> {u.student_id_status}</div>
                            {u.student_id_doc && (
                              <div>
                                <strong>Student ID Copy:</strong>{" "}
                                <a href={u.student_id_doc} target="_blank" rel="noreferrer">
                                  View Document
                                </a>
                              </div>
                            )}
                            {u.student_id_notes && (
                              <div><strong>ID Notes:</strong> {u.student_id_notes}</div>
                            )}
                          </div>
                        </div>

                        <div className="col-md-6">
                          <h6 className="fw-bold">Listed Items ({uItems.length})</h6>
                          {uItems.length === 0 ? (
                            <p className="text-muted">No listed items.</p>
                          ) : (
                            <ul className="list-group list-group-flush">
                              {uItems.map((it) => (
                                <li className="list-group-item px-0 d-flex justify-content-between" key={it.id}>
                                  <span>{it.name}</span>
                                  <span className="badge bg-secondary">{it.approval_status}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="col-md-6">
                          <h6 className="fw-bold">Rentals ({uRentals.length}) & Disputes ({uDisputes.length})</h6>
                          {uRentals.length === 0 ? (
                            <p className="text-muted">No rentals yet.</p>
                          ) : (
                            <ul className="list-group list-group-flush">
                              {uRentals.slice(0, 6).map((r) => (
                                <li className="list-group-item px-0 d-flex justify-content-between" key={r.id}>
                                  <span>
                                    <code>{r.agreement_code}</code> · {r.item?.name}
                                  </span>
                                  <span className="badge bg-primary">{r.status}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div className="col-12">
                          <h6 className="fw-bold">Recent Transactions ({uTxns.length})</h6>
                          {uTxns.length === 0 ? (
                            <p className="text-muted mb-0">No transactions yet.</p>
                          ) : (
                            <div className="table-responsive">
                              <table className="table table-sm mb-0">
                                <thead>
                                  <tr>
                                    <th>Ref</th>
                                    <th>Type</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {uTxns.slice(0, 6).map((t) => (
                                    <tr key={t.id}>
                                      <td><code>{t.reference_code}</code></td>
                                      <td>{t.txn_type}</td>
                                      <td>{formatINR(t.amount)}</td>
                                      <td>{t.status}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })()
                )}
              </div>
              <div className="modal-footer">
                {selectedUserDetail.user && selectedUserDetail.user.role !== "admin" && (
                  <>
                    {selectedUserDetail.user.student_id_status !== "approved" && (
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() =>
                          userAction(selectedUserDetail.user.id, "approve_id", "Approved by admin")
                        }
                      >
                        Approve Student ID
                      </button>
                    )}
                    {selectedUserDetail.user.account_status !== "suspended" ? (
                      <button
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => userAction(selectedUserDetail.user.id, "suspend")}
                      >
                        Suspend User
                      </button>
                    ) : (
                      <button
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => userAction(selectedUserDetail.user.id, "activate")}
                      >
                        Reactivate User
                      </button>
                    )}
                  </>
                )}
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedUserDetail(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
