import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";

function ComplaintForm() {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "Roads",
    latitude: null,
    longitude: null,
    image: null,
    severity: 3,
    email: localStorage.getItem('userEmail') || ""
  });
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [listening, setListening] = useState(false);

  // ─── LIVE CAMERA STATE ───
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [facingMode, setFacingMode] = useState("environment"); // back camera by default
  const [capturedPreview, setCapturedPreview] = useState(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // ─── DUPLICATE PREDICTION STATE ───
  const [dupWarning, setDupWarning] = useState(null);
  const [checkingDup, setCheckingDup] = useState(false);

  useEffect(() => {
    if (!formData.image) {
      setPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(formData.image);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [formData.image]);

  // ─── DUPLICATE CHECK ON TITLE/DESCRIPTION/CATEGORY CHANGE ───
  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.title.length > 3 && formData.latitude && formData.longitude) {
        predictDuplicate();
      } else {
        setDupWarning(null);
      }
    }, 800); // debounce 800ms
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.title, formData.description, formData.category, formData.latitude, formData.longitude]);

  const predictDuplicate = async () => {
    try {
      setCheckingDup(true);
      const res = await axios.post("http://localhost:5000/check-duplicate", {
        title: formData.title,
        description: formData.description,
        category: formData.category,
        latitude: formData.latitude,
        longitude: formData.longitude
      });
      if (res.data.isDuplicate) {
        setDupWarning(res.data);
      } else {
        setDupWarning(null);
      }
    } catch (err) {
      // silently fail — it's a prediction
      setDupWarning(null);
    } finally {
      setCheckingDup(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    if (name === "image") {
      setFormData({ ...formData, image: files[0] });
      setCapturedPreview(null);
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setFormData({ ...formData, latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      }, (err) => {
        alert("Location Access Denied. Please enable GPS for Smart Routing.");
      });
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  };

  const speakIssue = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Speech recognition not supported");

    const rec = new SpeechRecognition();
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setFormData(prev => ({ ...prev, description: prev.description + " " + transcript }));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.start();
  };

  // ─── CAMERA FUNCTIONS ───
  const startCamera = useCallback(async () => {
    setCameraError(null);
    setCameraReady(false);
    setCapturedPreview(null);
    try {
      // Stop any existing stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: facingMode,
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current.play();
          setCameraReady(true);
        };
      }
      setCameraOpen(true);
    } catch (err) {
      console.error("Camera error:", err);
      setCameraError("Unable to access camera. Please check permissions.");
    }
  }, [facingMode]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraReady(false);
  }, []);

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);

    canvas.toBlob((blob) => {
      const file = new File([blob], `live_photo_${Date.now()}.jpg`, { type: 'image/jpeg' });
      setFormData(prev => ({ ...prev, image: file }));
      setCapturedPreview(canvas.toDataURL('image/jpeg', 0.92));
      stopCamera();
    }, 'image/jpeg', 0.92);
  };

  const switchCamera = () => {
    setFacingMode(prev => prev === "environment" ? "user" : "environment");
  };

  // Restart camera when facing mode changes
  useEffect(() => {
    if (cameraOpen) {
      startCamera();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facingMode]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.latitude || !formData.longitude) return alert("Please capture GPS location first for Smart Routing.");

    setLoading(true);
    const data = new FormData();
    Object.keys(formData).forEach((key) => {
      data.append(key, formData[key]);
    });

    try {
      const res = await axios.post("http://localhost:5000/report", data);
      setSuccessData(res.data);
      setFormData({ title: "", description: "", category: "Roads", latitude: null, longitude: null, image: null, severity: 3, email: formData.email });
      setDupWarning(null);
      setCapturedPreview(null);
    } catch (err) {
      console.error(err);
      // Handle structured error responses from backend
      if (err.response && err.response.data) {
        setSuccessData(err.response.data);
      } else {
        alert("Transmission Failure. Please check your connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (successData) {
    const isFraud = successData.isFraud === true;
    const isDup = successData.isDuplicate && !isFraud;
    const trustPct = successData.trustConfidence || 0;
    const fraudReasons = successData.fraudReasons || [];

    const borderColor = isFraud ? '#ef4444' : isDup ? '#f59e0b' : 'var(--accent-green)';
    const bgColor = isFraud ? 'rgba(239, 68, 68, 0.04)' : isDup ? 'rgba(245, 158, 11, 0.04)' : 'rgba(16, 185, 129, 0.04)';

    return (
      <div className="card fade-in" style={{
        padding: '3.5rem',
        textAlign: 'center',
        border: `3px solid ${borderColor}`,
        borderRadius: '40px',
        background: bgColor
      }}>
        <div style={{ fontSize: '5rem', marginBottom: '1.5rem', animation: isFraud ? 'shake 0.5s' : 'bounce 2s infinite' }}>
          {isFraud ? '🚫' : isDup ? '🔗' : '🛡️'}
        </div>
        <h2 style={{ fontSize: '2.8rem', fontWeight: 900, letterSpacing: '-2px', marginBottom: '10px' }}>
          {isFraud ? 'FAKE' : isDup ? 'DUPLICATE' : 'TRANSMISSION'}{' '}
          <span style={{ color: borderColor }}>
            {isFraud ? 'DETECTED' : isDup ? 'MERGED' : 'COMPLETE'}
          </span>
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.2rem', maxWidth: '500px', margin: '0 auto' }}>
          {isFraud
            ? "AI verification failed. Your submission contains inconsistent or fake information."
            : isDup
              ? "A similar report already exists nearby. Your submission has been merged and upvoted to increase priority."
              : "Your civic intelligence has been hashed into the city ledger and prioritized by AI."}
        </p>

        {/* ── TRUST CONFIDENCE METER ── */}
        <div style={{ margin: '2rem auto', maxWidth: '400px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <small style={{ fontSize: '0.7rem', letterSpacing: '2px', fontWeight: 900, opacity: 0.5 }}>TRUST CONFIDENCE</small>
            <small style={{ fontSize: '0.85rem', fontWeight: 900, color: trustPct >= 60 ? 'var(--accent-green)' : trustPct >= 40 ? '#f59e0b' : '#ef4444' }}>{trustPct}%</small>
          </div>
          <div style={{ height: '8px', borderRadius: '4px', background: 'rgba(0,0,0,0.06)', overflow: 'hidden' }}>
            <div style={{
              height: '100%',
              width: `${trustPct}%`,
              borderRadius: '4px',
              background: trustPct >= 60 ? 'var(--accent-green)' : trustPct >= 40 ? '#f59e0b' : '#ef4444',
              transition: 'width 1s ease'
            }} />
          </div>
        </div>

        <div style={{ margin: '2rem 0', padding: '2.5rem', background: 'rgba(0,0,0,0.03)', borderRadius: '32px', border: '1px solid var(--glass-border)', textAlign: 'left' }}>

          {/* ── FRAUD REASONS (when fake) ── */}
          {isFraud && fraudReasons.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <small style={{ fontSize: '0.7rem', letterSpacing: '3px', fontWeight: 900, color: '#ef4444' }}>
                WHY THIS WAS FLAGGED ({fraudReasons.length} ISSUE{fraudReasons.length > 1 ? 'S' : ''})
              </small>
              <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {fraudReasons.map((reason, i) => (
                  <div key={i} style={{
                    display: 'flex', gap: '10px', alignItems: 'flex-start',
                    padding: '12px 16px', borderRadius: '12px',
                    background: 'rgba(239,68,68,0.05)',
                    border: '1px solid rgba(239,68,68,0.12)'
                  }}>
                    <span style={{ fontSize: '1rem', flexShrink: 0 }}>❌</span>
                    <span style={{ fontSize: '0.85rem', color: '#b91c1c', lineHeight: 1.5 }}>{reason}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── AI VERIFICATION RESULT ── */}
          <div style={{ marginBottom: '25px', padding: '20px', borderRadius: '15px', background: 'rgba(0,0,0,0.02)', border: '1px solid var(--glass-border)' }}>
            <small style={{ fontSize: '0.7rem', letterSpacing: '3px', opacity: 0.5, fontWeight: 900, color: successData.aiStatus === 'Valid Issue' ? 'var(--accent-green)' : successData.aiStatus === 'Fake Complaint' ? '#ef4444' : '#f59e0b' }}>
              AI AUDIT BRIEFING
            </small>
            <div style={{ fontSize: '1.4rem', marginTop: '10px', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '12px' }}>
              {successData.aiStatus === 'Valid Issue' && <><span style={{ color: 'var(--accent-green)' }}>✔ VALID ISSUE</span></>}
              {successData.aiStatus === 'Suspicious Complaint' && <><span style={{ color: '#f59e0b' }}>⚠ SUSPICIOUS COMPLAINT</span></>}
              {successData.aiStatus === 'Fake Complaint' && <><span style={{ color: '#ef4444' }}>❌ FAKE COMPLAINT DETECTED</span></>}
            </div>
            <div style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div>AI Confidence: <strong style={{ color: 'var(--primary)' }}>{successData.aiConfidence}%</strong></div>
              <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>Image Analysis: <strong>{successData.imageDetectedIssue?.toUpperCase() || 'NONE'}</strong></div>
              <div style={{ fontSize: '0.8rem', opacity: 0.7 }}>Text Signal: <strong>{successData.textDetectedIssue?.toUpperCase() || 'NONE'}</strong></div>
            </div>
          </div>

          {/* ── BLOCKCHAIN HASH ── */}
          <div style={{ marginBottom: '20px' }}>
            <small style={{ fontSize: '0.7rem', letterSpacing: '3px', opacity: 0.5, fontWeight: 900, color: 'var(--primary)' }}>
              LEDGER HASH (SHA-256)
            </small>
            <div style={{ wordBreak: 'break-all', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px', fontFamily: 'monospace', background: 'rgba(0,0,0,0.03)', padding: '12px', borderRadius: '10px' }}>
              {successData.blockchainHash}
            </div>
          </div>

          {/* ── PENALTY WARNING (if not valid) ── */}
          {successData.aiStatus !== "Valid Issue" && (
            <div style={{ marginTop: '15px', padding: '12px 16px', borderRadius: '12px', background: successData.aiStatus === 'Fake Complaint' ? 'rgba(239,68,68,0.06)' : 'rgba(245,158,11,0.06)', border: `1px solid ${successData.aiStatus === 'Fake Complaint' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)'}` }}>
              <p style={{ fontSize: '0.85rem', color: successData.aiStatus === 'Fake Complaint' ? '#b91c1c' : '#b45309', margin: 0, display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span>⚠️</span>
                <span>
                  {successData.aiStatus === 'Fake Complaint' ?
                    <strong>Reputation penalty applied. Your citizen trust score has been reduced by -20 points for a fraudulent report.</strong> :
                    <strong>Suspicious submission. Continued inconsistency will result in reputation penalties.</strong>
                  }
                </span>
              </p>
            </div>
          )}
        </div>

        <button className="btn btn-primary" onClick={() => setSuccessData(null)} style={{
          width: '100%', padding: '1.5rem', fontSize: '1.1rem', borderRadius: '20px',
          background: isFraud ? '#ef4444' : isDup ? 'linear-gradient(135deg, #f59e0b, #d97706)' : ''
        }}>
          {isFraud ? 'TRY AGAIN WITH CORRECT INFO' : isDup ? 'ACKNOWLEDGED — FILE NEW REPORT' : 'SUBMIT NEXT INCURSION'}
        </button>
      </div>
    );
  }

  return (
    <div className="card fade-in" style={{ padding: '3.5rem', border: '1px solid var(--glass-border)', borderRadius: '40px', background: 'var(--bg-card)', position: 'relative', overflow: 'hidden' }}>
      {/* Decorative Glow */}
      <div style={{ position: 'absolute', top: '-100px', left: '-100px', width: '300px', height: '300px', background: 'var(--primary)', opacity: 0.04, filter: 'blur(100px)', borderRadius: '50%', pointerEvents: 'none' }}></div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '3rem' }}>
        <div>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 900, letterSpacing: '-2px', margin: 0 }}>
            CITY <span style={{ color: "var(--primary)" }}>GUARDIAN</span> PORTAL
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem', marginTop: '5px' }}>Report infrastructure failures for priority AI resolution.</p>
        </div>
        <div style={{ background: 'rgba(0,0,0,0.03)', padding: '10px 20px', borderRadius: '15px', border: '1px solid var(--glass-border)', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-main)' }}>
          EST. RESPONSE: <span style={{ color: 'var(--primary)' }}>~48H</span>
        </div>
      </div>

      {/* ── DUPLICATE WARNING BANNER ── */}
      {dupWarning && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(245,158,11,0.08) 0%, rgba(217,119,6,0.06) 100%)',
          border: '2px solid rgba(245,158,11,0.3)',
          borderRadius: '20px',
          padding: '1.5rem 2rem',
          marginBottom: '2rem',
          animation: 'fadeIn 0.4s ease'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
            <span style={{ fontSize: '1.5rem' }}>⚠️</span>
            <span style={{ fontSize: '0.75rem', letterSpacing: '2px', fontWeight: 900, color: '#d97706' }}>POTENTIAL DUPLICATE DETECTED</span>
            {checkingDup && <div className="spinner" style={{ width: '14px', height: '14px', borderColor: '#f59e0b transparent transparent transparent' }}></div>}
          </div>
          <p style={{ fontSize: '0.95rem', color: 'var(--text-main)', margin: 0, lineHeight: 1.6 }}>
            A similar <strong>"{dupWarning.existingTitle}"</strong> report exists <strong>{dupWarning.distance}m away</strong> with <strong>{dupWarning.matchScore}% match</strong>.
            Submitting will merge your report to upvote its priority.
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>

        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '20px' }}>
          <div className="input-group">
            <label style={{ fontSize: '0.75rem', letterSpacing: '2px', fontWeight: 800, marginBottom: '10px' }}>ISSUE SIGNATURE</label>
            <input
              type="text"
              name="title"
              placeholder="e.g. Major Pipe Leak, Traffic Signal Offline"
              value={formData.title}
              onChange={handleChange}
              required
              style={{ fontSize: '1.1rem', padding: '1.5rem', borderRadius: '20px' }}
            />
          </div>
          <div className="input-group">
            <label style={{ fontSize: '0.75rem', letterSpacing: '2px', fontWeight: 800, marginBottom: '10px' }}>DOMAIN</label>
            <select name="category" value={formData.category} onChange={handleChange} style={{ fontSize: '1rem', padding: '1.5rem', borderRadius: '20px', background: '#fff' }}>
              <optgroup label="Core Infrastructure">
                <option value="Roads">ROADS & HIGHWAYS</option>
                <option value="Water">WATER & SEWERAGE</option>
                <option value="Streetlight">ENERGY & LIGHTING</option>
              </optgroup>
              <optgroup label="Environment & Safety">
                <option value="Garbage">WASTE MANAGEMENT</option>
                <option value="Traffic">TRAFFIC & SIGNAGE</option>
                <option value="Safety">PUBLIC SAFETY</option>
              </optgroup>
              <optgroup label="Community Services">
                <option value="Animal">ANIMAL WELFARE</option>
                <option value="Parks">PARKS & GREENERY</option>
                <option value="Other">GENERAL MUNICIPAL</option>
              </optgroup>
            </select>
          </div>
        </div>

        <div className="input-group">
          <label style={{ fontSize: '0.75rem', letterSpacing: '2px', fontWeight: 800, marginBottom: '10px', display: 'flex', justifyContent: 'space-between' }}>
            INTELLIGENCE BRIEFING
            <span style={{ color: 'var(--primary)', cursor: 'pointer' }} onClick={speakIssue}>
              {listening ? '🔴 RECORDING...' : '🎤 VOICE INPUT'}
            </span>
          </label>
          <textarea
            name="description"
            placeholder="Describe the hazard impact and specific location details..."
            value={formData.description}
            onChange={handleChange}
            required
            style={{ minHeight: '140px', fontSize: '1rem', padding: '1.5rem', borderRadius: '20px', lineHeight: '1.7' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px' }}>
          <div className="input-group">
            <label style={{ fontSize: '0.75rem', letterSpacing: '2px', fontWeight: 800, marginBottom: '10px' }}>SEVERITY LEVEL: <span style={{ color: formData.severity > 3 ? 'var(--accent-red)' : 'var(--primary)' }}>{formData.severity}</span></label>
            <div style={{ display: 'flex', gap: '5px', padding: '10px 0' }}>
              {[1, 2, 3, 4, 5].map(lvl => (
                <div
                  key={lvl}
                  onClick={() => setFormData({ ...formData, severity: lvl })}
                  style={{
                    flex: 1,
                    height: '10px',
                    borderRadius: '5px',
                    background: formData.severity >= lvl ? (lvl > 3 ? 'var(--accent-red)' : 'var(--primary)') : 'rgba(0,0,0,0.06)',
                    cursor: 'pointer',
                    transition: '0.3s',
                    boxShadow: formData.severity >= lvl ? (lvl > 3 ? '0 0 10px rgba(239, 68, 68, 0.3)' : '0 0 10px rgba(0, 120, 212, 0.3)') : 'none'
                  }}
                />
              ))}
            </div>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '8px' }}>
              {formData.severity === 1 && "Minor cosmetic issue (SLA: 14 Days)"}
              {formData.severity === 2 && "Moderate impact, non-critical (SLA: 7 Days)"}
              {formData.severity === 3 && "Standard infrastructure repair (SLA: 5 Days)"}
              {formData.severity === 4 && "High impact, blocking flow (SLA: 48h)"}
              {formData.severity === 5 && "CRITICAL EMERGENCY - SAFETY HAZARD (SLA: 24h)"}
            </p>
          </div>

          {/* ── VISUAL EVIDENCE + LIVE CAMERA ── */}
          <div className="input-group">
            <label style={{ fontSize: '0.75rem', letterSpacing: '2px', fontWeight: 800, marginBottom: '10px' }}>VISUAL AUDIT EVIDENCE</label>

            {/* Camera Modal */}
            {cameraOpen && (
              <div style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.85)',
                zIndex: 9999,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                backdropFilter: 'blur(8px)',
                animation: 'fadeIn 0.3s ease'
              }}>
                {/* Camera Header */}
                <div style={{
                  position: 'absolute', top: 0, left: 0, right: 0,
                  padding: '20px 30px',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  background: 'linear-gradient(180deg, rgba(0,0,0,0.6) 0%, transparent 100%)',
                  zIndex: 2
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444', animation: 'pulse 1.5s infinite' }}></div>
                    <span style={{ color: '#fff', fontSize: '0.8rem', fontWeight: 800, letterSpacing: '2px' }}>LIVE CAMERA</span>
                  </div>
                  <button
                    onClick={stopCamera}
                    type="button"
                    style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff', fontSize: '1.2rem', width: '44px', height: '44px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(10px)' }}
                  >✕</button>
                </div>

                {/* Video Feed */}
                <div style={{
                  position: 'relative',
                  width: '90%',
                  maxWidth: '640px',
                  borderRadius: '24px',
                  overflow: 'hidden',
                  border: '3px solid rgba(255,255,255,0.1)',
                  boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
                }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: '100%', display: 'block', background: '#000' }}
                  />
                  {!cameraReady && (
                    <div style={{
                      position: 'absolute', inset: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: '#111'
                    }}>
                      <div className="spinner" style={{ width: '40px', height: '40px', borderColor: '#fff transparent transparent transparent' }}></div>
                    </div>
                  )}
                  {/* Viewfinder Grid */}
                  <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                    <div style={{ position: 'absolute', top: '33%', left: 0, right: 0, height: '1px', background: 'rgba(255,255,255,0.15)' }}></div>
                    <div style={{ position: 'absolute', top: '66%', left: 0, right: 0, height: '1px', background: 'rgba(255,255,255,0.15)' }}></div>
                    <div style={{ position: 'absolute', left: '33%', top: 0, bottom: 0, width: '1px', background: 'rgba(255,255,255,0.15)' }}></div>
                    <div style={{ position: 'absolute', left: '66%', top: 0, bottom: 0, width: '1px', background: 'rgba(255,255,255,0.15)' }}></div>
                  </div>
                </div>

                {/* Camera Controls */}
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '30px',
                  marginTop: '30px'
                }}>
                  {/* Switch Camera */}
                  <button
                    onClick={switchCamera}
                    type="button"
                    style={{
                      width: '52px', height: '52px', borderRadius: '50%',
                      background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.2)',
                      color: '#fff', fontSize: '1.3rem', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      backdropFilter: 'blur(10px)', transition: '0.3s'
                    }}
                    title="Switch Camera"
                  >🔄</button>

                  {/* Capture Button */}
                  <button
                    onClick={capturePhoto}
                    type="button"
                    disabled={!cameraReady}
                    style={{
                      width: '80px', height: '80px', borderRadius: '50%',
                      background: '#fff', border: '5px solid rgba(255,255,255,0.3)',
                      cursor: cameraReady ? 'pointer' : 'not-allowed',
                      boxShadow: '0 0 30px rgba(255,255,255,0.2)',
                      transition: '0.2s', position: 'relative',
                      opacity: cameraReady ? 1 : 0.5
                    }}
                  >
                    <div style={{
                      width: '60px', height: '60px', borderRadius: '50%',
                      background: '#fff', border: '3px solid #e5e7eb',
                      position: 'absolute', top: '50%', left: '50%',
                      transform: 'translate(-50%, -50%)'
                    }}></div>
                  </button>

                  {/* Placeholder for symmetry */}
                  <div style={{ width: '52px', height: '52px' }}></div>
                </div>

                {cameraError && (
                  <p style={{ color: '#ef4444', marginTop: '20px', fontSize: '0.9rem' }}>{cameraError}</p>
                )}
              </div>
            )}

            {/* File/Camera Upload Area */}
            <div style={{ display: 'flex', gap: '10px', height: '100px' }}>
              {/* File Upload */}
              <div style={{
                flex: 1, position: 'relative', border: '2px dashed #d1d5db', borderRadius: '20px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: '0.3s', overflow: 'hidden', background: '#fafbfc'
              }}>
                <input
                  type="file"
                  name="image"
                  accept="image/*,video/*"
                  onChange={handleChange}
                  style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', zIndex: 10 }}
                />
                {(preview || capturedPreview) ? (
                  <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                    {formData.image && formData.image.type && formData.image.type.startsWith('video') ? (
                      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,120,212,0.06)' }}>
                        <span style={{ fontSize: '1.2rem', color: 'var(--text-main)' }}>🎥 {formData.image.name.slice(0, 10)}...</span>
                      </div>
                    ) : (
                      <img src={capturedPreview || preview} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '18px' }} alt="preview" />
                    )}
                    {capturedPreview && (
                      <div style={{
                        position: 'absolute', top: '6px', left: '6px',
                        background: 'rgba(16,185,129,0.9)', color: '#fff',
                        fontSize: '0.55rem', fontWeight: 800, padding: '3px 8px',
                        borderRadius: '8px', letterSpacing: '1px',
                        display: 'flex', alignItems: 'center', gap: '4px'
                      }}>
                        📷 LIVE
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.3rem', marginBottom: '3px' }}>📂</div>
                    <div style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--text-muted)' }}>UPLOAD FILE</div>
                  </div>
                )}
              </div>

              {/* Live Camera Button */}
              <button
                type="button"
                onClick={startCamera}
                style={{
                  width: '100px', border: '2px dashed rgba(0,120,212,0.3)',
                  borderRadius: '20px', background: 'rgba(0,120,212,0.04)',
                  cursor: 'pointer', display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center', gap: '5px',
                  transition: '0.3s', color: 'var(--primary)'
                }}
                onMouseOver={(e) => { e.currentTarget.style.background = 'rgba(0,120,212,0.08)'; e.currentTarget.style.borderColor = 'rgba(0,120,212,0.5)'; }}
                onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(0,120,212,0.04)'; e.currentTarget.style.borderColor = 'rgba(0,120,212,0.3)'; }}
              >
                <span style={{ fontSize: '1.5rem' }}>📸</span>
                <span style={{ fontSize: '0.6rem', fontWeight: 900, letterSpacing: '1px' }}>LIVE<br />PHOTO</span>
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '1rem' }}>
          <button type="button" className="btn btn-secondary" onClick={getLocation} style={{ padding: '1.5rem', fontSize: '0.9rem', borderRadius: '20px', border: '1px solid var(--glass-border)' }}>
            {formData.latitude ? '🔒 GEOTAG ENCRYPTED' : '📍 LOCK GPS POSITION'}
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '1.5rem', fontSize: '1.1rem', borderRadius: '20px', fontWeight: 900 }}>
            {loading ? (
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div className="spinner" style={{ width: '20px', height: '20px' }}></div> ANALYZING INTEL...
              </span>
            ) : 'TRANSMIT SECURE REPORT 🚀'}
          </button>
        </div>
      </form>

      {/* Hidden canvas for photo capture */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />
    </div>
  );
}

export default ComplaintForm;