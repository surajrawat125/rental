import React from "react";

export default function OtpDeliveryCard({ channel, recipient, code, messageText, onUseCode }) {
  if (!code) return null;
  const isEmail = channel === "gmail" || channel === "email";

  return (
    <div className="rm-otp-inbox p-3 border mb-3 shadow-sm">
      <div className="d-flex justify-content-between align-items-center mb-1">
        <span className="badge bg-primary-subtle text-primary fw-semibold">
          <i className={`bi ${isEmail ? "bi-envelope-check-fill" : "bi-phone-vibrate-fill"} me-1`}></i>
          {isEmail ? "Gmail / Email Message Received" : "SMS Message Received"}
        </span>
        <span className="small text-muted">Just now</span>
      </div>
      <div className="small text-muted mb-1">
        To: <strong>{recipient}</strong>
      </div>
      <div className="small mb-2">
        {messageText || `Your RentMate verification code is:`}{" "}
        <span className="badge bg-dark fs-6 font-monospace px-2 py-1 ms-1">{code}</span>
      </div>
      {onUseCode && (
        <button
          type="button"
          className="btn btn-outline-primary btn-sm py-0 px-2"
          onClick={() => onUseCode(code)}
        >
          Auto-fill code
        </button>
      )}
    </div>
  );
}
