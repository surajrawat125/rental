import React, { useEffect, useState } from "react";
import { apiRequest } from "../api";

export default function MessagesPage({ user, initialPeer, showToast }) {
  const [threads, setThreads] = useState([]);
  const [selectedPeer, setSelectedPeer] = useState(initialPeer?.peer || null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const loadThreads = async (peerId) => {
    try {
      const q = peerId ? `?peer_id=${peerId}` : "";
      const data = await apiRequest(`/api/messages${q}`);
      setThreads(data.threads || []);
      if (peerId) {
        setMessages(data.messages || []);
      } else if (!selectedPeer && data.threads?.length > 0) {
        const first = data.threads[0].peer;
        setSelectedPeer(first);
        const detail = await apiRequest(`/api/messages?peer_id=${first.id}`);
        setMessages(detail.messages || []);
      }
    } catch (err) {
      showToast(err.message, "danger");
    }
  };

  useEffect(() => {
    if (initialPeer?.peer) {
      setSelectedPeer(initialPeer.peer);
      loadThreads(initialPeer.peer.id);
    } else {
      loadThreads(selectedPeer?.id);
    }
  }, [initialPeer?.peer?.id]);

  const selectPeer = (peer) => {
    setSelectedPeer(peer);
    loadThreads(peer.id);
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!selectedPeer || !body.trim()) return;
    setSending(true);
    try {
      await apiRequest("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          receiver_id: selectedPeer.id,
          item_id: initialPeer?.item?.id || null,
          rental_id: initialPeer?.rentalId || null,
          body: body.trim(),
        }),
      });
      setBody("");
      await loadThreads(selectedPeer.id);
    } catch (err) {
      showToast(err.message, "danger");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div className="mb-4">
        <h3 className="fw-bold mb-1">Student Messaging</h3>
        <p className="text-muted small mb-0">
          Coordinate pickup times, item details, and return handovers directly.
        </p>
      </div>

      <div className="row g-3">
        <div className="col-md-4">
          <div className="card border-0 shadow-sm rounded-4 rm-chat-list">
            <div className="card-header bg-white fw-bold border-bottom">Conversations</div>
            <div className="list-group list-group-flush">
              {selectedPeer && !threads.some((t) => t.peer.id === selectedPeer.id) && (
                <button
                  className="list-group-item list-group-item-action active"
                  onClick={() => selectPeer(selectedPeer)}
                >
                  <div className="fw-semibold">{selectedPeer.full_name}</div>
                  <div className="small opacity-75">New conversation</div>
                </button>
              )}
              {threads.length === 0 && !selectedPeer ? (
                <div className="p-4 text-center text-muted small">
                  No messages yet. Open any listing and click "Chat Owner" to start!
                </div>
              ) : (
                threads.map((t) => (
                  <button
                    key={t.peer.id}
                    className={`list-group-item list-group-item-action ${
                      selectedPeer?.id === t.peer.id ? "active" : ""
                    }`}
                    onClick={() => selectPeer(t.peer)}
                  >
                    <div className="d-flex justify-content-between align-items-center">
                      <span className="fw-semibold">{t.peer.full_name}</span>
                      {t.unread_count > 0 && (
                        <span className="badge bg-danger rounded-pill">{t.unread_count}</span>
                      )}
                    </div>
                    <div className="small text-truncate opacity-75">{t.last_message}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="col-md-8">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            {selectedPeer ? (
              <>
                <div className="d-flex justify-content-between align-items-center pb-2 mb-3 border-bottom">
                  <div>
                    <h6 className="fw-bold mb-0">{selectedPeer.full_name}</h6>
                    <div className="small text-muted">
                      {selectedPeer.institution_info || "Student Member"} ·{" "}
                      {selectedPeer.department || "Verified Peer"}
                    </div>
                  </div>
                  <button
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => loadThreads(selectedPeer.id)}
                  >
                    <i className="bi bi-arrow-clockwise me-1"></i>Refresh
                  </button>
                </div>

                <div className="rm-chat-messages mb-3 d-flex flex-column gap-2">
                  {messages.length === 0 ? (
                    <div className="text-center text-muted small my-auto">
                      Send a message below to discuss item condition or pickup details.
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rm-bubble ${
                          m.sender_id === user.id ? "rm-bubble-me" : "rm-bubble-peer"
                        }`}
                      >
                        {m.item_name && (
                          <div className="small opacity-75 mb-1">
                            <i className="bi bi-tag me-1"></i>
                            {m.item_name}
                          </div>
                        )}
                        <div>{m.body}</div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={sendMessage} className="input-group">
                  <input
                    type="text"
                    className="form-control"
                    placeholder={`Message ${selectedPeer.full_name}...`}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />
                  <button className="btn btn-primary" disabled={sending}>
                    <i className="bi bi-send me-1"></i>Send
                  </button>
                </form>
              </>
            ) : (
              <div className="py-5 text-center text-muted">
                Select a conversation on the left or chat with an item owner from Browse.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
