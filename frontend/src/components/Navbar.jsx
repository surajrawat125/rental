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
  const navItems = [
    { id: "browse", label: "Browse Items", icon: "bi-grid" },
  ];

  if (user) {
    navItems.push(
      { id: "listings", label: "My Listings", icon: "bi-box-seam" },
      { id: "rentals", label: "Rentals & History", icon: "bi-arrow-left-right" },
      { id: "messages", label: "Messages", icon: "bi-chat-dots" },
      { id: "verification", label: "Verification", icon: "bi-shield-check" }
    );
    if (user.role === "admin") {
      navItems.push({ id: "admin", label: "Admin Panel", icon: "bi-speedometer2" });
    }
  }

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark sticky-top shadow-sm">
      <div className="container">
        <button
          className="navbar-brand btn btn-link text-decoration-none fw-bold d-flex align-items-center gap-2 p-0"
          onClick={() => setActiveTab("browse")}
        >
          <span className="badge bg-primary rounded-3 p-2">
            <i className="bi bi-repeat"></i>
          </span>
          <span>RentMate</span>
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
                  className={`nav-link btn btn-link px-3 rounded-2 ${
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
                {/* Notifications dropdown */}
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

                <div className="text-light small d-none d-xl-flex align-items-center gap-2 ms-1">
                  <span>{user.full_name}</span>
                  {user.account_status === "verified" ? (
                    <span className="badge bg-success">
                      <i className="bi bi-patch-check-fill me-1"></i>Verified
                    </span>
                  ) : (
                    <span className="badge bg-warning text-dark">Pending</span>
                  )}
                </div>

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
