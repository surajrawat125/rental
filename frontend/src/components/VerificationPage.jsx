import React, { useState } from "react";
import { apiRequest, uploadFile } from "../api";

export default function VerificationPage({ user, onUserUpdated, showToast }) {
  const [phoneOtp, setPhoneOtp] = useState("");
  const [demoOtp, setDemoOtp] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [demoEmailCode, setDemoEmailCode] = useState("");

  // Aadhaar Card + OTP state
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarDocUrl, setAadhaarDocUrl] = useState(user.aadhaar_doc || "");
  const [aadhaarOtp, setAadhaarOtp] = useState("");
  const [demoAadhaarOtp, setDemoAadhaarOtp] = useState("");

  // Student ID state
  const [idNotes, setIdNotes] = useState(user.student_id_notes || "");
  const [institutionInfo, setInstitutionInfo] = useState(user.institution_info || "");
  const [department, setDepartment] = useState(user.department || "");
  const [idDocUrl, setIdDocUrl] = useState(user.student_id_doc || "");
  const [busy, setBusy] = useState(false);

  const sendOtp = async () => {
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/send-phone-otp", { method: "POST" });
      setDemoOtp(res.demo_otp);
      showToast(res.message, "info");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/verify-phone-otp", {
        method: "POST",
        body: JSON.stringify({ otp: phoneOtp }),
      });
      onUserUpdated(res.user);
      setDemoOtp("");
      showToast("Mobile number verified!", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const sendEmailCode = async () => {
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/send-email-code", { method: "POST" });
      setDemoEmailCode(res.demo_code);
      showToast(res.message, "info");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const verifyEmail = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/verify-email-code", {
        method: "POST",
        body: JSON.stringify({ code: emailCode }),
      });
      onUserUpdated(res.user);
      setDemoEmailCode("");
      showToast("Email address verified!", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleAadhaarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadFile(file);
      setAadhaarDocUrl(res.url);
      showToast("Aadhaar card copy uploaded.", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const sendAadhaarOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/send-aadhaar-otp", {
        method: "POST",
        body: JSON.stringify({
          aadhaar_number: aadhaarNumber,
          aadhaar_doc: aadhaarDocUrl,
        }),
      });
      onUserUpdated(res.user);
      setDemoAadhaarOtp(res.demo_otp);
      showToast(res.message, "info");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const verifyAadhaarOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/verify-aadhaar-otp", {
        method: "POST",
        body: JSON.stringify({ otp: aadhaarOtp }),
      });
      onUserUpdated(res.user);
      setDemoAadhaarOtp("");
      setAadhaarOtp("");
      showToast("Aadhaar card authenticated via OTP!", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadFile(file);
      setIdDocUrl(res.url);
      showToast("Student ID document uploaded.", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  const submitStudentId = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest("/api/verification/submit-student-id", {
        method: "POST",
        body: JSON.stringify({
          student_id_doc: idDocUrl,
          student_id_notes: idNotes,
          institution_info: institutionInfo,
          department,
        }),
      });
      onUserUpdated(res.user);
      showToast("Student ID submitted for administrator approval!", "success");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="py-2">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">Student Verification & Security</h3>
          <p className="text-muted small mb-0">
            Complete all four checks (Mobile OTP, Email, Aadhaar Card + OTP, and Student ID) to
            unlock listing items and sending rental requests.
          </p>
        </div>
        <div>
          <span
            className={`badge fs-6 px-3 py-2 ${
              user.account_status === "verified" ? "bg-success" : "bg-warning text-dark"
            }`}
          >
            Account Status: {user.account_status.replace("_", " ").toUpperCase()}
          </span>
        </div>
      </div>

      <div className="row g-4">
        {/* Step 1: Mobile OTP */}
        <div className="col-md-6">
          <div className="card border-0 shadow-sm rounded-4 h-100">
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="fw-bold mb-0">1. Mobile OTP Verification</h5>
                {user.phone_verified ? (
                  <span className="badge bg-success">Verified</span>
                ) : (
                  <span className="badge bg-secondary">Pending</span>
                )}
              </div>
              <p className="text-muted small">Registered Mobile: {user.phone}</p>

              {!user.phone_verified ? (
                <>
                  <button
                    className="btn btn-outline-primary btn-sm mb-3"
                    onClick={sendOtp}
                    disabled={busy}
                  >
                    Send OTP Code
                  </button>
                  {demoOtp && (
                    <div className="alert alert-info py-2 small">
                      Demo OTP (local mode): <strong>{demoOtp}</strong>
                    </div>
                  )}
                  <form onSubmit={verifyOtp} className="input-group">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter 6-digit OTP"
                      value={phoneOtp}
                      onChange={(e) => setPhoneOtp(e.target.value)}
                      required
                    />
                    <button className="btn btn-primary" disabled={busy}>
                      Verify OTP
                    </button>
                  </form>
                </>
              ) : (
                <div className="text-success small">
                  <i className="bi bi-check-circle-fill me-1"></i>Mobile number verified via OTP.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 2: Email Verification */}
        <div className="col-md-6">
          <div className="card border-0 shadow-sm rounded-4 h-100">
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h5 className="fw-bold mb-0">2. Email Verification</h5>
                {user.email_verified ? (
                  <span className="badge bg-success">Verified</span>
                ) : (
                  <span className="badge bg-secondary">Pending</span>
                )}
              </div>
              <p className="text-muted small">Registered Email: {user.email}</p>

              {!user.email_verified ? (
                <>
                  <button
                    className="btn btn-outline-primary btn-sm mb-3"
                    onClick={sendEmailCode}
                    disabled={busy}
                  >
                    Send Email Verification Code
                  </button>
                  {demoEmailCode && (
                    <div className="alert alert-info py-2 small">
                      Demo Email Code (local mode): <strong>{demoEmailCode}</strong>
                    </div>
                  )}
                  <form onSubmit={verifyEmail} className="input-group">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter verification code"
                      value={emailCode}
                      onChange={(e) => setEmailCode(e.target.value)}
                      required
                    />
                    <button className="btn btn-primary" disabled={busy}>
                      Verify Email
                    </button>
                  </form>
                </>
              ) : (
                <div className="text-success small">
                  <i className="bi bi-check-circle-fill me-1"></i>Email address verified.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 3: Aadhaar Card Authentication & OTP */}
        <div className="col-12">
          <div className="card border-0 shadow-sm rounded-4">
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <h5 className="fw-bold mb-0">
                    <i className="bi bi-person-vcard me-2 text-primary"></i>
                    3. Aadhaar Card Authentication & OTP
                  </h5>
                  <span className="text-muted small">
                    Only a masked Aadhaar ({user.aadhaar_masked || "XXXX-XXXX-XXXX"}) and secure
                    hash are stored for duplicate & identity protection.
                  </span>
                </div>
                {user.aadhaar_verified ? (
                  <span className="badge bg-success">Aadhaar Authenticated</span>
                ) : (
                  <span className="badge bg-secondary">Pending</span>
                )}
              </div>

              {user.aadhaar_verified ? (
                <div className="alert alert-success mb-0 mt-2">
                  <i className="bi bi-shield-fill-check me-2"></i>
                  Aadhaar Card <strong>{user.aadhaar_masked}</strong> authenticated via OTP.
                </div>
              ) : (
                <div className="row g-3 mt-1">
                  <div className="col-lg-7">
                    <form onSubmit={sendAadhaarOtp} className="row g-2 align-items-end">
                      <div className="col-sm-6">
                        <label className="form-label small fw-semibold">
                          12-Digit Aadhaar Number *
                        </label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="e.g. 2345 6789 0123"
                          value={aadhaarNumber}
                          onChange={(e) => setAadhaarNumber(e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-sm-6">
                        <label className="form-label small fw-semibold">
                          Upload Aadhaar Card (Optional)
                        </label>
                        <input
                          type="file"
                          className="form-control"
                          accept="image/*,.pdf"
                          onChange={handleAadhaarUpload}
                        />
                      </div>
                      <div className="col-12">
                        {aadhaarDocUrl && (
                          <div className="small text-success mb-1">
                            Uploaded: <code>{aadhaarDocUrl}</code>
                          </div>
                        )}
                        <button className="btn btn-outline-primary btn-sm" disabled={busy}>
                          Send Aadhaar OTP
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="col-lg-5">
                    {demoAadhaarOtp && (
                      <div className="alert alert-info py-2 small mb-2">
                        Demo Aadhaar OTP (local mode): <strong>{demoAadhaarOtp}</strong>
                      </div>
                    )}
                    <label className="form-label small fw-semibold">
                      Enter 6-Digit Aadhaar OTP
                    </label>
                    <form onSubmit={verifyAadhaarOtp} className="input-group">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Enter 6-digit OTP"
                        value={aadhaarOtp}
                        onChange={(e) => setAadhaarOtp(e.target.value)}
                        required
                      />
                      <button className="btn btn-primary" disabled={busy}>
                        Verify Aadhaar OTP
                      </button>
                    </form>
                    {user.aadhaar_masked && (
                      <div className="small text-muted mt-1">
                        Pending verification for: <strong>{user.aadhaar_masked}</strong>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Step 4: Student ID Admin Verification */}
        <div className="col-12">
          <div className="card border-0 shadow-sm rounded-4">
            <div className="card-body p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <div>
                  <h5 className="fw-bold mb-0">4. Student ID Verification (Admin Approval)</h5>
                  <span className="text-muted small">
                    Student ID Number: <strong>{user.student_id_number}</strong>
                  </span>
                </div>
                <span
                  className={`badge ${
                    user.student_id_status === "approved"
                      ? "bg-success"
                      : user.student_id_status === "pending"
                      ? "bg-warning text-dark"
                      : user.student_id_status === "rejected"
                      ? "bg-danger"
                      : "bg-secondary"
                  }`}
                >
                  ID Status: {user.student_id_status.replace("_", " ").toUpperCase()}
                </span>
              </div>

              {user.student_id_status === "approved" ? (
                <div className="alert alert-success mb-0">
                  <i className="bi bi-patch-check-fill me-2"></i>
                  Your Student ID has been approved by an administrator.
                </div>
              ) : (
                <form onSubmit={submitStudentId}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">
                        Campus / Institution Info
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. North Campus"
                        value={institutionInfo}
                        onChange={(e) => setInstitutionInfo(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Department</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. Computer Applications"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">
                        Upload Student ID Card Image / PDF
                      </label>
                      <input
                        type="file"
                        className="form-control"
                        accept="image/*,.pdf"
                        onChange={handleFileUpload}
                      />
                      {idDocUrl && (
                        <div className="small text-success mt-1">
                          Uploaded: <code>{idDocUrl}</code>
                        </div>
                      )}
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">
                        Verification Notes for Admin
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. Active semester ID card submitted"
                        value={idNotes}
                        onChange={(e) => setIdNotes(e.target.value)}
                      />
                    </div>
                  </div>
                  <button className="btn btn-primary mt-3" disabled={busy}>
                    {user.student_id_status === "pending"
                      ? "Update & Resubmit Student ID"
                      : "Submit Student ID for Approval"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
