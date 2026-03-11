import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ComplaintForm from "./ComplaintForm";
import ComplaintMap from "./ComplaintMap";
import Login from "./pages/Login";
import Register from "./pages/Register";
import AdminPanel from "./pages/AdminPanel";
import Transparency from "./pages/Transparency";
import LiveActivityFeed from "./components/LiveActivityFeed"; // New
import ContractorDashboard from "./pages/ContractorDashboard";

import Rewards from "./pages/Rewards"; // New Rewards Page
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import io from 'socket.io-client';

const socket = io("http://localhost:5000");

function ProtectedRoute({ children }) {
  const token = localStorage.getItem('token');
  return token ? children : <Navigate to="/login" />;
}

function AdminRoute({ children }) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  return user.role === 'admin' ? children : <Navigate to="/" />;
}

function App() {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));

  useEffect(() => {
    if (!user || !user.email) return;

    const handleNew = (c) => {
      if (c.email === user.email) {
        toast.success(`Report Filed: "${c.title}" successfully recorded & prioritized!`);
      }
    };

    const handleUpdate = (c) => {
      if (c.email === user.email) {
        if (c.status === 'Resolved') {
          toast.success(`🎉 Mission Accomplished! Your report "${c.title}" has been RESOLVED.`);
        } else if (c.status === 'Flagged/Suspicious') {
          toast.error(`⚠️ Issue Flagged: Your report "${c.title}" was marked as suspicious.`);
        } else {
          toast.info(`Status Update: Your report "${c.title}" is now ${c.status}.`);
        }
      }
    };

    socket.on('new_complaint', handleNew);
    socket.on('status_update', handleUpdate);

    return () => {
      socket.off('new_complaint', handleNew);
      socket.off('status_update', handleUpdate);
    };
  }, [user]);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser({});
    window.location.href = '/login';
  };

  return (
    <Router>
      <div className="App">
        <ToastContainer position="top-right" autoClose={5000} theme="dark" />
        {user.name && (
          <nav className="navbar fade-in">
            <h1>CIVICSENSE <span>PRO</span></h1>
            <div className="nav-links">
              <button className="btn btn-secondary" onClick={() => window.location.href = '/'}>📍 Map</button>
              <button className="btn btn-secondary" onClick={() => window.location.href = '/transparency'}>📊 Insights</button>
              <button className="btn btn-secondary" onClick={() => window.location.href = '/rewards'}>🎁 Perks</button>
              <button className="btn btn-secondary" style={{ border: '1px dashed var(--primary)' }} onClick={() => window.location.href = '/contractor'}>🏗️ HUB</button>

              {user.role === 'admin' && (
                <button className="btn btn-primary" onClick={() => window.location.href = '/admin'}>⚙️ Admin</button>
              )}
              <div style={{ marginLeft: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ height: '35px', width: '35px', background: 'linear-gradient(45deg, var(--primary), var(--secondary))', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                  {user.name.charAt(0)}
                </div>
                <button className="btn btn-secondary" onClick={logout}>Exit</button>
              </div>
            </div>
          </nav>
        )}

        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/transparency" element={<Transparency />} />
          <Route path="/rewards" element={<ProtectedRoute><Rewards /></ProtectedRoute>} />
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminRoute>
                  <AdminPanel />
                </AdminRoute>
              </ProtectedRoute>
            }
          />
          <Route path="/contractor" element={<ContractorDashboard />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <div className="dashboard-grid fade-in">
                  <div className="main-content">
                    <div style={{ marginBottom: '2rem' }}>
                      <ComplaintMap />
                    </div>
                    <ComplaintForm />
                  </div>
                  <div className="sidebar">
                    <div style={{ position: 'sticky', top: '100px' }}>
                      <LiveActivityFeed />
                      <div className="card" style={{ marginTop: '20px', padding: '1.5rem', background: 'linear-gradient(45deg, rgba(0,120,212,0.06), rgba(124,58,237,0.06))' }}>
                        <h4>City Stat 📈</h4>
                        <p style={{ marginTop: '10px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>AI has processed <strong>1284</strong> reports this month with <strong>98%</strong> verification accuracy.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;