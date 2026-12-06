import React, { useEffect, useState } from "react";
import { apiRequest, formatINR } from "../api";

export default function ItemModal({
  itemId,
  user,
  onClose,
  onNavigate,
  onMessageOwner,
  showToast,
  onRentalCreated,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);

  // Report listing form
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState("Misleading information");
  const [reportDetails, setReportDetails] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest(`/api/items/${itemId}`)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err) => showToast(err.message, "danger"))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [itemId]);

  if (!itemId) return null;

  const item = detail?.item;
  const reviews = detail?.reviews || [];
  const booked = detail?.booked_ranges || [];

  const calcDays = () => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (isNaN(s) || isNaN(e) || e < s) return 0;
    return Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
  };
  const days = calcDays();
  const rentalCost = item ? days * item.daily_price : 0;

  const submitRental = async (e) => {
    e.preventDefault();
    if (!user) {
      onClose();
      onNavigate("auth");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest("/api/rentals", {
        method: "POST",
        body: JSON.stringify({
          item_id: item.id,
          start_date: startDate,
          end_date: endDate,
          renter_message: message,
          renter_agreed: agreed,
        }),
      });
      showToast("Rental request sent with Digital Rental Agreement!", "success");
      onRentalCreated?.();
      onClose();
      onNavigate("rentals");
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setSubmitting(false);
    }
  };

  const submitReport = async (e) => {
    e.preventDefault();
    if (!user) {
      onClose();
      onNavigate("auth");
      return;
    }
    try {
      await apiRequest("/api/reports", {
        method: "POST",
        body: JSON.stringify({
          target_type: "item",
          target_item_id: item.id,
          target_user_id: item.owner_id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      showToast("Report submitted to administrator for review.", "info");
      setShowReport(false);
      setReportDetails("");
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: "rgba(15, 23, 42, 0.55)" }}
    >
      <div className="modal-dialog modal-xl modal-dialog-scrollable">
        <div className="modal-content rounded-4 border-0 shadow">
          <div className="modal-header border-bottom">
            <h5 className="modal-title fw-bold">
              {loading ? "Loading item details..." : item?.name}
            </h5>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>
          <div className="modal-body p-4">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary"></div>
              </div>
            ) : item ? (
              <div className="row g-4">
                <div className="col-lg-6">
                  <img
                    src={item.images?.[0] || "/uploads/demo-laptop.svg"}
                    alt={item.name}
                    className="img-fluid rounded-3 border w-100 mb-3"
                    style={{ maxHeight: "300px", objectFit: "cover" }}
                  />
                  <div className="d-flex flex-wrap gap-2 mb-3">
                    <span className="badge bg-primary-subtle text-primary">
                      <i className={`bi ${item.category_icon} me-1`}></i>
                      {item.category_name}
                    </span>
                    <span className="badge bg-secondary-subtle text-dark">
                      Condition: {item.condition_status}
                    </span>
                    <span
                      className={`badge ${
                        item.availability_status === "available"
                          ? "bg-success"
                          : "bg-warning text-dark"
                      }`}
                    >
                      {item.availability_status.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-secondary">{item.description}</p>

                  <div className="card bg-light border-0 rounded-3 p-3 mb-3">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <div className="fw-semibold">
                          Owner: {item.owner?.full_name}
                          {item.owner?.account_status === "verified" && (
                            <i
                              className="bi bi-patch-check-fill text-success ms-1"
                              title="Verified Student"
                            ></i>
                          )}
                          {item.owner?.aadhaar_verified && (
                            <span className="badge bg-success-subtle text-success ms-2">
                              <i className="bi bi-person-vcard me-1"></i>Aadhaar Verified
                            </span>
                          )}
                        </div>
                        <div className="small text-muted">
                          {item.owner?.institution_info || "Student Member"} ·{" "}
                          {item.owner?.department || "General"}
                        </div>
                        <div className="small text-muted mt-1">
                          <i className="bi bi-geo-alt me-1"></i>
                          Pickup: {item.pickup_location || "Campus Point"}
                        </div>
                      </div>
                      <div className="text-end">
                        <div className="fw-bold text-warning">
                          ★ {item.owner?.rating_avg || "New"}
                        </div>
                        {user && user.id !== item.owner_id && (
                          <button
                            className="btn btn-outline-primary btn-sm mt-1"
                            onClick={() => {
                              onClose();
                              onMessageOwner(item.owner, item);
                            }}
                          >
                            <i className="bi bi-chat-dots me-1"></i>Chat Owner
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {booked.length > 0 && (
                    <div className="alert alert-info py-2 small">
                      <strong>Booked Dates:</strong>{" "}
                      {booked.map((b, i) => (
                        <span key={i} className="badge bg-info text-dark me-1">
                          {b.start_date} → {b.end_date}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Reviews */}
                  <h6 className="fw-bold mt-4 mb-2">
                    Item Reviews ({reviews.length})
                  </h6>
                  {reviews.length === 0 ? (
                    <p className="text-muted small">No reviews yet for this item.</p>
                  ) : (
                    reviews.map((r) => (
                      <div key={r.id} className="border rounded-3 p-2 mb-2 bg-white">
                        <div className="d-flex justify-content-between small">
                          <strong>{r.reviewer_name}</strong>
                          <span className="text-warning">{"★".repeat(r.rating)}</span>
                        </div>
                        <div className="small text-muted">{r.comment}</div>
                      </div>
                    ))
                  )}
                </div>

                <div className="col-lg-6">
                  <div className="card border rounded-4 p-4 bg-white shadow-sm">
                    <div className="d-flex justify-content-between align-items-baseline mb-3">
                      <div>
                        <span className="fs-3 fw-bold text-primary">
                          {formatINR(item.daily_price)}
                        </span>
                        <span className="text-muted"> / day</span>
                      </div>
                      <div className="text-end small">
                        <span className="text-muted">Security Deposit: </span>
                        <strong>{formatINR(item.security_deposit)}</strong>
                      </div>
                    </div>

                    {user && user.id === item.owner_id ? (
                      <div className="alert alert-secondary mb-0">
                        This is your listing. Manage requests and availability from{" "}
                        <strong>My Listings</strong> or <strong>Rentals</strong>.
                      </div>
                    ) : user && user.account_status !== "verified" && user.role !== "admin" ? (
                      <div className="alert alert-warning">
                        <div className="fw-semibold mb-1">Student Verification Required</div>
                        <p className="small mb-2">
                          Only verified students can submit rental requests. Complete OTP, email,
                          and Student ID verification first.
                        </p>
                        <button
                          className="btn btn-warning btn-sm fw-semibold"
                          onClick={() => {
                            onClose();
                            onNavigate("verification");
                          }}
                        >
                          Go to Verification
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={submitRental}>
                        <div className="row g-2 mb-3">
                          <div className="col-6">
                            <label className="form-label small fw-semibold">Start Date</label>
                            <input
                              type="date"
                              className="form-control"
                              min={today}
                              value={startDate}
                              onChange={(e) => setStartDate(e.target.value)}
                              required
                            />
                          </div>
                          <div className="col-6">
                            <label className="form-label small fw-semibold">End Date</label>
                            <input
                              type="date"
                              className="form-control"
                              min={startDate}
                              value={endDate}
                              onChange={(e) => setEndDate(e.target.value)}
                              required
                            />
                          </div>
                        </div>

                        <div className="mb-3">
                          <label className="form-label small fw-semibold">
                            Note to Owner (pickup time / purpose)
                          </label>
                          <textarea
                            className="form-control"
                            rows="2"
                            placeholder="Share when you can pick up and how you'll use the item..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                          ></textarea>
                        </div>

                        <div className="rm-agreement-box p-3 mb-3 small">
                          <div className="fw-bold mb-1">
                            <i className="bi bi-file-earmark-text me-1"></i>
                            Digital Rental Agreement Preview
                          </div>
                          <div className="d-flex justify-content-between">
                            <span>Rental Duration:</span>
                            <strong>{days} day(s)</strong>
                          </div>
                          <div className="d-flex justify-content-between">
                            <span>Rental Charge ({formatINR(item.daily_price)} × {days}):</span>
                            <strong>{formatINR(rentalCost)}</strong>
                          </div>
                          <div className="d-flex justify-content-between">
                            <span>Refundable Security Deposit:</span>
                            <strong>{formatINR(item.security_deposit)}</strong>
                          </div>
                          <hr className="my-2" />
                          <div className="text-muted">
                            By accepting, you agree to return the item in the recorded handover
                            condition by <strong>{endDate}</strong>. Damage or late return may be
                            deducted from the security deposit.
                          </div>
                        </div>

                        <div className="form-check mb-3">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id="agreeCheck"
                            checked={agreed}
                            onChange={(e) => setAgreed(e.target.checked)}
                            required
                          />
                          <label className="form-check-label small" htmlFor="agreeCheck">
                            I agree to the Digital Rental Agreement & deposit terms.
                          </label>
                        </div>

                        <button
                          className="btn btn-primary w-100 py-2 fw-semibold"
                          disabled={submitting || days <= 0}
                        >
                          {submitting
                            ? "Submitting Request..."
                            : user
                            ? "Send Rental Request"
                            : "Login to Send Request"}
                        </button>
                      </form>
                    )}

                    {user && user.id !== item.owner_id && (
                      <div className="mt-3 text-end">
                        <button
                          type="button"
                          className="btn btn-link btn-sm text-danger text-decoration-none p-0"
                          onClick={() => setShowReport(!showReport)}
                        >
                          <i className="bi bi-flag me-1"></i>Report suspicious listing / user
                        </button>
                      </div>
                    )}

                    {showReport && (
                      <form onSubmit={submitReport} className="mt-3 p-3 bg-light rounded-3 border">
                        <h6 className="fw-bold small text-danger">Report Listing</h6>
                        <select
                          className="form-select form-select-sm mb-2"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                        >
                          <option>Misleading information</option>
                          <option>Prohibited or unsafe item</option>
                          <option>Suspicious owner behavior</option>
                          <option>Duplicate or spam listing</option>
                        </select>
                        <textarea
                          className="form-control form-control-sm mb-2"
                          rows="2"
                          placeholder="Describe the issue for the administrator..."
                          value={reportDetails}
                          onChange={(e) => setReportDetails(e.target.value)}
                          required
                        ></textarea>
                        <button className="btn btn-danger btn-sm">Submit Report</button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
