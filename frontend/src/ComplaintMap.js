import React, { useState, useEffect, useMemo, useCallback } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "leaflet.heat";
import MarkerClusterGroup from 'react-leaflet-cluster';
import io from "socket.io-client";

// ✅ Connect to backend
const socket = io("http://localhost:5000");

// ✅ Fix default icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// ✅ Heatmap Layer Component
const HeatLayer = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (!map || !points.length) return;
    const heat = L.heatLayer(points, {
      radius: 35,
      blur: 20,
      maxZoom: 17,
      gradient: { 0.4: 'blue', 0.65: 'lime', 1: 'red' }
    }).addTo(map);
    return () => { if (map.hasLayer(heat)) map.removeLayer(heat); };
  }, [map, points]);
  return null;
};

// ✅ Auto-fit map bounds to complaint locations + user location
const AutoFitBounds = ({ complaints, userLocation }) => {
  const map = useMap();

  useEffect(() => {
    const points = [];

    // Add valid complaint coords
    complaints.forEach(c => {
      const lat = parseFloat(c.latitude);
      const lng = parseFloat(c.longitude);
      if (isValidCoord(lat, lng)) {
        points.push([lat, lng]);
      }
    });

    // Add user's current location if available
    if (userLocation) {
      points.push(userLocation);
    }

    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    } else if (userLocation) {
      map.setView(userLocation, 14);
    }
  }, [complaints, userLocation, map]);

  return null;
};

// ✅ Show user location marker
const UserLocationMarker = ({ position }) => {
  if (!position) return null;
  return (
    <Marker
      position={position}
      icon={L.divIcon({
        className: 'user-location-icon',
        html: `<div style="width:18px;height:18px;border-radius:50%;background:#3b82f6;border:4px solid rgba(59,130,246,0.3);box-shadow:0 0 16px rgba(59,130,246,0.6);animation:pulse 2s infinite"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      })}
    >
      <Popup><strong>📍 Your Location</strong></Popup>
    </Marker>
  );
};

// Validate coordinates
function isValidCoord(lat, lng) {
  return (
    typeof lat === 'number' && !isNaN(lat) &&
    typeof lng === 'number' && !isNaN(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180
  );
}

// Get status color
function getStatusColor(status) {
  switch (status) {
    case 'Resolved': return '#10b981';
    case 'In Progress': return '#3b82f6';
    case 'Flagged/Suspicious': return '#ef4444';
    default: return '#f59e0b'; // Pending
  }
}

// Get priority icon
function getPriorityIcon(complaint) {
  const isHigh = complaint.priorityLevel === 'High';
  const isResolved = complaint.status === 'Resolved';
  const color = isResolved ? '#10b981' : (isHigh ? '#ef4444' : getStatusColor(complaint.status));

  return L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="
      background: ${color};
      width: 14px; height: 14px;
      border-radius: 50%;
      border: 3px solid #fff;
      box-shadow: 0 0 10px ${color}66;
      ${isResolved ? 'opacity: 0.6;' : ''}
    "></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });
}

const ComplaintMap = () => {
  const [complaints, setComplaints] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showHeat, setShowHeat] = useState(false);
  const [filter, setFilter] = useState('All');
  const [userLocation, setUserLocation] = useState(null);
  const [mapReady, setMapReady] = useState(false);

  // Fetch user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        },
        (err) => {
          console.warn("Geolocation denied:", err.message);
          // Fallback — will auto-fit to complaints instead
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  }, []);

  // Fetch complaints + socket listeners
  useEffect(() => {
    fetch("http://localhost:5000/complaints")
      .then((res) => res.json())
      .then((data) => {
        // Filter out complaints with invalid coords
        const valid = data.filter(c => {
          const lat = parseFloat(c.latitude);
          const lng = parseFloat(c.longitude);
          return isValidCoord(lat, lng);
        });
        setComplaints(valid);
        setMapReady(true);
      })
      .catch(err => {
        console.error("Failed to load complaints:", err);
        setMapReady(true);
      });

    socket.on("new_complaint", (newComplaint) => {
      const lat = parseFloat(newComplaint.latitude);
      const lng = parseFloat(newComplaint.longitude);
      if (isValidCoord(lat, lng)) {
        setComplaints((prev) => [...prev, newComplaint]);
      }
    });

    socket.on("status_update", (updated) => {
      setComplaints((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
    });

    return () => {
      socket.off("new_complaint");
      socket.off("status_update");
    };
  }, []);

  const filteredComplaints = useMemo(() =>
    complaints.filter(c => filter === 'All' || c.status === filter),
    [complaints, filter]
  );

  const heatPoints = useMemo(() =>
    complaints
      .filter(c => isValidCoord(parseFloat(c.latitude), parseFloat(c.longitude)))
      .map(c => [
        parseFloat(c.latitude),
        parseFloat(c.longitude),
        (c.priorityScore || 5) / 10
      ]),
    [complaints]
  );

  // Calculate initial center: user location, or first complaint, or India center
  const initialCenter = useMemo(() => {
    if (userLocation) return userLocation;
    if (complaints.length > 0) {
      const first = complaints[0];
      return [parseFloat(first.latitude), parseFloat(first.longitude)];
    }
    return [20.5937, 78.9629]; // Center of India as fallback
  }, [userLocation, complaints]);

  const getTimeAgo = useCallback((dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  }, []);

  const stats = useMemo(() => {
    const total = complaints.length;
    const pending = complaints.filter(c => c.status === 'Pending').length;
    const resolved = complaints.filter(c => c.status === 'Resolved').length;
    const highPriority = complaints.filter(c => c.priorityLevel === 'High').length;
    return { total, pending, resolved, highPriority };
  }, [complaints]);

  return (
    <div style={{ height: "600px", width: "100%", position: 'relative', borderRadius: '24px', overflow: 'hidden', border: '1px solid var(--glass-border)', boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}>
      <MapContainer center={initialCenter} zoom={13} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {/* Auto-fit to actual complaint locations */}
        {mapReady && <AutoFitBounds complaints={complaints} userLocation={userLocation} />}

        {/* User location dot */}
        <UserLocationMarker position={userLocation} />

        {showHeat && <HeatLayer points={heatPoints} />}

        <MarkerClusterGroup chunkedLoading maxClusterRadius={80}>
          {filteredComplaints.map((c) => {
            const lat = parseFloat(c.latitude);
            const lng = parseFloat(c.longitude);
            if (!isValidCoord(lat, lng)) return null;
            return (
              <Marker
                key={c._id}
                position={[lat, lng]}
                eventHandlers={{ click: () => setSelected(c) }}
                icon={getPriorityIcon(c)}
              >
                <Popup className="custom-popup">
                  <div style={{ minWidth: '220px', padding: '10px' }}>
                    <h4 style={{ color: 'var(--primary)', marginBottom: '8px', borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: '5px' }}>{c.title}</h4>
                    <div style={{ fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '6px', color: '#374151' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Sector:</span> <strong>{c.category}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Urgency:</span> <strong style={{ color: c.priorityLevel === 'High' ? '#ef4444' : '#374151' }}>{c.priorityLevel}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>AI Score:</span> <strong>{c.priorityScore ? c.priorityScore.toFixed(1) : '—'}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Area:</span> <strong>{c.area || '—'}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Reported:</span> <strong>{getTimeAgo(c.createdAt)}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Coords:</span>
                        <strong style={{ fontSize: '0.7rem', fontFamily: 'monospace' }}>{lat.toFixed(5)}, {lng.toFixed(5)}</strong>
                      </div>
                    </div>
                    <div style={{ marginTop: '15px' }} className={`status-badge status-${c.status.toLowerCase().replace(/\//g, "-").replace(" ", "-")}`}>
                      {c.status}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MarkerClusterGroup>
      </MapContainer>

      {/* ── Map Toolbar ── */}
      <div style={{ position: 'absolute', top: '20px', left: '20px', right: '20px', zIndex: 1000, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pointerEvents: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', pointerEvents: 'auto' }}>
          <button
            className={`btn ${showHeat ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setShowHeat(!showHeat)}
            style={{ fontSize: '0.75rem', padding: '10px 20px', backdropFilter: 'blur(10px)', border: '1px solid var(--glass-border)', background: showHeat ? '' : 'rgba(255,255,255,0.9)' }}
          >
            {showHeat ? '📡 LIVE INTELLIGENCE' : '🔥 INCIDENT HEATMAP'}
          </button>

          {/* Live Stats Mini Bar */}
          <div style={{
            background: 'rgba(255,255,255,0.92)', padding: '8px 14px',
            borderRadius: '12px', border: '1px solid var(--glass-border)',
            backdropFilter: 'blur(20px)', fontSize: '0.65rem', fontWeight: 700,
            display: 'flex', gap: '12px', color: '#374151',
            boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
          }}>
            <span>📊 {stats.total}</span>
            <span style={{ color: '#f59e0b' }}>⏳ {stats.pending}</span>
            <span style={{ color: '#10b981' }}>✅ {stats.resolved}</span>
            <span style={{ color: '#ef4444' }}>🔴 {stats.highPriority}</span>
          </div>
        </div>

        <div style={{ display: 'flex', background: 'rgba(255,255,255,0.92)', padding: '5px', borderRadius: '12px', border: '1px solid var(--glass-border)', backdropFilter: 'blur(20px)', pointerEvents: 'auto', boxShadow: '0 4px 16px rgba(0,0,0,0.08)' }}>
          {['All', 'Pending', 'In Progress', 'Resolved'].map(s => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              style={{
                background: filter === s ? 'var(--primary)' : 'transparent',
                color: filter === s ? '#fff' : '#374151',
                border: 'none',
                borderRadius: '8px',
                padding: '8px 15px',
                fontSize: '0.7rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.3s'
              }}
            >
              {s.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* ── Detail Panel ── */}
      {selected && (
        <div className="card fade-in" style={{
          position: 'absolute',
          top: '80px',
          right: '25px',
          width: '350px',
          maxHeight: '480px',
          overflowY: 'auto',
          zIndex: 1000,
          background: 'rgba(255,255,255,0.97)',
          padding: '2rem',
          border: '1px solid var(--primary)',
          backdropFilter: 'blur(30px)',
          borderRadius: '24px',
          boxShadow: '0 20px 48px rgba(0,0,0,0.12)'
        }}>
          <button onClick={() => setSelected(null)} style={{ float: 'right', background: 'none', border: 'none', color: 'var(--text-main)', cursor: 'pointer', fontSize: '1.5rem', opacity: 0.6 }}>✕</button>
          <h3 style={{ fontSize: '1.4rem', marginBottom: '5px', letterSpacing: '-0.5px', color: 'var(--text-main)' }}>{selected.title}</h3>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            Reported: {new Date(selected.createdAt).toLocaleString()} • {selected.area || '—'}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '20px' }}>
            <div style={{ padding: '8px', textAlign: 'center', borderBottom: `2px solid ${(selected.severityScore || 0) >= 4 ? 'var(--accent-red)' : 'var(--primary)'}`, background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
              <small style={{ fontSize: '0.5rem', display: 'block', opacity: 0.6 }}>SEVERITY</small>
              <strong style={{ fontSize: '1rem', color: (selected.severityScore || 0) >= 4 ? 'var(--accent-red)' : 'var(--primary)' }}>{selected.severityScore || 3}</strong>
            </div>
            <div style={{ padding: '8px', textAlign: 'center', background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
              <small style={{ fontSize: '0.5rem', display: 'block', opacity: 0.6 }}>IMPACT</small>
              <strong style={{ fontSize: '1rem', color: 'var(--accent-green)' }}>{selected.impactScore?.toFixed(0) || '—'}</strong>
            </div>
            <div style={{ padding: '8px', textAlign: 'center', background: 'rgba(0,0,0,0.02)', borderRadius: '8px' }}>
              <small style={{ fontSize: '0.5rem', display: 'block', opacity: 0.6 }}>TRUST</small>
              <strong style={{ fontSize: '1rem', color: '#d97706' }}>{selected.trustConfidence || 0}%</strong>
            </div>
          </div>

          {/* Location Info */}
          <div style={{ marginBottom: '15px', padding: '10px 14px', background: 'rgba(59,130,246,0.04)', borderRadius: '12px', border: '1px solid rgba(59,130,246,0.1)' }}>
            <small style={{ fontSize: '0.6rem', opacity: 0.6, letterSpacing: '1px', fontWeight: 800 }}>📍 PRECISE COORDINATES</small>
            <div style={{ fontFamily: 'monospace', fontSize: '0.85rem', marginTop: '4px', color: 'var(--text-main)' }}>
              {parseFloat(selected.latitude).toFixed(6)}, {parseFloat(selected.longitude).toFixed(6)}
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ fontSize: '0.7rem', opacity: 0.6, letterSpacing: '1px' }}>GOVERNANCE TIMELINE</label>
            <div style={{ marginTop: '10px', padding: '10px', borderLeft: '2px solid var(--primary)', position: 'relative' }}>
              <div style={{ fontSize: '0.8rem', marginBottom: '8px' }}>
                <span style={{ color: 'var(--primary)' }}>●</span> Submitted: Verified by AI neural audit.
              </div>
              <div style={{ fontSize: '0.8rem', opacity: selected.status === 'Pending' ? 0.3 : 1 }}>
                <span style={{ color: 'var(--accent-green)' }}>●</span> Resolution Goal: {selected.expectedResolutionDate ? new Date(selected.expectedResolutionDate).toLocaleDateString() : '—'}
              </div>
            </div>
          </div>

          {selected.image && (
            <div style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid rgba(0,0,0,0.08)', background: '#f9fafb', marginBottom: '1.5rem' }}>
              {selected.mediaType === 'video' ? (
                <video src={`http://localhost:5000/uploads/${selected.image}`} style={{ width: '100%', height: '180px', objectFit: 'cover' }} autoPlay muted loop />
              ) : (
                <img src={`http://localhost:5000/uploads/${selected.image}`} alt="evidence" style={{ width: '100%', height: '180px', objectFit: 'cover' }} />
              )}
            </div>
          )}

          <button className="btn btn-primary" style={{ width: '100%', padding: '15px', fontSize: '0.85rem', fontWeight: 800 }}>TRANSMIT ONSITE FEEDBACK</button>
        </div>
      )}
    </div>
  );
};

export default ComplaintMap;