import React from "react";

export default function Navbar({
  user,
  activeTab,
  setActiveTab,
  notifications,
  unreadCount,
  onMarkAllRead,
  onLogout,
}) {
  const isAdmin = user?.role === "admin";

  // Separate User Page vs Admin Page navigation
  const navItems = isAdmin
    ? [
        { id: "admin", label: "Admin Console", icon: "bi-speedometer2" },
        { id: "browse", label: "Marketplace Preview", icon: "bi-grid" },
        { id: "profile", label: "Admin Profile", icon: "bi-person-gear" },
      ]
    : [
        { id: "browse", label: "Browse Items", icon: "bi-grid" },
        ...(user
          ? [
              { id: "listings", label: "My Listings", icon: "bi-box-seam" },
              { id: "rentals", label: "Rentals & History", icon: "bi-arrow-left-right" },
              { id: "messages", label: "Messages", icon: "bi-chat-dots" },
              { id: "verification", label: "Verification & Aadhaar", icon: "bi-shield-check" },
              { id: "profile", label: "My Profile", icon: "bi-person-circle" },
            ]
          : []),
      ];

  return (
    <nav
      className={`navbar navbar-expand-lg navbar-dark sticky-top shadow-sm ${
        isAdmin ? "bg-dark border-bottom border-primary" : "bg-dark"
      }`}
    >
      <div className="container-fluid container-xxl">
        <button
          className="navbar-brand btn btn-link text-decoration-none fw-bold d-flex align-items-center gap-2 p-0 text-start"
          onClick={() => setActiveTab(isAdmin ? "admin" : "browse")}
        >
          <span className={`badge rounded-3 p-2 ${isAdmin ? "bg-warning text-dark" : "bg-primary"}`}>
            <i className={`bi ${isAdmin ? "bi-shield-lock" : "bi-repeat"}`}></i>
          </span>
          <span className="d-flex flex-column lh-sm">
            <span>RentMate</span>
            <small className="fw-normal text-secondary" style={{ fontSize: "0.7rem" }}>
              Student Rental Sharing Platform
            </small>
          </span>
        </button>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#rmNavbar"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="rmNavbar">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-3 gap-1">
            {navItems.map((item) => (
              <li className="nav-item" key={item.id}>
                <button
                  className={`nav-link btn btn-link px-3 rounded-2 text-start ${
                    activeTab === item.id ? "active bg-primary text-white fw-semibold" : "text-light"
                  }`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <i className={`bi ${item.icon} me-1`}></i>
                  {item.label}
                  {item.id === "verification" &&
                    user &&
                    user.account_status !== "verified" && (
                      <span className="badge bg-warning text-dark ms-1">!</span>
                    )}
                </button>
              </li>
            ))}
          </ul>

          <div className="d-flex align-items-center gap-2">
            {user ? (
              <>
                <div className="dropdown">
                  <button
                    className="btn btn-outline-light btn-sm position-relative"
                    type="button"
                    data-bs-toggle="dropdown"
                    title="Notifications & Return Reminders"
                  >
                    <i className="bi bi-bell"></i>
                    {unreadCount > 0 && (
                      <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  <div className="dropdown-menu dropdown-menu-end p-0 shadow" style={{ width: "330px" }}>
                    <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom bg-light">
                      <span className="fw-semibold small">Notifications & Reminders</span>
                      {unreadCount > 0 && (
                        <button
                          className="btn btn-link btn-sm p-0 text-decoration-none"
                          onClick={onMarkAllRead}
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div style={{ maxHeight: "320px", overflowY: "auto" }}>
                      {notifications.length === 0 ? (
                        <div className="p-3 text-center text-muted small">No notifications yet.</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            className={`dropdown-item text-wrap py-2 border-bottom ${
                              n.is_read ? "" : "bg-primary-subtle"
                            }`}
                            onClick={() => {
                              if (n.link === "/rentals") setActiveTab("rentals");
                              else if (n.link === "/messages") setActiveTab("messages");
                              else if (n.link === "/verification") setActiveTab("verification");
                              else if (n.link === "/listings") setActiveTab("listings");
                            }}
                          >
                            <div className="d-flex justify-content-between align-items-center">
                              <span className="fw-semibold small">{n.title}</span>
                              {n.kind === "return_reminder" && (
                                <span className="badge bg-warning text-dark">Reminder</span>
                              )}
                            </div>
                            <div className="text-muted small">{n.body}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-link text-decoration-none text-light small d-none d-xl-flex align-items-center gap-2 ms-1 p-0"
                  onClick={() => setActiveTab("profile")}
                >
                  <span>{user.full_name}</span>
                  {isAdmin ? (
                    <span className="badge bg-warning text-dark">Admin</span>
                  ) : user.account_status === "verified" ? (
                    <span className="badge bg-success">
                      <i className="bi bi-patch-check-fill me-1"></i>Verified
                    </span>
                  ) : (
                    <span className="badge bg-warning text-dark">Pending</span>
                  )}
                </button>

                <button className="btn btn-outline-light btn-sm" onClick={onLogout}>
                  <i className="bi bi-box-arrow-right me-1"></i>Logout
                </button>
              </>
            ) : (
              <button
                className="btn btn-primary btn-sm px-3"
                onClick={() => setActiveTab("auth")}
              >
                <i className="bi bi-person-circle me-1"></i>Login / Register
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
