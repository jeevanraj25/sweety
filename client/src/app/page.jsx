'use client';

import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export default function HomePage() {
  const [apiStatus, setApiStatus] = useState('Checking API...');

  useEffect(() => {
    fetch(`${API_URL}/health`)
      .then((res) => res.json())
      .then((data) => setApiStatus(`API connected (${data.status})`))
      .catch(() => setApiStatus('API unreachable (start server on port 5000)'));
  }, []);

  return (
    <main className="container">
      <h1>Sweety – Blood Glucose Tracker</h1>
      <p className="subtitle">Next.js frontend setup complete.</p>
      <p className="status">{apiStatus}</p>
    </main>
  );
}
