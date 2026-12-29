import { useEffect, useState } from "react";
import Alert from "../components/Alert.jsx";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Development-only page (/dev/health) preserving the EN-01 backend & MongoDB status check.
export default function HealthCheckPage() {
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
    <section className="card" style={{ maxWidth: 520 }}>
      <span className="pill">DEV ONLY · /dev/health</span>
      <h1>Backend Health Check</h1>
      <p className="muted">
        Verifies connectivity to <code>GET /api/health</code> and MongoDB.
      </p>

      {loading && <p>Checking backend health...</p>}
      {!loading && error && <Alert type="error" message={error} />}
      {!loading && !error && health && (
        <Alert
          type="success"
          message={`Backend status: ${health.status} | Database status: ${health.db}`}
        />
      )}

      <button
        type="button"
        className="btn"
        onClick={checkHealth}
        disabled={loading}
      >
        Re-check Health
      </button>
    </section>
  );
}
