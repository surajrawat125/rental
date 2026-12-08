import React, { useState } from "react";
import { apiRequest, setToken } from "../api";
import OtpDeliveryCard from "./OtpDeliveryCard";

export default function AuthPage({ onAuthSuccess, showToast }) {
  const [portal, setPortal] = useState("student"); // student | admin
  const [mode, setMode] = useState("login"); // login | register | forgot
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    identifier: "",
    password: "",
    full_name: "",
    email: "",
    phone: "",
    student_id_number: "",
    institution_info: "",
    department: "",
  });

  // Forgot password state
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetDelivery, setResetDelivery] = useState(null);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const updateField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const switchPortal = (nextPortal) => {
    setPortal(nextPortal);
    setMode("login");
  };

  const submitLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: form.identifier, password: form.password }),
      });
      if (portal === "admin" && data.user.role !== "admin") {
        showToast("This account is a student account. Please sign in via Student Portal.", "warning");
        setLoading(false);
        return;
      }
      setToken(data.token);
      onAuthSuccess(data.user);
      showToast(`Welcome back, ${data.user.full_name}!`, "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  const submitRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          full_name: form.full_name,
          email: form.email,
          phone: form.phone,
          student_id_number: form.student_id_number,
          institution_info: form.institution_info,
          department: form.department,
          password: form.password,
        }),
      });
      setToken(data.token);
      onAuthSuccess(data.user);
      showToast("Registration successful! Complete verification to start renting.", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  const requestResetOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ identifier: resetIdentifier }),
      });
      setResetDelivery(res);
      showToast("Reset OTP sent to your registered Gmail & mobile number.", "info");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  const submitResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiRequest("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          identifier: resetIdentifier,
          code: resetCode,
          new_password: newPassword,
        }),
      });
      showToast(res.message, "success");
      setMode("login");
      setResetDelivery(null);
      setResetCode("");
      setNewPassword("");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (email, password) => {
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      onAuthSuccess(data.user);
      showToast(`Signed in as ${data.user.full_name}`, "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="row justify-content-center py-4">
      <div className="col-lg-6 col-md-8">
        <div className="card shadow-sm border-0 rounded-4">
          <div className="card-body p-4 p-md-5">
            <div className="text-center mb-3">
              <span className="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill mb-2">
                RentMate - Student Rental Sharing Platform
              </span>
              <h3 className="fw-bold mb-1">
                {portal === "admin"
                  ? "Admin Portal Sign In"
                  : mode === "register"
                  ? "Create Student Account"
                  : mode === "forgot"
                  ? "Reset Your Password"
                  : "Student Portal Sign In"}
              </h3>
              <p className="text-muted small mb-0">
                {portal === "admin"
                  ? "Separate administrator portal for approvals, Aadhaar/ID reviews, and monitoring."
                  : mode === "forgot"
                  ? "Receive your reset OTP via SMS & Gmail shown right here."
                  : "Access verified peer-to-peer rentals, Aadhaar & ID verification, and agreements."}
              </p>
            </div>

            {/* Separate Student vs Admin Portal Selector */}
            <div className="d-flex justify-content-center gap-2 mb-3">
              <button
                type="button"
                className={`btn btn-sm rounded-pill px-3 ${
                  portal === "student" ? "btn-primary" : "btn-outline-secondary"
                }`}
                onClick={() => switchPortal("student")}
              >
                <i className="bi bi-mortarboard me-1"></i>Student Portal
              </button>
              <button
                type="button"
                className={`btn btn-sm rounded-pill px-3 ${
                  portal === "admin" ? "btn-dark" : "btn-outline-secondary"
                }`}
                onClick={() => switchPortal("admin")}
              >
                <i className="bi bi-shield-lock me-1"></i>Admin Portal
              </button>
            </div>

            {portal === "student" && (
              <div className="btn-group w-100 mb-4" role="group">
                <button
                  type="button"
                  className={`btn ${mode === "login" ? "btn-primary" : "btn-outline-primary"}`}
                  onClick={() => setMode("login")}
                >
                  Login
                </button>
                <button
                  type="button"
                  className={`btn ${mode === "register" ? "btn-primary" : "btn-outline-primary"}`}
                  onClick={() => setMode("register")}
                >
                  Register
                </button>
                <button
                  type="button"
                  className={`btn ${mode === "forgot" ? "btn-primary" : "btn-outline-primary"}`}
                  onClick={() => setMode("forgot")}
                >
                  Forgot Password
                </button>
              </div>
            )}

            {mode === "login" && (
              <form onSubmit={submitLogin}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Email / Gmail, Phone, or ID</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder={
                      portal === "admin" ? "admin@rentmate.local" : "e.g. aarav@student.local"
                    }
                    value={form.identifier}
                    onChange={(e) => updateField("identifier", e.target.value)}
                    required
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label fw-semibold">Password</label>
                  <input
                    type="password"
                    className="form-control"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    required
                  />
                </div>
                {portal === "student" && (
                  <div className="text-end mb-3">
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      onClick={() => setMode("forgot")}
                    >
                      Forgot password?
                    </button>
                  </div>
                )}
                <button
                  className={`btn ${portal === "admin" ? "btn-dark" : "btn-primary"} w-100 py-2 fw-semibold`}
                  disabled={loading}
                >
                  {loading
                    ? "Signing in..."
                    : portal === "admin"
                    ? "Sign In to Admin Portal"
                    : "Sign In to Student Portal"}
                </button>

                <hr className="my-4" />
                <div className="small text-muted mb-2 fw-semibold">Quick Demo Accounts:</div>
                <div className="d-flex flex-wrap gap-2">
                  {portal === "student" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline-success btn-sm"
                        onClick={() => quickLogin("aarav@student.local", "Student@123")}
                      >
                        Verified Student (Aarav)
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={() => quickLogin("priya@student.local", "Student@123")}
                      >
                        Verified Student (Priya)
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-warning btn-sm"
                        onClick={() => quickLogin("sneha@student.local", "Student@123")}
                      >
                        Pending Student (Sneha)
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-dark btn-sm"
                      onClick={() => quickLogin("admin@rentmate.local", "Admin@123")}
                    >
                      <i className="bi bi-shield-lock me-1"></i>Demo Platform Admin
                    </button>
                  )}
                </div>
              </form>
            )}

            {mode === "register" && portal === "student" && (
              <form onSubmit={submitRegister}>
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Full Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Student full name"
                      value={form.full_name}
                      onChange={(e) => updateField("full_name", e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Student ID Number *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. STU-2026-205"
                      value={form.student_id_number}
                      onChange={(e) => updateField("student_id_number", e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Gmail / Email *</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="student@gmail.com"
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Mobile Number *</label>
                    <input
                      type="tel"
                      className="form-control"
                      placeholder="10-digit mobile number"
                      value={form.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Campus / Institution Info</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. North Campus"
                      value={form.institution_info}
                      onChange={(e) => updateField("institution_info", e.target.value)}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Department</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Computer Applications"
                      value={form.department}
                      onChange={(e) => updateField("department", e.target.value)}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Password (min 6 chars) *</label>
                    <input
                      type="password"
                      className="form-control"
                      value={form.password}
                      onChange={(e) => updateField("password", e.target.value)}
                      minLength={6}
                      required
                    />
                  </div>
                </div>
                <button className="btn btn-primary w-100 py-2 fw-semibold mt-4" disabled={loading}>
                  {loading ? "Creating account..." : "Register Student Account"}
                </button>
              </form>
            )}

            {mode === "forgot" && portal === "student" && (
              <div>
                <form onSubmit={requestResetOtp} className="mb-3">
                  <label className="form-label fw-semibold">
                    Registered Gmail / Email, Mobile Number, or Student ID
                  </label>
                  <div className="input-group">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. aarav@student.local or 9876543210"
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      required
                    />
                    <button className="btn btn-outline-primary" disabled={loading}>
                      Send Reset OTP
                    </button>
                  </div>
                </form>

                {resetDelivery && (
                  <>
                    <OtpDeliveryCard
                      channel="gmail"
                      recipient={`${resetDelivery.email} & ${resetDelivery.phone}`}
                      code={resetDelivery.demo_reset_code}
                      messageText="Password reset OTP sent to your registered Gmail & mobile number:"
                      onUseCode={(c) => setResetCode(c)}
                    />

                    <form onSubmit={submitResetPassword}>
                      <div className="mb-3">
                        <label className="form-label small fw-semibold">Enter 6-Digit Reset OTP</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="6-digit reset OTP"
                          value={resetCode}
                          onChange={(e) => setResetCode(e.target.value)}
                          required
                        />
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-semibold">
                          New Password (min 6 chars)
                        </label>
                        <input
                          type="password"
                          className="form-control"
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                        />
                      </div>
                      <button className="btn btn-primary w-100 fw-semibold" disabled={loading}>
                        Reset Password
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
