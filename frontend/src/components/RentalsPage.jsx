import React, { useEffect, useState } from "react";
import { apiRequest, formatINR } from "../api";

const STATUS_BADGE = {
  pending: "bg-warning text-dark",
  accepted: "bg-info text-dark",
  active: "bg-primary",
  completed: "bg-success",
  rejected: "bg-secondary",
  cancelled: "bg-secondary",
  disputed: "bg-danger",
};

export default function RentalsPage({ user, onMessagePeer, showToast }) {
  const [tab, setTab] = useState("renter"); // renter | owner | transactions | disputes
  const [rentals, setRentals] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [agreementModal, setAgreementModal] = useState(null);
  const [actionModal, setActionModal] = useState(null); // { type, rental }
  const [notes, setNotes] = useState("");
  const [deduction, setDeduction] = useState("0");
  const [rating, setRating] = useState(5);
  const [issueType, setIssueType] = useState("damage");
  const [claimedAmount, setClaimedAmount] = useState("0");

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rData, tData, dData] = await Promise.all([
        apiRequest("/api/rentals"),
        apiRequest("/api/transactions"),
        apiRequest("/api/disputes"),
      ]);
      setRentals(rData.rentals || []);
      setTransactions(tData.transactions || []);
      setDisputes(dData.disputes || []);
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user.id]);

  const ownerDecide = async (rentalId, decision) => {
    try {
      await apiRequest(`/api/rentals/${rentalId}/decision`, {
        method: "POST",
        body: JSON.stringify({ decision, note: "" }),
      });
      showToast(`Rental request ${decision}ed.`, "success");
      loadAll();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const cancelRental = async (rentalId) => {
    try {
      await apiRequest(`/api/rentals/${rentalId}/cancel`, { method: "POST" });
      showToast("Rental request cancelled.", "info");
      loadAll();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const openAgreement = async (rentalId) => {
    try {
      const data = await apiRequest(`/api/rentals/${rentalId}`);
      setAgreementModal(data);
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const submitModalAction = async (e) => {
    e.preventDefault();
    if (!actionModal) return;
    const { type, rental } = actionModal;
    try {
      if (type === "handover") {
        await apiRequest(`/api/rentals/${rental.id}/handover`, {
          method: "POST",
          body: JSON.stringify({ condition_notes: notes }),
        });
        showToast("Pre-rental handover recorded. Rental is now active!", "success");
      } else if (type === "return") {
        await apiRequest(`/api/rentals/${rental.id}/return`, {
          method: "POST",
          body: JSON.stringify({
            condition_notes: notes,
            deduction_amount: Number(deduction || 0),
          }),
        });
        showToast("Return inspection completed and deposit settled!", "success");
      } else if (type === "review") {
        await apiRequest("/api/reviews", {
          method: "POST",
          body: JSON.stringify({
            rental_id: rental.id,
            rating: Number(rating),
            comment: notes,
          }),
        });
        showToast("Thank you! Your review has been published.", "success");
      } else if (type === "dispute") {
        await apiRequest("/api/disputes", {
          method: "POST",
          body: JSON.stringify({
            rental_id: rental.id,
            issue_type: issueType,
            description: notes,
            claimed_amount: Number(claimedAmount || 0),
          }),
        });
        showToast("Dispute submitted for administrator review.", "warning");
      }
      setActionModal(null);
      setNotes("");
      setDeduction("0");
      setClaimedAmount("0");
      loadAll();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const myBorrowed = rentals.filter((r) => r.renter_id === user.id);
  const myOwnedRequests = rentals.filter((r) => r.owner_id === user.id);

  const renderRentalCard = (r, mode) => {
    const peer = mode === "renter" ? r.owner : r.renter;
    return (
      <div className="card border-0 shadow-sm rounded-4 mb-3" key={r.id}>
        <div className="card-body p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
            <div>
              <span className="badge bg-light text-dark border me-2">{r.agreement_code}</span>
              <span className={`badge ${STATUS_BADGE[r.status] || "bg-secondary"}`}>
                {r.status.toUpperCase()}
              </span>
              {r.is_overdue && (
                <span className="badge bg-danger ms-2">OVERDUE RETURN</span>
              )}
              <h5 className="fw-bold mt-2 mb-0">{r.item?.name}</h5>
            </div>
            <div className="text-end">
              <div className="fw-bold text-primary fs-5">
                {formatINR(r.total_rental_amount)}
              </div>
              <div className="small text-muted">
                Deposit: {formatINR(r.security_deposit_amount)}
              </div>
            </div>
          </div>

          <div className="row g-2 small text-muted mb-3">
            <div className="col-md-4">
              <i className="bi bi-calendar3 me-1"></i>
              {r.start_date} → {r.end_date} ({r.days_count} day{r.days_count > 1 ? "s" : ""})
            </div>
            <div className="col-md-4">
              <i className="bi bi-person me-1"></i>
              {mode === "renter" ? "Owner" : "Renter"}: <strong>{peer?.full_name}</strong> (★{" "}
              {peer?.rating_avg || "New"})
            </div>
            <div className="col-md-4">
              <i className="bi bi-geo-alt me-1"></i>
              {r.item?.pickup_location}
            </div>
          </div>

          {r.renter_message && (
            <div className="small bg-light rounded-3 p-2 mb-2">
              <strong>Renter Note:</strong> {r.renter_message}
            </div>
          )}
          {r.handover_condition_notes && (
            <div className="small bg-primary-subtle rounded-3 p-2 mb-2">
              <strong>Handover Condition:</strong> {r.handover_condition_notes}
            </div>
          )}
          {r.return_condition_notes && (
            <div className="small bg-success-subtle rounded-3 p-2 mb-2">
              <strong>Return Condition:</strong> {r.return_condition_notes}
            </div>
          )}

          <div className="d-flex flex-wrap gap-2 mt-3 pt-2 border-top">
            <button
              className="btn btn-outline-dark btn-sm"
              onClick={() => openAgreement(r.id)}
            >
              <i className="bi bi-file-earmark-text me-1"></i>Digital Agreement & Ledger
            </button>
            <button
              className="btn btn-outline-primary btn-sm"
              onClick={() => onMessagePeer(peer, r.item, r.id)}
            >
              <i className="bi bi-chat-dots me-1"></i>Chat {mode === "renter" ? "Owner" : "Renter"}
            </button>

            {mode === "owner" && r.status === "pending" && (
              <>
                <button
                  className="btn btn-success btn-sm"
                  onClick={() => ownerDecide(r.id, "accept")}
                >
                  Accept & Sign Agreement
                </button>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => ownerDecide(r.id, "reject")}
                >
                  Reject
                </button>
              </>
            )}

            {mode === "owner" && r.status === "accepted" && (
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setNotes("Item inspected, clean and working properly.");
                  setActionModal({ type: "handover", rental: r });
                }}
              >
                Record Handover Condition
              </button>
            )}

            {mode === "owner" && r.status === "active" && (
              <button
                className="btn btn-success btn-sm"
                onClick={() => {
                  setNotes("Returned on time in original condition.");
                  setDeduction("0");
                  setActionModal({ type: "return", rental: r });
                }}
              >
                Record Return & Settle Deposit
              </button>
            )}

            {mode === "renter" && (r.status === "pending" || r.status === "accepted") && (
              <button
                className="btn btn-outline-danger btn-sm"
                onClick={() => cancelRental(r.id)}
              >
                Cancel Request
              </button>
            )}

            {r.status === "completed" && (
              <button
                className="btn btn-warning btn-sm"
                onClick={() => {
                  setNotes("");
                  setRating(5);
                  setActionModal({ type: "review", rental: r });
                }}
              >
                <i className="bi bi-star me-1"></i>
                {mode === "renter" ? "Rate Item & Owner" : "Rate Renter"}
              </button>
            )}

            {(r.status === "active" || r.status === "completed") && (
              <button
                className="btn btn-outline-danger btn-sm ms-auto"
                onClick={() => {
                  setNotes("");
                  setClaimedAmount("0");
                  setActionModal({ type: "dispute", rental: r });
                }}
              >
                <i className="bi bi-exclamation-triangle me-1"></i>Raise Dispute
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Rentals, Agreements & History</h3>
        <p className="text-muted small mb-0">
          Track rental requests, digital agreements, condition handovers, transactions, and disputes.
        </p>
      </div>

      <ul className="nav nav-pills mb-4 gap-2">
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "renter" ? "active" : "bg-white border"}`}
            onClick={() => setTab("renter")}
          >
            My Borrowed Rentals ({myBorrowed.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "owner" ? "active" : "bg-white border"}`}
            onClick={() => setTab("owner")}
          >
            Requests for My Items ({myOwnedRequests.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "transactions" ? "active" : "bg-white border"}`}
            onClick={() => setTab("transactions")}
          >
            Transactions ({transactions.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "disputes" ? "active" : "bg-white border"}`}
            onClick={() => setTab("disputes")}
          >
            Disputes ({disputes.length})
          </button>
        </li>
      </ul>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary"></div>
        </div>
      ) : (
        <>
          {tab === "renter" &&
            (myBorrowed.length === 0 ? (
              <div className="card border-0 shadow-sm rounded-4 p-5 text-center text-muted">
                No rental requests sent yet. Browse items to start renting!
              </div>
            ) : (
              myBorrowed.map((r) => renderRentalCard(r, "renter"))
            ))}

          {tab === "owner" &&
            (myOwnedRequests.length === 0 ? (
              <div className="card border-0 shadow-sm rounded-4 p-5 text-center text-muted">
                No incoming requests for your listed items yet.
              </div>
            ) : (
              myOwnedRequests.map((r) => renderRentalCard(r, "owner"))
            ))}

          {tab === "transactions" && (
            <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0 small">
                  <thead className="table-light">
                    <tr>
                      <th>Reference</th>
                      <th>Agreement</th>
                      <th>Type</th>
                      <th>From → To</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="text-center py-4 text-muted">
                          No transaction records yet.
                        </td>
                      </tr>
                    ) : (
                      transactions.map((t) => (
                        <tr key={t.id}>
                          <td>
                            <code>{t.reference_code}</code>
                          </td>
                          <td>{t.agreement_code}</td>
                          <td>{t.txn_type.replace("_", " ")}</td>
                          <td>
                            {t.payer_name} → {t.payee_name}
                          </td>
                          <td className="fw-bold">{formatINR(t.amount)}</td>
                          <td>
                            <span className="badge bg-secondary-subtle text-dark">{t.status}</span>
                          </td>
                          <td className="text-muted">{t.notes}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "disputes" && (
            <div className="row g-3">
              {disputes.length === 0 ? (
                <div className="col-12">
                  <div className="card border-0 shadow-sm rounded-4 p-5 text-center text-muted">
                    No disputes filed.
                  </div>
                </div>
              ) : (
                disputes.map((d) => (
                  <div className="col-md-6" key={d.id}>
                    <div className="card border-0 shadow-sm rounded-4 p-4">
                      <div className="d-flex justify-content-between mb-2">
                        <span className="badge bg-danger-subtle text-danger">
                          {d.issue_type.replace("_", " ").toUpperCase()}
                        </span>
                        <span className="badge bg-dark">{d.status.toUpperCase()}</span>
                      </div>
                      <h6 className="fw-bold mb-1">
                        {d.item_name} ({d.agreement_code})
                      </h6>
                      <p className="small text-muted mb-2">{d.description}</p>
                      <div className="small">
                        Claimed: <strong>{formatINR(d.claimed_amount)}</strong>
                        {d.resolved_deduction > 0 && (
                          <span className="ms-3">
                            Resolved Deduction: <strong>{formatINR(d.resolved_deduction)}</strong>
                          </span>
                        )}
                      </div>
                      {d.resolution_note && (
                        <div className="alert alert-info py-2 mt-2 mb-0 small">
                          <strong>Admin Resolution:</strong> {d.resolution_note}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Digital Rental Agreement Modal */}
      {agreementModal && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(15, 23, 42, 0.55)" }}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content rounded-4 border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Digital Rental Agreement · {agreementModal.rental.agreement_code}
                </h5>
                <button
                  className="btn-close"
                  onClick={() => setAgreementModal(null)}
                ></button>
              </div>
              <div className="modal-body p-4">
                <div className="rm-agreement-box p-4 mb-3">
                  <div className="row g-2 small">
                    <div className="col-md-6">
                      <strong>Item:</strong> {agreementModal.rental.item?.name}
                    </div>
                    <div className="col-md-6">
                      <strong>Status:</strong> {agreementModal.rental.status.toUpperCase()}
                    </div>
                    <div className="col-md-6">
                      <strong>Owner:</strong> {agreementModal.rental.owner?.full_name}
                    </div>
                    <div className="col-md-6">
                      <strong>Renter:</strong> {agreementModal.rental.renter?.full_name}
                    </div>
                    <div className="col-md-6">
                      <strong>Rental Period:</strong> {agreementModal.rental.start_date} to{" "}
                      {agreementModal.rental.end_date} ({agreementModal.rental.days_count} days)
                    </div>
                    <div className="col-md-6">
                      <strong>Charges:</strong>{" "}
                      {formatINR(agreementModal.rental.total_rental_amount)} + Deposit{" "}
                      {formatINR(agreementModal.rental.security_deposit_amount)}
                    </div>
                    <div className="col-md-6">
                      <strong>Renter Signature:</strong>{" "}
                      {agreementModal.rental.renter_agreed ? "Signed Digitally" : "Pending"}
                    </div>
                    <div className="col-md-6">
                      <strong>Owner Signature:</strong>{" "}
                      {agreementModal.rental.owner_agreed ? "Signed Digitally" : "Pending"}
                    </div>
                  </div>
                </div>
                <h6 className="fw-bold">Transaction Records</h6>
                {agreementModal.transactions.length === 0 ? (
                  <p className="text-muted small">Transactions are created once the owner accepts.</p>
                ) : (
                  <ul className="list-group list-group-flush small">
                    {agreementModal.transactions.map((t) => (
                      <li className="list-group-item d-flex justify-content-between" key={t.id}>
                        <span>
                          <code>{t.reference_code}</code> · {t.txn_type.replace("_", " ")} (
                          {t.status})
                        </span>
                        <strong>{formatINR(t.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Modal (Handover / Return / Review / Dispute) */}
      {actionModal && (
        <div className="modal d-block" style={{ backgroundColor: "rgba(15, 23, 42, 0.55)" }}>
          <div className="modal-dialog">
            <div className="modal-content rounded-4 border-0 shadow">
              <form onSubmit={submitModalAction}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold text-capitalize">
                    {actionModal.type === "handover" && "Record Pre-Rental Handover"}
                    {actionModal.type === "return" && "Record Post-Rental Return"}
                    {actionModal.type === "review" && "Submit Two-Way Review"}
                    {actionModal.type === "dispute" && "Raise Damage / Deposit Dispute"}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setActionModal(null)}
                  ></button>
                </div>
                <div className="modal-body">
                  {actionModal.type === "review" && (
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Rating (1–5 Stars)</label>
                      <select
                        className="form-select"
                        value={rating}
                        onChange={(e) => setRating(e.target.value)}
                      >
                        <option value="5">5 - Excellent</option>
                        <option value="4">4 - Good</option>
                        <option value="3">3 - Fair</option>
                        <option value="2">2 - Poor</option>
                        <option value="1">1 - Very Poor</option>
                      </select>
                    </div>
                  )}

                  {actionModal.type === "return" && (
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">
                        Damage Deduction from Deposit (Max{" "}
                        {formatINR(actionModal.rental.security_deposit_amount)})
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={actionModal.rental.security_deposit_amount}
                        step="0.01"
                        className="form-control"
                        value={deduction}
                        onChange={(e) => setDeduction(e.target.value)}
                      />
                    </div>
                  )}

                  {actionModal.type === "dispute" && (
                    <>
                      <div className="mb-3">
                        <label className="form-label small fw-semibold">Issue Type</label>
                        <select
                          className="form-select"
                          value={issueType}
                          onChange={(e) => setIssueType(e.target.value)}
                        >
                          <option value="damage">Damaged Item</option>
                          <option value="lost_item">Lost Item</option>
                          <option value="unreturned">Unreturned / Overdue</option>
                          <option value="deposit_dispute">Security Deposit Dispute</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div className="mb-3">
                        <label className="form-label small fw-semibold">Claimed Amount (₹)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className="form-control"
                          value={claimedAmount}
                          onChange={(e) => setClaimedAmount(e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  <div className="mb-2">
                    <label className="form-label small fw-semibold">
                      {actionModal.type === "review" ? "Review Comment" : "Condition / Issue Notes *"}
                    </label>
                    <textarea
                      className="form-control"
                      rows="3"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      required
                    ></textarea>
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setActionModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Submit
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
