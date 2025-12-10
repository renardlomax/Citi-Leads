'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const q = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!r.ok) throw new Error((await r.json()).error || 'Login failed');
      router.push(q.get('redirect') || '/leads'); // go to leads after login
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f7f7f9' }}>
    
      <form onSubmit={onSubmit}
        style={{ width: 300, padding: 100, background: '#fff', border: '1px solid #e5e7eb',
                 borderRadius: 12, boxShadow: '0 6px 20px rgba(0,0,0,.06)' }}>
                     <h1>Citi Leads</h1>
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Sign in</h1>
        <label style={{ fontSize: 12, color: '#374151' }}>Email</label>
        <input type="email" required value={email} onChange={e=>setEmail(e.target.value)}
               placeholder="you@example.com" style={inp}/>
        <label style={{ fontSize: 12, color: '#374151', marginTop: 10 }}>Password</label>
        <input type="password" required value={password} onChange={e=>setPassword(e.target.value)}
               placeholder="••••••••" style={inp}/>
        {err && <div style={{ color: '#b91c1c', fontSize: 13, marginTop: 10 }}>{err}</div>}
        <button type="submit" disabled={loading}
          style={{ marginTop: 16, width: '100%', background: '#2563eb', color: '#fff',
                   border: '1px solid #1d4ed8', borderRadius: 10, padding: '10px 12px',
                   fontWeight: 600, cursor: 'pointer', opacity: loading ? 0.7 : 1 }}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

const inp = {
  width: '100%', marginTop: 6, padding: '10px 12px',
  borderRadius: 10, border: '1px solid #d1d5db', background: '#fff',
  outline: 'none', boxShadow: '0 1px 1px rgba(0,0,0,.03)'
};
