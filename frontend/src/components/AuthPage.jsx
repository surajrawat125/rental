import React, { useState } from "react";
import { apiRequest, setToken } from "../api";

export default function AuthPage({ onAuthSuccess, showToast }) {
  const [mode, setMode] = useState("login"); // login | register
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

  const updateField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const submitLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: form.identifier, password: form.password }),
      });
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
            <div className="text-center mb-4">
              <span className="badge bg-primary-subtle text-primary px-3 py-2 rounded-pill mb-2">
                Verified Student Rental Ecosystem
              </span>
              <h3 className="fw-bold mb-1">
                {mode === "login" ? "Sign in to RentMate" : "Create Student Account"}
              </h3>
              <p className="text-muted small mb-0">
                {mode === "login"
                  ? "Access verified peer-to-peer rentals, digital agreements, and chat."
                  : "Register with unique email, mobile number, and Student ID."}
              </p>
            </div>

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
            </div>

            {mode === "login" ? (
              <form onSubmit={submitLogin}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">Email, Phone, or Student ID</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. aarav@student.local"
                    value={form.identifier}
                    onChange={(e) => updateField("identifier", e.target.value)}
                    required
                  />
                </div>
                <div className="mb-3">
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
                <button className="btn btn-primary w-100 py-2 fw-semibold" disabled={loading}>
                  {loading ? "Signing in..." : "Sign In"}
                </button>

                <hr className="my-4" />
                <div className="small text-muted mb-2 fw-semibold">Quick Demo Accounts:</div>
                <div className="d-flex flex-wrap gap-2">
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
                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm"
                    onClick={() => quickLogin("admin@rentmate.local", "Admin@123")}
                  >
                    Platform Admin
                  </button>
                </div>
              </form>
            ) : (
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
                    <label className="form-label fw-semibold">Email *</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="student@domain.edu"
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
          </div>
        </div>
      </div>
    </div>
  );
}
