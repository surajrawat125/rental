import React, { useEffect, useState } from "react";
import { apiRequest, getToken, setToken } from "./api";
import AdminPage from "./components/AdminPage";
import AuthPage from "./components/AuthPage";
import BrowsePage from "./components/BrowsePage";
import ItemModal from "./components/ItemModal";
import ListingsPage from "./components/ListingsPage";
import MessagesPage from "./components/MessagesPage";
import Navbar from "./components/Navbar";
import ProfilePage from "./components/ProfilePage";
import RentalsPage from "./components/RentalsPage";
import VerificationPage from "./components/VerificationPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState("browse");
  const [categories, setCategories] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [chatTarget, setChatTarget] = useState(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [toast, setToast] = useState(null);

  const showToast = (message, variant = "info") => {
    setToast({ message, variant, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 3800 ? null : prev));
    }, 4000);
  };

  const loadCategories = async () => {
    try {
      const data = await apiRequest("/api/categories");
      setCategories(data.categories || []);
    } catch {
      // ignore initial error
    }
  };

  const loadNotifications = async () => {
    if (!getToken()) return;
    try {
      const data = await apiRequest("/api/notifications");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCategories();
    const token = getToken();
    if (!token) {
      if (window.location.pathname === "/admin") {
        setActiveTab("auth");
      }
      setAuthChecked(true);
      return;
    }
    apiRequest("/api/auth/me")
      .then((data) => {
        setUser(data.user);
        if (data.user.role === "admin") {
          setActiveTab("admin");
        }
        loadNotifications();
      })
      .catch(() => {
        setToken("");
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const handleAuthSuccess = (loggedInUser) => {
    setUser(loggedInUser);
    loadNotifications();
    if (loggedInUser.role === "admin") {
      setActiveTab("admin");
    } else if (loggedInUser.account_status !== "verified") {
      setActiveTab("verification");
    } else {
      setActiveTab("browse");
    }
  };

  const handleLogout = () => {
    setToken("");
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    setActiveTab("browse");
    showToast("Signed out successfully.", "info");
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest("/api/notifications/read-all", { method: "POST" });
      loadNotifications();
    } catch {
      // ignore
    }
  };

  const openChatWith = (peer, item = null, rentalId = null) => {
    if (!user) {
      setActiveTab("auth");
      return;
    }
    setChatTarget({ peer, item, rentalId });
    setActiveTab("messages");
  };

  return (
    <div className="min-vh-100 d-flex flex-column">
      <Navbar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAllRead={handleMarkAllRead}
        onLogout={handleLogout}
      />

      {toast && (
        <div
          className="position-fixed bottom-0 end-0 p-3"
          style={{ zIndex: 1080, maxWidth: "380px" }}
        >
          <div className={`alert alert-${toast.variant} shadow border-0 mb-0 d-flex align-items-center justify-content-between gap-2`}>
            <span className="small fw-semibold">{toast.message}</span>
            <button
              type="button"
              className="btn-close btn-sm"
              onClick={() => setToast(null)}
            ></button>
          </div>
        </div>
      )}

      <main className="container-fluid container-xxl py-4 flex-grow-1">
        {!authChecked ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary"></div>
          </div>
        ) : (
          <>
            {activeTab === "browse" && (
              <BrowsePage
                user={user}
                categories={categories}
                onSelectItem={(id) => setSelectedItemId(id)}
                onNavigate={setActiveTab}
                refreshSignal={refreshSignal}
                showToast={showToast}
              />
            )}

            {activeTab === "auth" && (
              <AuthPage onAuthSuccess={handleAuthSuccess} showToast={showToast} />
            )}

            {activeTab === "verification" && user && (
              <VerificationPage
                user={user}
                onUserUpdated={(u) => setUser(u)}
                showToast={showToast}
              />
            )}

            {activeTab === "profile" && user && (
              <ProfilePage
                user={user}
                onUserUpdated={(u) => setUser(u)}
                onNavigate={setActiveTab}
                showToast={showToast}
              />
            )}

            {activeTab === "listings" && user && (
              <ListingsPage
                user={user}
                categories={categories}
                onRefreshItems={() => setRefreshSignal((s) => s + 1)}
                onNavigate={setActiveTab}
                showToast={showToast}
              />
            )}

            {activeTab === "rentals" && user && (
              <RentalsPage
                user={user}
                onMessagePeer={openChatWith}
                showToast={showToast}
              />
            )}

            {activeTab === "messages" && user && (
              <MessagesPage
                user={user}
                initialPeer={chatTarget}
                showToast={showToast}
              />
            )}

            {activeTab === "admin" && user?.role === "admin" && (
              <AdminPage
                categories={categories}
                onRefreshCategories={loadCategories}
                showToast={showToast}
              />
            )}
          </>
        )}
      </main>

      <footer className="bg-white border-top py-3 mt-auto">
        <div className="container-fluid container-xxl d-flex flex-wrap justify-content-between align-items-center small text-muted gap-2">
          <span>
            <strong>RentMate - Student Rental Sharing Platform</strong>
          </span>
          <span>Aadhaar & Student ID Verified · Admin-Approved Listings · Digital Agreements</span>
        </div>
      </footer>

      {selectedItemId && (
        <ItemModal
          itemId={selectedItemId}
          user={user}
          onClose={() => setSelectedItemId(null)}
          onNavigate={setActiveTab}
          onMessageOwner={openChatWith}
          showToast={showToast}
          onRentalCreated={() => {
            setRefreshSignal((s) => s + 1);
            loadNotifications();
          }}
        />
      )}
    </div>
  );
}
