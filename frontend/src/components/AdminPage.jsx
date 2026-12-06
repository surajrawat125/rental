import React, { useEffect, useState } from "react";
import { apiRequest, formatINR } from "../api";

export default function AdminPage({ categories, onRefreshCategories, showToast }) {
  const [tab, setTab] = useState("overview");
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [rentals, setRentals] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [catForm, setCatForm] = useState({ id: null, name: "", description: "", icon: "bi-box-seam" });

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

  const userAction = async (userId, action, note = "") => {
    try {
      await apiRequest(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ action, note }),
      });
      showToast(`User updated (${action.replace("_", " ")}).`, "success");
      loadAdminData();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const itemAction = async (itemId, action) => {
    try {
      await apiRequest(`/api/admin/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      showToast(`Item ${action}d.`, "info");
      loadAdminData();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const resolveDispute = async (d, penalizeUser) => {
    const deductionStr = window.prompt("Enter deposit deduction amount (₹):", String(d.claimed_amount || 0));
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

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Admin Management Console</h3>
          <p className="text-muted small mb-0">
            Verify students, moderate listings, monitor rentals, resolve disputes, and manage categories.
          </p>
        </div>
        <button className="btn btn-outline-primary btn-sm" onClick={loadAdminData}>
          <i className="bi bi-arrow-clockwise me-1"></i>Refresh Data
        </button>
      </div>

      <ul className="nav nav-pills mb-4 gap-2">
        {[
          { id: "overview", label: "System Monitoring" },
          { id: "users", label: `Users & Verifications (${users.filter((u) => u.student_id_status === "pending").length})` },
          { id: "items", label: `Items (${items.length})` },
          { id: "rentals", label: `Rentals (${rentals.length})` },
          { id: "disputes", label: `Disputes & Reports (${disputes.filter((d) => d.status === "open").length + reports.filter((r) => r.status === "open").length})` },
          { id: "categories", label: `Categories (${categories.length})` },
        ].map((t) => (
          <li className="nav-item" key={t.id}>
            <button
              className={`nav-link ${tab === t.id ? "active" : "bg-white border"}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary"></div>
        </div>
      ) : (
        <>
          {tab === "overview" && metrics && (
            <div className="row g-3">
              {[
                { label: "Total Students", val: metrics.users_total, icon: "bi-people", color: "primary" },
                { label: "Verified Students", val: metrics.users_verified, icon: "bi-patch-check", color: "success" },
                { label: "Pending ID Reviews", val: metrics.pending_verifications, icon: "bi-hourglass-split", color: "warning" },
                { label: "Active Listings", val: metrics.items_active, icon: "bi-box-seam", color: "info" },
                { label: "Total Rentals", val: metrics.rentals_total, icon: "bi-arrow-left-right", color: "dark" },
                { label: "Active Rentals Now", val: metrics.rentals_active, icon: "bi-lightning", color: "primary" },
                { label: "Open Disputes", val: metrics.open_disputes, icon: "bi-exclamation-triangle", color: "danger" },
                { label: "Rental Volume", val: formatINR(metrics.total_rental_volume), icon: "bi-currency-rupee", color: "success" },
              ].map((m, idx) => (
                <div className="col-sm-6 col-lg-3" key={idx}>
                  <div className="card rm-stat-card bg-white shadow-sm p-3 h-100">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="text-muted small fw-semibold">{m.label}</span>
                      <i className={`bi ${m.icon} text-${m.color} fs-5`}></i>
                    </div>
                    <div className="fs-3 fw-bold">{m.val}</div>
                  </div>
                </div>
              ))}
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
                      <th>Checks</th>
                      <th>Account Status</th>
                      <th>Violations</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <div className="fw-semibold">{u.full_name}</div>
                          <div className="text-muted">{u.email} · {u.phone}</div>
                          <div className="text-muted">{u.institution_info} {u.department}</div>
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
                          <div>Email: {u.email_verified ? "✓" : "✗"}</div>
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
                        </td>
                        <td>{u.violation_count}</td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            {u.role !== "admin" && u.student_id_status !== "approved" && (
                              <button
                                className="btn btn-success btn-sm"
                                onClick={() => userAction(u.id, "approve_id", "Approved by admin")}
                              >
                                Approve ID
                              </button>
                            )}
                            {u.role !== "admin" && u.student_id_status === "pending" && (
                              <button
                                className="btn btn-outline-danger btn-sm"
                                onClick={() => userAction(u.id, "reject_id", "ID unclear, please re-submit")}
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

          {tab === "items" && (
            <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-light">
                    <tr>
                      <th>Item</th>
                      <th>Category</th>
                      <th>Owner</th>
                      <th>Price / Deposit</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={it.id}>
                        <td className="fw-semibold">{it.name}</td>
                        <td>{it.category_name}</td>
                        <td>{it.owner?.full_name}</td>
                        <td>
                          {formatINR(it.daily_price)}/d · {formatINR(it.security_deposit)}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              it.availability_status === "removed"
                                ? "bg-danger"
                                : it.availability_status === "available"
                                ? "bg-success"
                                : "bg-warning text-dark"
                            }`}
                          >
                            {it.availability_status}
                          </span>
                        </td>
                        <td>
                          {it.availability_status !== "removed" ? (
                            <button
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => itemAction(it.id, "remove")}
                            >
                              Remove Listing
                            </button>
                          ) : (
                            <button
                              className="btn btn-outline-success btn-sm"
                              onClick={() => itemAction(it.id, "restore")}
                            >
                              Restore
                            </button>
                          )}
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
                        <td><code>{r.agreement_code}</code></td>
                        <td className="fw-semibold">{r.item?.name}</td>
                        <td>{r.renter?.full_name} → {r.owner?.full_name}</td>
                        <td>{r.start_date} to {r.end_date}</td>
                        <td>{formatINR(r.total_rental_amount)} / {formatINR(r.security_deposit_amount)}</td>
                        <td><span className="badge bg-primary">{r.status}</span></td>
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
                  <div className="card p-4 border-0 shadow-sm text-muted small">No disputes.</div>
                ) : (
                  disputes.map((d) => (
                    <div className="card border-0 shadow-sm rounded-4 p-3 mb-3" key={d.id}>
                      <div className="d-flex justify-content-between mb-1">
                        <strong>{d.item_name} ({d.agreement_code})</strong>
                        <span className="badge bg-dark">{d.status}</span>
                      </div>
                      <div className="small text-muted mb-2">
                        {d.reporter_name} vs {d.against_user_name} · Claim: {formatINR(d.claimed_amount)}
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
                  <div className="card p-4 border-0 shadow-sm text-muted small">No reports.</div>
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
                              handleReport(rep, { status: "dismissed", admin_action_note: "No policy violation" })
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
                        onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))}
                      />
                    </div>
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Bootstrap Icon Class</label>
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
                            setCatForm({ id: null, name: "", description: "", icon: "bi-box-seam" })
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
    </div>
  );
}
