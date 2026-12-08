import React, { useEffect, useState } from "react";
import { apiRequest, formatINR, uploadFile } from "../api";

const EMPTY_FORM = {
  id: null,
  name: "",
  category_id: "",
  description: "",
  daily_price: "",
  security_deposit: "",
  condition_status: "Like New",
  availability_status: "available",
  pickup_location: "",
  image_url: "/uploads/demo-laptop.svg",
};

export default function ListingsPage({ user, categories, onRefreshItems, onNavigate, showToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadMyItems = async () => {
    setLoading(true);
    try {
      const data = await apiRequest(`/api/items?owner_id=${user.id}`);
      setItems(data.items || []);
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyItems();
  }, [user.id]);

  const startCreate = () => {
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id || "",
      pickup_location: user.institution_info || "",
    });
    setShowForm(true);
  };

  const startEdit = (item) => {
    setForm({
      id: item.id,
      name: item.name,
      category_id: item.category_id,
      description: item.description,
      daily_price: item.daily_price,
      security_deposit: item.security_deposit,
      condition_status: item.condition_status,
      availability_status: item.availability_status,
      pickup_location: item.pickup_location,
      image_url: item.images?.[0] || "/uploads/demo-laptop.svg",
    });
    setShowForm(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadFile(file);
      setForm((p) => ({ ...p, image_url: res.url }));
      showToast("Item photo uploaded!", "success");
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const saveListing = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        category_id: Number(form.category_id),
        description: form.description,
        daily_price: Number(form.daily_price),
        security_deposit: Number(form.security_deposit || 0),
        condition_status: form.condition_status,
        availability_status: form.availability_status,
        pickup_location: form.pickup_location,
        images: [form.image_url || "/uploads/demo-laptop.svg"],
      };
      if (form.id) {
        await apiRequest(`/api/items/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        showToast("Listing updated!", "success");
      } else {
        await apiRequest("/api/items", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        showToast("Listing submitted! It will go live once approved by Admin.", "success");
      }
      setShowForm(false);
      await loadMyItems();
      onRefreshItems?.();
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (item) => {
    const nextStatus = item.availability_status === "available" ? "unavailable" : "available";
    try {
      await apiRequest(`/api/items/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({ availability_status: nextStatus }),
      });
      showToast(`Item marked as ${nextStatus}.`, "info");
      loadMyItems();
      onRefreshItems?.();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const removeListing = async (item) => {
    try {
      await apiRequest(`/api/items/${item.id}`, { method: "DELETE" });
      showToast("Listing removed.", "info");
      loadMyItems();
      onRefreshItems?.();
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  const isVerified = user.account_status === "verified" || user.role === "admin";

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h3 className="fw-bold mb-1">My Listed Items</h3>
          <p className="text-muted small mb-0">
            List unused items, manage pricing, update availability, and track condition.
          </p>
        </div>
        {isVerified && (
          <button className="btn btn-primary" onClick={startCreate}>
            <i className="bi bi-plus-lg me-1"></i>Add New Listing
          </button>
        )}
      </div>

      {!isVerified && (
        <div className="alert alert-warning d-flex justify-content-between align-items-center">
          <div>
            <strong>Verification Pending:</strong> Complete student verification to publish rental
            listings.
          </div>
          <button
            className="btn btn-warning btn-sm fw-semibold"
            onClick={() => onNavigate("verification")}
          >
            Verify Now
          </button>
        </div>
      )}

      {showForm && (
        <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold mb-0">{form.id ? "Edit Listing" : "Create New Listing"}</h5>
            <button className="btn-close" onClick={() => setShowForm(false)}></button>
          </div>
          <form onSubmit={saveListing}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Item Name *</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Category *</label>
                <select
                  className="form-select"
                  value={form.category_id}
                  onChange={(e) => setForm((p) => ({ ...p, category_id: e.target.value }))}
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Condition</label>
                <select
                  className="form-select"
                  value={form.condition_status}
                  onChange={(e) => setForm((p) => ({ ...p, condition_status: e.target.value }))}
                >
                  <option>New</option>
                  <option>Like New</option>
                  <option>Good</option>
                  <option>Fair</option>
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Daily Rental Price (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  className="form-control"
                  value={form.daily_price}
                  onChange={(e) => setForm((p) => ({ ...p, daily_price: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Security Deposit (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={form.security_deposit}
                  onChange={(e) => setForm((p) => ({ ...p, security_deposit: e.target.value }))}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Pickup Location</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Main Library Helpdesk"
                  value={form.pickup_location}
                  onChange={(e) => setForm((p) => ({ ...p, pickup_location: e.target.value }))}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Description *</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  required
                ></textarea>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Upload Item Photo</label>
                <input
                  type="file"
                  className="form-control"
                  accept="image/*"
                  onChange={handleImageUpload}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Or Choose Preset Illustration</label>
                <select
                  className="form-select"
                  value={form.image_url}
                  onChange={(e) => setForm((p) => ({ ...p, image_url: e.target.value }))}
                >
                  <option value="/uploads/demo-laptop.svg">Laptop Illustration</option>
                  <option value="/uploads/demo-camera.svg">Camera Illustration</option>
                  <option value="/uploads/demo-bicycle.svg">Bicycle Illustration</option>
                  <option value="/uploads/demo-phone.svg">Smartphone Illustration</option>
                  <option value="/uploads/demo-books.svg">Textbooks Illustration</option>
                  <option value="/uploads/demo-mic.svg">Microphone Illustration</option>
                  <option value="/uploads/demo-calc.svg">Calculator Illustration</option>
                  <option value="/uploads/demo-tablet.svg">Drawing Tablet Illustration</option>
                </select>
              </div>
            </div>
            <div className="mt-3 d-flex gap-2">
              <button className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : form.id ? "Update Listing" : "Publish Listing"}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary"></div>
        </div>
      ) : items.length === 0 ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center text-muted">
          <i className="bi bi-box-seam fs-1 mb-2"></i>
          <h5>You haven't listed any items yet</h5>
          <p className="small mb-0">
            Click "Add New Listing" to share unused gear with fellow students.
          </p>
        </div>
      ) : (
        <div className="row g-4">
          {items.map((item) => (
            <div className="col-md-6 col-lg-4" key={item.id}>
              <div className="card border-0 shadow-sm rounded-4 h-100 overflow-hidden">
                <img src={item.images?.[0]} alt={item.name} className="rm-item-img" />
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-1">
                    <span className="badge bg-primary-subtle text-primary">{item.category_name}</span>
                    <div className="d-flex gap-1">
                      <span
                        className={`badge ${
                          item.approval_status === "approved"
                            ? "bg-success-subtle text-success"
                            : item.approval_status === "rejected"
                            ? "bg-danger-subtle text-danger"
                            : "bg-warning text-dark"
                        }`}
                      >
                        {item.approval_status === "approved"
                          ? "Admin Approved"
                          : item.approval_status === "rejected"
                          ? "Rejected"
                          : "Pending Admin Approval"}
                      </span>
                      <span
                        className={`badge ${
                          item.availability_status === "available"
                            ? "bg-success"
                            : item.availability_status === "rented"
                            ? "bg-warning text-dark"
                            : "bg-secondary"
                        }`}
                      >
                        {item.availability_status}
                      </span>
                    </div>
                  </div>
                  <h6 className="fw-bold">{item.name}</h6>
                  {item.approval_note && item.approval_status !== "approved" && (
                    <div className="small text-danger mb-1">Note: {item.approval_note}</div>
                  )}
                  <div className="small text-muted mb-2">
                    {formatINR(item.daily_price)}/day · Deposit {formatINR(item.security_deposit)}
                  </div>
                  <div className="mt-auto d-flex flex-wrap gap-2 pt-2 border-top">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => startEdit(item)}
                    >
                      Edit
                    </button>
                    {item.availability_status !== "rented" && (
                      <button
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => toggleAvailability(item)}
                      >
                        {item.availability_status === "available"
                          ? "Mark Unavailable"
                          : "Mark Available"}
                      </button>
                    )}
                    <button
                      className="btn btn-outline-danger btn-sm ms-auto"
                      onClick={() => removeListing(item)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
