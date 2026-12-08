import React, { useEffect, useState } from "react";
import { apiRequest, formatINR } from "../api";

export default function BrowsePage({
  user,
  categories,
  onSelectItem,
  onNavigate,
  refreshSignal,
  showToast,
}) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    q: "",
    category_id: "",
    availability: "",
    condition: "",
    min_price: "",
    max_price: "",
    sort: "newest",
  });

  const loadItems = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== "") params.set(k, v);
      });
      const data = await apiRequest(`/api/items?${params.toString()}`);
      setItems(data.items || []);
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [filters.category_id, filters.availability, filters.condition, filters.sort, refreshSignal]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadItems();
  };

  return (
    <div>
      {/* Hero Section (generic student platform — no college names) */}
      <div className="rm-hero p-4 p-md-5 mb-4 shadow-sm">
        <div className="row align-items-center g-4">
          <div className="col-lg-8">
            <span className="badge bg-light text-primary fw-semibold mb-2 px-3 py-2 rounded-pill">
              RentMate - Student Rental Sharing Platform
            </span>
            <h1 className="display-6 fw-bold mb-2">
              Rent Essential Gear From Verified Students
            </h1>
            <p className="lead mb-3 opacity-90 fs-6">
              Affordable short-term access to laptops, cameras, bicycles, textbooks, and lab
              gear—backed by student ID verification, digital rental agreements, and security
              deposit protection.
            </p>
            <div className="d-flex flex-wrap gap-2">
              {user ? (
                <button
                  className="btn btn-light fw-semibold text-primary"
                  onClick={() => onNavigate("listings")}
                >
                  <i className="bi bi-plus-circle me-1"></i>List an Item to Earn
                </button>
              ) : (
                <button
                  className="btn btn-light fw-semibold text-primary"
                  onClick={() => onNavigate("auth")}
                >
                  <i className="bi bi-person-plus me-1"></i>Get Started as a Student
                </button>
              )}
              {user && user.account_status !== "verified" && (
                <button
                  className="btn btn-warning fw-semibold"
                  onClick={() => onNavigate("verification")}
                >
                  <i className="bi bi-shield-exclamation me-1"></i>Complete Verification
                </button>
              )}
            </div>
          </div>
          <div className="col-lg-4 d-none d-lg-block">
            <div className="bg-white bg-opacity-10 rounded-4 p-3 border border-white border-opacity-25 small">
              <div className="fw-semibold mb-2">Built-in Trust & Safety</div>
              <div className="mb-1">
                <i className="bi bi-check-circle-fill me-2 text-warning"></i>OTP, Email & Student ID Checks
              </div>
              <div className="mb-1">
                <i className="bi bi-check-circle-fill me-2 text-warning"></i>Digital Rental Agreements
              </div>
              <div className="mb-1">
                <i className="bi bi-check-circle-fill me-2 text-warning"></i>Pre & Post Handover Tracking
              </div>
              <div>
                <i className="bi bi-check-circle-fill me-2 text-warning"></i>Escrow Deposit & Dispute Support
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="d-flex flex-wrap gap-2 mb-3">
        <button
          className={`btn btn-sm rounded-pill ${
            filters.category_id === "" ? "btn-primary" : "btn-outline-secondary bg-white"
          }`}
          onClick={() => setFilters((p) => ({ ...p, category_id: "" }))}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            className={`btn btn-sm rounded-pill ${
              String(filters.category_id) === String(cat.id)
                ? "btn-primary"
                : "btn-outline-secondary bg-white"
            }`}
            onClick={() => setFilters((p) => ({ ...p, category_id: String(cat.id) }))}
          >
            <i className={`bi ${cat.icon} me-1`}></i>
            {cat.name}
          </button>
        ))}
      </div>

      {/* Search & Advanced Filters */}
      <form onSubmit={handleSearchSubmit} className="card border-0 shadow-sm rounded-4 p-3 mb-4">
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-semibold mb-1">Search Items</label>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white">
                <i className="bi bi-search"></i>
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Laptop, DSLR, bicycle, books..."
                value={filters.q}
                onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value }))}
              />
            </div>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-semibold mb-1">Availability</label>
            <select
              className="form-select form-select-sm"
              value={filters.availability}
              onChange={(e) => setFilters((p) => ({ ...p, availability: e.target.value }))}
            >
              <option value="">All</option>
              <option value="available">Available Only</option>
              <option value="rented">Currently Rented</option>
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-semibold mb-1">Condition</label>
            <select
              className="form-select form-select-sm"
              value={filters.condition}
              onChange={(e) => setFilters((p) => ({ ...p, condition: e.target.value }))}
            >
              <option value="">Any</option>
              <option value="New">New</option>
              <option value="Like New">Like New</option>
              <option value="Good">Good</option>
              <option value="Fair">Fair</option>
            </select>
          </div>
          <div className="col-6 col-md-1">
            <label className="form-label small fw-semibold mb-1">Max ₹</label>
            <input
              type="number"
              className="form-control form-control-sm"
              placeholder="500"
              value={filters.max_price}
              onChange={(e) => setFilters((p) => ({ ...p, max_price: e.target.value }))}
            />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small fw-semibold mb-1">Sort By</label>
            <select
              className="form-select form-select-sm"
              value={filters.sort}
              onChange={(e) => setFilters((p) => ({ ...p, sort: e.target.value }))}
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
          <div className="col-md-1 d-grid">
            <button type="submit" className="btn btn-primary btn-sm">
              Filter
            </button>
          </div>
        </div>
      </form>

      {/* Listings Grid */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary"></div>
        </div>
      ) : items.length === 0 ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center text-muted">
          <i className="bi bi-inbox fs-1 mb-2"></i>
          <h5>No items match your filters</h5>
          <p className="small mb-0">Try clearing search terms or switching categories.</p>
        </div>
      ) : (
        <div className="row g-4">
          {items.map((item) => (
            <div className="col-sm-6 col-lg-4 col-xl-3" key={item.id}>
              <div
                className="card h-100 rm-card bg-white cursor-pointer"
                onClick={() => onSelectItem(item.id)}
              >
                <div className="position-relative">
                  <img
                    src={item.images?.[0] || "/uploads/demo-laptop.svg"}
                    alt={item.name}
                    className="rm-item-img"
                  />
                  <span
                    className={`badge position-absolute top-0 end-0 m-2 ${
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
                <div className="card-body d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-center small text-muted mb-1">
                    <span>
                      <i className={`bi ${item.category_icon} me-1`}></i>
                      {item.category_name}
                    </span>
                    <span className="text-warning fw-semibold">
                      ★ {item.rating_avg > 0 ? item.rating_avg : "New"}
                    </span>
                  </div>
                  <h6 className="card-title fw-bold mb-1">{item.name}</h6>
                  <p className="card-text text-muted small flex-grow-1">
                    {item.description.length > 82
                      ? `${item.description.slice(0, 82)}...`
                      : item.description}
                  </p>
                  <div className="border-top pt-2 mt-2 d-flex justify-content-between align-items-center">
                    <div>
                      <span className="fw-bold text-primary fs-6">
                        {formatINR(item.daily_price)}
                      </span>
                      <span className="text-muted small"> / day</span>
                    </div>
                    <span className="badge bg-light text-dark border">
                      {item.condition_status}
                    </span>
                  </div>
                  <div className="small text-muted mt-1">
                    <i className="bi bi-person-check me-1 text-success"></i>
                    {item.owner?.full_name}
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
