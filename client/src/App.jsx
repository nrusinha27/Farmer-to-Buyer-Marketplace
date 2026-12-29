import { useEffect, useState } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Starter EN-01 screen: checks GET /api/health to verify the frontend can reach the backend and MongoDB.
// This will be replaced with the role-aware layout shell in EN-03.
export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function checkHealth() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/health`);
      const data = await res.json();
      setHealth(data);
      if (!res.ok) {
        setError(`Server responded with status ${res.status}`);
      }
    } catch {
      setHealth(null);
      setError("Could not reach the backend server. Is it running?");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <main className="starter-container">
      <div className="starter-card">
        <h1>FarmDirect</h1>
        <p className="subtitle">
          Farmer-to-Buyer Marketplace — EN-01 Project Skeleton
        </p>

        {loading && <p>Checking backend health...</p>}

        {!loading && error && <p className="status error">{error}</p>}

        {!loading && health && (
          <div className="status-grid">
            <p>
              <strong>Backend status:</strong> {health.status}
            </p>
            <p>
              <strong>Database status:</strong> {health.db}
            </p>
          </div>
        )}

        <button type="button" onClick={checkHealth} disabled={loading}>
          Re-check Health
        </button>
      </div>
    </main>
  );
}
