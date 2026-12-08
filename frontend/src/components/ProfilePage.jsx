import React, { useState } from "react";
import { apiRequest } from "../api";

export default function ProfilePage({ user, onUserUpdated, onNavigate, showToast }) {
  const [form, setForm] = useState({
    full_name: user.full_name || "",
    institution_info: user.institution_info || "",
    department: user.department || "",
  });
  const [pwdForm, setPwdForm] = useState({ current_password: "", new_password: "" });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      onUserUpdated(res.user);
      showToast("Profile updated successfully!", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify(pwdForm),
      });
      setPwdForm({ current_password: "", new_password: "" });
      showToast(res.message, "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setSaving(false);
    }
  };

  const checksDone = [
    user.phone_verified,
    user.email_verified,
    user.aadhaar_verified,
    user.student_id_status === "approved",
  ].filter(Boolean).length;

  return (
    <div className="py-2">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">My Profile Management</h3>
          <p className="text-muted small mb-0">
            Manage your student details, password, and identity verification status.
          </p>
        </div>
        <span
          className={`badge fs-6 px-3 py-2 ${
            user.account_status === "verified" ? "bg-success" : "bg-warning text-dark"
          }`}
        >
          {user.account_status.replace("_", " ").toUpperCase()}
        </span>
      </div>

      <div className="row g-4">
        {/* Account & Verification Overview */}
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <div className="d-flex align-items-center gap-3 mb-3">
              <div
                className="rounded-circle bg-primary text-white d-flex align-items-center justify-content-center fw-bold fs-4"
                style={{ width: "56px", height: "56px" }}
              >
                {user.full_name?.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <h5 className="fw-bold mb-0">{user.full_name}</h5>
                <div className="small text-muted">{user.email}</div>
                <div className="small text-muted">
                  ID: <code>{user.student_id_number}</code> · Mobile: {user.phone}
                </div>
              </div>
            </div>

            <div className="row g-2 text-center my-2">
              <div className="col-4">
                <div className="bg-light rounded-3 p-2">
                  <div className="fw-bold text-warning">★ {user.rating_avg || "New"}</div>
                  <div className="small text-muted">Rating</div>
                </div>
              </div>
              <div className="col-4">
                <div className="bg-light rounded-3 p-2">
                  <div className="fw-bold">{checksDone}/4</div>
                  <div className="small text-muted">Verified</div>
                </div>
              </div>
              <div className="col-4">
                <div className="bg-light rounded-3 p-2">
                  <div className="fw-bold">{user.violation_count || 0}</div>
                  <div className="small text-muted">Violations</div>
                </div>
              </div>
            </div>

            <hr />
            <h6 className="fw-bold small text-uppercase text-muted mb-2">
              Identity & Trust Checklist
            </h6>
            <ul className="list-group list-group-flush small mb-3">
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span>Mobile OTP Verification</span>
                <span className={user.phone_verified ? "text-success fw-semibold" : "text-muted"}>
                  {user.phone_verified ? "✓ Verified" : "Pending"}
                </span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span>Gmail / Email Verification</span>
                <span className={user.email_verified ? "text-success fw-semibold" : "text-muted"}>
                  {user.email_verified ? "✓ Verified" : "Pending"}
                </span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span>Aadhaar Card & OTP</span>
                <span className={user.aadhaar_verified ? "text-success fw-semibold" : "text-muted"}>
                  {user.aadhaar_verified ? `✓ ${user.aadhaar_masked}` : "Pending"}
                </span>
              </li>
              <li className="list-group-item px-0 d-flex justify-content-between">
                <span>Student ID (Admin Approval)</span>
                <span
                  className={
                    user.student_id_status === "approved" ? "text-success fw-semibold" : "text-muted"
                  }
                >
                  {user.student_id_status.toUpperCase()}
                </span>
              </li>
            </ul>

            {user.role !== "admin" && checksDone < 4 && (
              <button
                className="btn btn-warning fw-semibold btn-sm w-100 mt-auto"
                onClick={() => onNavigate("verification")}
              >
                Complete Verification Checks
              </button>
            )}
          </div>
        </div>

        {/* Edit Profile + Change Password */}
        <div className="col-lg-7 d-flex flex-column gap-4">
          <div className="card border-0 shadow-sm rounded-4 p-4">
            <h5 className="fw-bold mb-3">Edit Profile Details</h5>
            <form onSubmit={saveProfile}>
              <div className="row g-3">
                <div className="col-md-12">
                  <label className="form-label small fw-semibold">Full Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.full_name}
                    onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Campus / Institution Info</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.institution_info}
                    onChange={(e) => setForm((p) => ({ ...p, institution_info: e.target.value }))}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Department</label>
                  <input
                    type="text"
                    className="form-control"
                    value={form.department}
                    onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  />
                </div>
              </div>
              <button className="btn btn-primary mt-3" disabled={saving}>
                {saving ? "Saving..." : "Save Profile Changes"}
              </button>
            </form>
          </div>

          <div className="card border-0 shadow-sm rounded-4 p-4">
            <h5 className="fw-bold mb-3">Change Password</h5>
            <form onSubmit={changePassword}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Current Password</label>
                  <input
                    type="password"
                    className="form-control"
                    value={pwdForm.current_password}
                    onChange={(e) =>
                      setPwdForm((p) => ({ ...p, current_password: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">New Password (min 6 chars)</label>
                  <input
                    type="password"
                    className="form-control"
                    minLength={6}
                    value={pwdForm.new_password}
                    onChange={(e) => setPwdForm((p) => ({ ...p, new_password: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <button className="btn btn-outline-dark mt-3" disabled={saving}>
                Update Password
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
