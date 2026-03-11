import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import io from 'socket.io-client';
import {
    Chart as ChartJS, CategoryScale, LinearScale, BarElement,
    ArcElement, LineElement, PointElement, Tooltip, Legend, Filler
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import "leaflet.heat";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, LineElement, PointElement, Tooltip, Legend, Filler);

const socket = io('http://localhost:5000');
const API = 'http://localhost:5000';
const token = () => localStorage.getItem('token');
const authH = () => ({ Authorization: `Bearer ${token()}` });

// ── small helpers ──
const fmt = (n) => Number(n || 0).toLocaleString();
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

const TABS = [
    { id: 'overview', icon: '🏛️', label: 'OVERVIEW' },
    { id: 'feed', icon: '🎫', label: 'MISSION FEED' },
    { id: 'analytics', icon: '📊', label: 'ANALYTICS' },
    { id: 'heatmap', icon: '🔥', label: 'LIVE HEATMAP' },
    { id: 'departments', icon: '🏢', label: 'DEPARTMENTS' },
    { id: 'citizens', icon: '👥', label: 'CITIZENS' },
];

const STATUS_COLORS = {
    Pending: '#f7971e',
    'In Progress': '#00d2ff',
    Resolved: '#00f260',
    'Flagged/Suspicious': '#ff4b2b',
};

function KpiCard({ label, value, color, sub, icon }) {
    return (
        <div style={{
            background: 'rgba(255,255,255,0.03)', border: `1px solid ${color}33`,
            borderLeft: `4px solid ${color}`, borderRadius: 20, padding: '1.6rem',
            transition: 'all .3s', cursor: 'default',
        }}
            onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
            <div style={{ fontSize: '1.6rem', marginBottom: 8 }}>{icon}</div>
            <div style={{ fontSize: '.65rem', fontWeight: 800, opacity: .55, letterSpacing: 1 }}>{label}</div>
            <div style={{ fontSize: '2rem', fontWeight: 900, color, marginTop: 4 }}>{value}</div>
            {sub && <div style={{ fontSize: '.7rem', color: 'var(--text-muted)', marginTop: 4 }}>{sub}</div>}
        </div>
    );
}

function StatusBadge({ status }) {
    const color = STATUS_COLORS[status] || '#9ba1ad';
    return (
        <span style={{
            padding: '3px 10px', borderRadius: 20, fontSize: '.6rem',
            fontWeight: 700, background: color + '22', color, textTransform: 'uppercase', whiteSpace: 'nowrap'
        }}>{status}</span>
    );
}

function ProgressBar({ value, max, color }) {
    const w = max ? Math.min(100, (value / max) * 100) : 0;
    return (
        <div style={{ height: 6, background: 'rgba(255,255,255,.06)', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${w}%`, background: color, borderRadius: 10, transition: 'width 1s ease' }} />
        </div>
    );
}

// ── CHART DEFAULTS ──
const chartOpts = (yLabel) => ({
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { labels: { color: '#9ba1ad', font: { size: 11 } } } },
    scales: {
        x: { ticks: { color: '#9ba1ad', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,.04)' } },
        y: { ticks: { color: '#9ba1ad', font: { size: 10 } }, grid: { color: 'rgba(255,255,255,.04)' }, title: { display: !!yLabel, text: yLabel, color: '#9ba1ad' } }
    }
});

const donutOpts = {
    responsive: true, maintainAspectRatio: false, cutout: '72%',
    plugins: { legend: { position: 'right', labels: { color: '#9ba1ad', font: { size: 11 }, padding: 14 } } }
};

export default function AdminPanel() {
    const [tab, setTab] = useState('overview');
    const [complaints, setComplaints] = useState([]);
    const [stats, setStats] = useState({});
    const [trends, setTrends] = useState([]);
    const [departments, setDepartments] = useState([]);
    const [citizens, setCitizens] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedC, setSelectedC] = useState(null);
    const [isUpdating, setIsUpdating] = useState(false);
    const [search, setSearch] = useState('');
    const [filterStatus, setFilterStatus] = useState('All');
    const [filterCat, setFilterCat] = useState('All');
    const [filterAI, setFilterAI] = useState('All');
    const [selectedIds, setSelectedIds] = useState([]);
    const [notification, setNotification] = useState(null);
    const [adminNote, setAdminNote] = useState('');
    const noteTimer = useRef(null);

    const notify = useCallback((msg, type = 'success') => {
        setNotification({ msg, type });
        clearTimeout(noteTimer.current);
        noteTimer.current = setTimeout(() => setNotification(null), 3000);
    }, []);

    const fetchAll = useCallback(async () => {
        try {
            const h = authH();
            const results = await Promise.allSettled([
                axios.get(`${API}/complaints`, { headers: h }),
                axios.get(`${API}/analytics`),
                axios.get(`${API}/admin/stats/trends`, { headers: h }),
                axios.get(`${API}/admin/departments`, { headers: h }),
                axios.get(`${API}/admin/citizens`, { headers: h }),
            ]);
            if (results[0].status === 'fulfilled') setComplaints(results[0].value.data);
            if (results[1].status === 'fulfilled') setStats(results[1].value.data);
            if (results[2].status === 'fulfilled') setTrends(results[2].value.data);
            if (results[3].status === 'fulfilled') setDepartments(results[3].value.data);
            if (results[4].status === 'fulfilled') setCitizens(results[4].value.data);
            const failures = results.filter(r => r.status === 'rejected');
            if (failures.length > 0) console.warn('Some API calls failed:', failures.map(f => f.reason?.message));
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAll();
        socket.on('new_complaint', (c) => { setComplaints(p => [c, ...p]); notify('🚨 New complaint received!', 'info'); });
        socket.on('status_update', (u) => setComplaints(p => p.map(c => c._id === u._id ? u : c)));
        socket.on('bulk_update', () => fetchAll());
        return () => { socket.off('new_complaint'); socket.off('status_update'); socket.off('bulk_update'); };
    }, [fetchAll, notify]);

    const updateComplaint = async (id, payload) => {
        setIsUpdating(true);
        try {
            await axios.put(`${API}/complaints/${id}/status`, payload, { headers: authH() });
            if (selectedC?._id === id) setSelectedC(p => ({ ...p, ...payload }));
            notify('✅ Updated successfully');
        } catch (e) {
            notify('❌ ' + (e.response?.data?.message || 'Action failed'), 'error');
        } finally { setIsUpdating(false); }
    };

    const bulkAction = async (action) => {
        if (!selectedIds.length) return notify('Select complaints first', 'error');
        try {
            await axios.post(`${API}/complaints/bulk-action`, { ids: selectedIds, action }, { headers: authH() });
            setSelectedIds([]);
            notify(`✅ ${selectedIds.length} complaints updated`);
            fetchAll();
        } catch (e) { notify('❌ Bulk action failed', 'error'); }
    };

    const exportCSV = () => {
        const rows = [
            ['Title', 'Category', 'Department', 'Status', 'Priority', 'Area', 'Email', 'Cost', 'Date'],
            ...complaints.map(c => [
                c.title, c.category, c.department, c.status, c.priorityLevel,
                c.area, c.email, c.estimatedCost, new Date(c.createdAt).toLocaleDateString()
            ])
        ];
        const csv = rows.map(r => r.map(v => `"${v || ''}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `civicsense_report_${Date.now()}.csv`; a.click();
        URL.revokeObjectURL(url);
        notify('📥 CSV exported!');
    };

    // filtered feed
    const filtered = complaints.filter(c => {
        const q = search.toLowerCase();
        const matchQ = !q || c.title?.toLowerCase().includes(q) || c.area?.toLowerCase().includes(q) || c.email?.toLowerCase().includes(q);
        const matchS = filterStatus === 'All' || c.status === filterStatus;
        const matchC = filterCat === 'All' || c.category === filterCat;
        const matchAI = filterAI === 'All' || c.aiStatus === filterAI;
        return matchQ && matchS && matchC && matchAI;
    });

    const categories = ['All', ...new Set(complaints.map(c => c.category).filter(Boolean))];

    if (loading) return (
        <div style={{ height: '90vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: 56, height: 56, border: '3px solid transparent', borderTop: '3px solid #00d2ff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            <h2 style={{ marginTop: 20, letterSpacing: 3, fontSize: '1.2rem', color: '#00d2ff' }}>INITIALIZING COMMAND CENTER...</h2>
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
    );

    return (
        <div className="fade-in" style={{ padding: '0 3rem 6rem', maxWidth: 1600, margin: '0 auto' }}>
            <style>{adminCSS}</style>

            {/* Notification Toast */}
            {notification && (
                <div style={{
                    position: 'fixed', top: 90, right: 30, zIndex: 9999,
                    background: notification.type === 'error' ? '#ff4b2b22' : notification.type === 'info' ? '#00d2ff22' : '#00f26022',
                    border: `1px solid ${notification.type === 'error' ? '#ff4b2b' : notification.type === 'info' ? '#00d2ff' : '#00f260'}`,
                    color: '#fff', padding: '14px 24px', borderRadius: 14, fontWeight: 700,
                    animation: 'fadeIn .3s ease', backdropFilter: 'blur(20px)', boxShadow: '0 10px 40px rgba(0,0,0,.4)'
                }}>{notification.msg}</div>
            )}

            {/* Ticker */}
            <div style={{ background: 'var(--primary)', color: '#000', padding: '8px 0', margin: '0 -3rem 2.5rem', overflow: 'hidden' }}>
                <div className="ticker-inner">
                    {[...Array(4)].map((_, i) => (
                        <span key={i} style={{ marginRight: 60, fontWeight: 900, fontSize: '.8rem', letterSpacing: 1 }}>
                            ⚡ SYSTEM: OPERATIONAL &nbsp;•&nbsp; PENDING: {complaints.filter(c => c.status === 'Pending').length} &nbsp;•&nbsp;
                            CRITICAL: {complaints.filter(c => c.priorityLevel === 'High').length} &nbsp;•&nbsp;
                            AI SYNC: ACTIVE &nbsp;•&nbsp; BLOCKCHAIN: VERIFIED &nbsp;•
                        </span>
                    ))}
                </div>
            </div>

            {/* Hero Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2.5rem' }}>
                <div>
                    <div style={{ fontSize: '.7rem', color: 'var(--primary)', fontWeight: 800, letterSpacing: 2, marginBottom: 4 }}>CIVICSENSE ∙ ADMIN COMMAND CENTER</div>
                    <h1 style={{ fontSize: '3.2rem', fontWeight: 900, letterSpacing: '-2px', margin: 0, lineHeight: 1 }}>
                        GOVERNANCE <span style={{ color: 'var(--primary)' }}>RADAR</span>
                    </h1>
                    <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>Executive Intelligence &amp; Smart Infrastructure Audit</p>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                    <button className="btn btn-secondary" onClick={fetchAll}>🔄 Refresh</button>
                    <button className="btn btn-primary" onClick={exportCSV}>📥 Export CSV</button>
                </div>
            </div>

            {/* Top KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 20, marginBottom: '2.5rem' }}>
                <KpiCard icon="📋" label="TOTAL COMPLAINTS" value={fmt(stats.total)} color="#00d2ff" sub={`${pct(stats.resolved, stats.total)}% resolved`} />
                <KpiCard icon="⏳" label="PENDING" value={fmt(stats.pending)} color="#f7971e" sub="Awaiting action" />
                <KpiCard icon="⚙️" label="IN PROGRESS" value={fmt(stats.inProgress)} color="#9d50bb" sub="Being addressed" />
                <KpiCard icon="✅" label="RESOLVED" value={fmt(stats.resolved)} color="#00f260" sub="Completed" />
                <KpiCard icon="🏦" label="CAPEX EXPOSURE" value={`₹${fmt(stats.govIntel?.totalBudgetEstimate)}`} color="#ff4b2b" sub="Estimated budget" />
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 6, marginBottom: '2.5rem', borderBottom: '1px solid rgba(255,255,255,.06)', paddingBottom: 0 }}>
                {TABS.map(t => (
                    <button key={t.id} onClick={() => setTab(t.id)} style={{
                        padding: '12px 22px', borderRadius: '12px 12px 0 0', border: 'none', cursor: 'pointer', fontWeight: 700,
                        fontSize: '.75rem', letterSpacing: 1, transition: 'all .2s',
                        background: tab === t.id ? 'rgba(0,210,255,.12)' : 'transparent',
                        color: tab === t.id ? 'var(--primary)' : 'var(--text-muted)',
                        borderBottom: tab === t.id ? '2px solid var(--primary)' : '2px solid transparent',
                    }}>{t.icon} {t.label}</button>
                ))}
            </div>

            {/* ── OVERVIEW TAB ── */}
            {tab === 'overview' && <OverviewTab stats={stats} trends={trends} complaints={complaints} setSelectedC={setSelectedC} updateComplaint={updateComplaint} setTab={setTab} />}

            {/* ── FEED TAB ── */}
            {tab === 'feed' && (
                <FeedTab
                    complaints={complaints} filtered={filtered} categories={categories}
                    search={search} setSearch={setSearch}
                    filterStatus={filterStatus} setFilterStatus={setFilterStatus}
                    filterCat={filterCat} setFilterCat={setFilterCat}
                    filterAI={filterAI} setFilterAI={setFilterAI}
                    selectedIds={selectedIds} setSelectedIds={setSelectedIds}
                    setSelectedC={setSelectedC} updateComplaint={updateComplaint}
                    bulkAction={bulkAction}
                />
            )}

            {/* ── ANALYTICS TAB ── */}
            {tab === 'analytics' && <AnalyticsTab stats={stats} trends={trends} complaints={complaints} />}

            {/* ── HEATMAP TAB ── */}
            {tab === 'heatmap' && <HeatmapTab complaints={complaints} />}

            {/* ── DEPARTMENTS TAB ── */}
            {tab === 'departments' && <DepartmentsTab departments={departments} />}

            {/* ── CITIZENS TAB ── */}
            {tab === 'citizens' && <CitizensTab citizens={citizens} />}

            {/* Detail Modal */}
            {selectedC && (
                <DetailModal
                    c={selectedC} isUpdating={isUpdating}
                    adminNote={adminNote} setAdminNote={setAdminNote}
                    onClose={() => { setSelectedC(null); setAdminNote(''); }}
                    onUpdate={updateComplaint}
                />
            )}
        </div>
    );
}

// ═══════════════════════════════════════════════
// OVERVIEW TAB
// ═══════════════════════════════════════════════
function OverviewTab({ stats, trends, complaints, setSelectedC, updateComplaint, setTab }) {
    const PALETTE = ['#00d2ff', '#9d50bb', '#00f260', '#f7971e', '#ff4b2b', '#ffd700', '#3a7bd5'];

    const catData = {
        labels: stats.categories?.map(c => c._id) || [],
        datasets: [{
            label: 'Reports',
            data: stats.categories?.map(c => c.count) || [],
            backgroundColor: PALETTE,
            borderRadius: 8
        }]
    };

    const trendData = {
        labels: trends.map(t => t.label),
        datasets: [
            { label: 'Total', data: trends.map(t => t.total), borderColor: '#00d2ff', backgroundColor: 'rgba(0,210,255,.1)', fill: true, tension: .4 },
            { label: 'Resolved', data: trends.map(t => t.resolved), borderColor: '#00f260', backgroundColor: 'rgba(0,242,96,.08)', fill: true, tension: .4 },
        ]
    };

    const statusData = {
        labels: ['Pending', 'In Progress', 'Resolved', 'Flagged'],
        datasets: [{ data: [stats.pending, stats.inProgress, stats.resolved, complaints.filter(c => c.status === 'Flagged/Suspicious').length], backgroundColor: ['#f7971e', '#00d2ff', '#00f260', '#ff4b2b'], borderWidth: 0 }]
    };

    // Recent issues sorted by creation date (newest first)
    const recentIssues = [...complaints].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);
    const timeAgo = (date) => {
        const s = Math.floor((Date.now() - new Date(date)) / 1000);
        if (s < 60) return `${s}s ago`;
        if (s < 3600) return `${Math.floor(s / 60)}m ago`;
        if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
        return `${Math.floor(s / 86400)}d ago`;
    };

    return (
        <div>
            {/* ── LATEST INCIDENTS (the key missing piece) ── */}
            <div className="glass-card" style={{ padding: '1.8rem', marginBottom: 24, borderLeft: '4px solid #00d2ff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 800, margin: 0 }}>
                        🚨 LATEST INCIDENTS
                        <span style={{ marginLeft: 10, fontSize: '.7rem', padding: '3px 10px', borderRadius: 20, background: 'rgba(0,210,255,.15)', color: '#00d2ff', fontWeight: 700 }}>
                            {complaints.filter(c => c.status === 'Pending').length} NEW
                        </span>
                    </h3>
                    <button className="btn btn-secondary" style={{ fontSize: '.65rem', padding: '8px 16px' }} onClick={() => setTab('feed')}>VIEW ALL →</button>
                </div>
                {recentIssues.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No issues reported yet</div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {recentIssues.map(c => (
                            <div key={c._id} onClick={() => setSelectedC(c)} style={{
                                display: 'flex', alignItems: 'center', gap: 14, padding: '12px 16px',
                                background: c.status === 'Pending' ? 'rgba(247,151,30,.04)' : 'rgba(255,255,255,.02)',
                                borderRadius: 14, cursor: 'pointer', transition: 'all .2s',
                                borderLeft: c.priorityLevel === 'High' ? '3px solid #ff4b2b' : c.status === 'Pending' ? '3px solid #f7971e' : '3px solid transparent',
                            }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(0,210,255,.06)'; e.currentTarget.style.transform = 'translateX(4px)'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = c.status === 'Pending' ? 'rgba(247,151,30,.04)' : 'rgba(255,255,255,.02)'; e.currentTarget.style.transform = 'translateX(0)'; }}
                            >
                                <div style={{ width: 38, height: 38, borderRadius: 12, background: `${STATUS_COLORS[c.status] || '#9ba1ad'}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0 }}>
                                    {c.status === 'Pending' ? '⏳' : c.status === 'In Progress' ? '⚙️' : c.status === 'Resolved' ? '✅' : '🚩'}
                                </div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 700, fontSize: '.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {c.isDuplicate && <span style={{ color: '#ffd700', fontSize: '.55rem', marginRight: 5 }}>[DUPE]</span>}
                                        {c.title}
                                    </div>
                                    <div style={{ fontSize: '.68rem', color: 'var(--text-muted)', marginTop: 2 }}>
                                        {c.category} • {c.area} • {c.email}
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                                    <StatusBadge status={c.status} />
                                    <span style={{ fontSize: '.65rem', color: 'var(--text-muted)', minWidth: 50, textAlign: 'right' }}>{timeAgo(c.createdAt)}</span>
                                    {c.status !== 'Resolved' && (
                                        <button className="btn btn-primary" style={{ fontSize: '.55rem', padding: '5px 10px' }}
                                            onClick={(e) => { e.stopPropagation(); updateComplaint(c._id, { status: 'Resolved' }); }}>✅</button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
                <div className="glass-card" style={{ padding: '1.8rem' }}>
                    <h3 style={{ marginBottom: '1.2rem', fontSize: '1rem', fontWeight: 800 }}>📈 6-MONTH RESOLUTION TREND</h3>
                    <div style={{ height: 260 }}><Line data={trendData} options={chartOpts()} /></div>
                </div>
                <div className="glass-card" style={{ padding: '1.8rem' }}>
                    <h3 style={{ marginBottom: '1.2rem', fontSize: '1rem', fontWeight: 800 }}>📡 STATUS DISTRIBUTION</h3>
                    <div style={{ height: 260 }}><Doughnut data={statusData} options={donutOpts} /></div>
                </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24 }}>
                <div className="glass-card" style={{ padding: '1.8rem' }}>
                    <h3 style={{ marginBottom: '1.2rem', fontSize: '1rem', fontWeight: 800 }}>🏙️ CATEGORY BREAKDOWN</h3>
                    <div style={{ height: 280 }}><Bar data={catData} options={chartOpts('Count')} /></div>
                </div>
                <div className="glass-card" style={{ padding: '1.8rem' }}>
                    <h3 style={{ marginBottom: '1.2rem', fontSize: '1rem', fontWeight: 800 }}>⚙️ GOVERNANCE KPIs</h3>
                    {[
                        { label: 'City Health Score', val: `${stats.govIntel?.cityHealthScore || 0}%`, color: '#9d50bb', w: stats.govIntel?.cityHealthScore },
                        { label: 'Avg Resolution Time', val: '4.2 Days', color: '#00d2ff', w: 60 },
                        { label: 'Resolution Rate', val: `${pct(stats.resolved, stats.total)}%`, color: '#00f260', w: pct(stats.resolved, stats.total) },
                        { label: 'AI Trust Score', val: '88%', color: '#f7971e', w: 88 },
                    ].map((kpi, i) => (
                        <div key={i} style={{ marginBottom: 20 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '.85rem' }}>
                                <span style={{ color: 'var(--text-muted)' }}>{kpi.label}</span>
                                <span style={{ fontWeight: 800, color: kpi.color }}>{kpi.val}</span>
                            </div>
                            <ProgressBar value={kpi.w} max={100} color={kpi.color} />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// FEED TAB
// ═══════════════════════════════════════════════
function FeedTab({ complaints, filtered, categories, search, setSearch, filterStatus, setFilterStatus, filterCat, setFilterCat, filterAI, setFilterAI, selectedIds, setSelectedIds, setSelectedC, updateComplaint, bulkAction }) {
    const toggleId = (id) => setSelectedIds(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
    const allChecked = filtered.length > 0 && filtered.every(c => selectedIds.includes(c._id));

    return (
        <div>
            {/* Controls */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                    placeholder="🔍 Search complaints, area, email..."
                    value={search} onChange={e => setSearch(e.target.value)}
                    style={{ flex: 1, minWidth: 220, margin: 0, padding: '12px 16px', fontSize: '.9rem' }}
                />
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 160, margin: 0 }}>
                    {['All', 'Pending', 'In Progress', 'Resolved', 'Flagged/Suspicious'].map(s => <option key={s}>{s}</option>)}
                </select>
                <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ width: 140, margin: 0 }}>
                    {categories.map(c => <option key={c}>{c}</option>)}
                </select>
                <select value={filterAI} onChange={e => setFilterAI(e.target.value)} style={{ width: 180, margin: 0 }}>
                    {['All', 'Valid Issue', 'Suspicious Complaint', 'Fake Complaint'].map(s => <option key={s}>{s}</option>)}
                </select>
                {selectedIds.length > 0 && (
                    <div style={{ display: 'flex', gap: 8 }}>
                        <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '.8rem', alignSelf: 'center' }}>{selectedIds.length} selected</span>
                        <button className="btn btn-secondary" style={{ fontSize: '.65rem', padding: '8px 14px' }} onClick={() => bulkAction('progress')}>▶ IN PROGRESS</button>
                        <button className="btn btn-primary" style={{ fontSize: '.65rem', padding: '8px 14px' }} onClick={() => bulkAction('resolve')}>✅ RESOLVE ALL</button>
                        <button className="btn btn-secondary" style={{ fontSize: '.65rem', padding: '8px 14px', color: '#ff4b2b' }} onClick={() => bulkAction('flag')}>🚩 FLAG ALL</button>
                    </div>
                )}
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '1.4rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
                    <h3 style={{ margin: 0, fontWeight: 800 }}>🎫 MISSION CRITICAL FEED <span style={{ color: 'var(--text-muted)', fontSize: '.8rem', fontWeight: 400 }}>({filtered.length} records)</span></h3>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <span className="status-badge" style={{ background: 'rgba(255,75,43,.12)', color: '#ff4b2b' }}>{complaints.filter(c => c.priorityLevel === 'High').length} CRITICAL</span>
                        <span className="status-badge" style={{ background: 'rgba(255,215,0,.12)', color: '#ffd700' }}>{complaints.filter(c => c.isDuplicate).length} DUPES</span>
                    </div>
                </div>
                <div style={{ maxHeight: 600, overflowY: 'auto' }}>
                    <table>
                        <thead style={{ position: 'sticky', top: 0, background: 'rgba(10,14,20,.95)', backdropFilter: 'blur(20px)', zIndex: 10 }}>
                            <tr>
                                <th style={{ padding: '1rem' }}>
                                    <input type="checkbox" checked={allChecked} onChange={() => {
                                        if (allChecked) setSelectedIds([]); else setSelectedIds(filtered.map(c => c._id));
                                    }} />
                                </th>
                                <th>INCIDENT</th><th>IMG PRED</th><th>TXT PRED</th><th>AI CONF.</th><th>STATUS</th><th>AI STATUS</th><th>PRIORITY</th><th>DATE</th><th>ACTIONS</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map(c => (
                                <tr key={c._id} style={{
                                    opacity: c.status === 'Resolved' ? .5 : 1,
                                    background: c.aiStatus === 'Fake Complaint' ? 'rgba(255,75,43,.04)' : c.aiStatus === 'Suspicious Complaint' ? 'rgba(247,151,30,.04)' : 'transparent',
                                    borderLeft: c.priorityLevel === 'High' ? '3px solid #ff4b2b' : '3px solid transparent'
                                }}>
                                    <td style={{ padding: '1rem', width: 42 }}>
                                        <input type="checkbox" checked={selectedIds.includes(c._id)} onChange={() => toggleId(c._id)} />
                                    </td>
                                    <td style={{ padding: '1rem' }}>
                                        <div style={{ fontWeight: 800, fontSize: '.95rem' }}>
                                            {c.isDuplicate && <span style={{ color: '#ffd700', fontSize: '.6rem', marginRight: 5 }}>[DUPE]</span>}
                                            {c.aiStatus === 'Fake Complaint' && <span style={{ color: '#ff4b2b', fontSize: '.6rem', marginRight: 5 }}>[FAKE]</span>}
                                            {c.title?.toUpperCase()}
                                        </div>
                                        <div style={{ fontSize: '.7rem', color: 'var(--text-muted)', marginTop: 3 }}>{c.area} • {c.email}</div>
                                    </td>
                                    <td><span style={{ fontSize: '.72rem', color: 'var(--primary)', fontWeight: 700 }}>{c.imageDetectedIssue?.toUpperCase() || 'NONE'}</span></td>
                                    <td><span style={{ fontSize: '.72rem', color: 'var(--primary)', fontWeight: 700 }}>{c.textDetectedIssue?.toUpperCase() || 'NONE'}</span></td>
                                    <td><span style={{ fontSize: '.8rem', fontWeight: 800, color: c.aiConfidence > 80 ? '#00f260' : '#f7971e' }}>{c.aiConfidence}%</span></td>
                                    <td><StatusBadge status={c.status} /></td>
                                    <td>
                                        <span style={{
                                            fontSize: '.6rem',
                                            fontWeight: 900,
                                            padding: '4px 8px',
                                            borderRadius: 4,
                                            background: c.aiStatus === 'Valid Issue' ? 'rgba(0,242,96,.1)' : c.aiStatus === 'Fake Complaint' ? 'rgba(255,75,43,.1)' : 'rgba(247,151,30,.1)',
                                            color: c.aiStatus === 'Valid Issue' ? '#00f260' : c.aiStatus === 'Fake Complaint' ? '#ff4b2b' : '#f7971e'
                                        }}>{c.aiStatus?.toUpperCase()}</span>
                                    </td>
                                    <td><span style={{ fontSize: '.65rem', fontWeight: 800, color: c.priorityLevel === 'High' ? '#ff4b2b' : c.priorityLevel === 'Medium' ? '#f7971e' : '#9ba1ad' }}>{c.priorityLevel}</span></td>
                                    <td><span style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>{new Date(c.createdAt).toLocaleDateString()}</span></td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button className="btn btn-secondary" style={{ fontSize: '.6rem', padding: '6px 12px' }} onClick={() => setSelectedC(c)}>🔍 AUDIT</button>
                                            {c.status !== 'Resolved' && (
                                                <button className="btn btn-primary" style={{ fontSize: '.6rem', padding: '6px 12px' }} onClick={() => updateComplaint(c._id, { status: 'Resolved' })}>✅</button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {filtered.length === 0 && <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>No complaints match your filters</div>}
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// ANALYTICS TAB
// ═══════════════════════════════════════════════
function AnalyticsTab({ stats, trends, complaints }) {
    const areaData = {
        labels: stats.areas?.map(a => a.area || a._id) || [],
        datasets: [
            { label: 'Total', data: stats.areas?.map(a => a.total) || [], backgroundColor: 'rgba(0,210,255,.6)', borderRadius: 6 },
            { label: 'Resolved', data: stats.areas?.map(a => a.resolved) || [], backgroundColor: 'rgba(0,242,96,.6)', borderRadius: 6 },
        ]
    };

    const severityBuckets = [0, 0, 0, 0, 0];
    complaints.forEach(c => { const s = Math.min(4, Math.max(0, (c.severityScore || 1) - 1)); severityBuckets[s]++; });
    const sevData = {
        labels: ['Sev 1', 'Sev 2', 'Sev 3', 'Sev 4', 'Sev 5'],
        datasets: [{ label: 'Complaints', data: severityBuckets, backgroundColor: ['#00f260', '#f7971e80', '#f7971e', '#ff4b2b80', '#ff4b2b'], borderRadius: 6 }]
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
                <div className="glass-card" style={{ padding: '1.8rem' }}>
                    <h3 style={{ marginBottom: '1.2rem', fontWeight: 800, fontSize: '1rem' }}>🗺️ AREA PERFORMANCE</h3>
                    <div style={{ height: 280 }}><Bar data={areaData} options={chartOpts('Count')} /></div>
                </div>
                <div className="glass-card" style={{ padding: '1.8rem' }}>
                    <h3 style={{ marginBottom: '1.2rem', fontWeight: 800, fontSize: '1rem' }}>🎯 SEVERITY DISTRIBUTION</h3>
                    <div style={{ height: 280 }}><Bar data={sevData} options={chartOpts('Count')} /></div>
                </div>
            </div>

            {/* Leaderboard */}
            <div className="glass-card" style={{ padding: '1.8rem' }}>
                <h3 style={{ marginBottom: '1.5rem', fontWeight: 800, fontSize: '1rem' }}>🏆 TOP CITIZEN REPORTERS</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 14 }}>
                    {(stats.leaderboard || []).slice(0, 6).map((u, i) => (
                        <div key={i} style={{ background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.06)', borderRadius: 16, padding: '1.2rem', display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ width: 42, height: 42, borderRadius: '50%', background: i === 0 ? 'linear-gradient(135deg,#ffd700,#f7971e)' : i === 1 ? 'linear-gradient(135deg,#9ba1ad,#fff)' : i === 2 ? 'linear-gradient(135deg,#cd7f32,#f7971e)' : 'linear-gradient(135deg,#00d2ff,#9d50bb)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '1.1rem' }}>
                                {i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: '.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u._id}</div>
                                <div style={{ fontSize: '.7rem', color: 'var(--text-muted)', marginTop: 2 }}>{u.count} reports • {u.resolved} resolved</div>
                            </div>
                            <div style={{ fontWeight: 900, color: '#00d2ff', fontSize: '1.1rem' }}>{u.count}</div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// DEPARTMENTS TAB
// ═══════════════════════════════════════════════
function DepartmentsTab({ departments }) {
    return (
        <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 20 }}>
                {departments.map((d, i) => {
                    const rate = d.resolutionRate || 0;
                    const color = rate >= 70 ? '#00f260' : rate >= 40 ? '#f7971e' : '#ff4b2b';
                    return (
                        <div key={i} className="glass-card" style={{ padding: '1.6rem', borderTop: `3px solid ${color}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                                <div>
                                    <div style={{ fontWeight: 800, fontSize: '.95rem', marginBottom: 4 }}>{d.department || d._id}</div>
                                    <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>{d.total} total complaints</div>
                                </div>
                                <div style={{ fontSize: '1.6rem', fontWeight: 900, color }}>{rate}%</div>
                            </div>
                            <div style={{ marginBottom: 12 }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.72rem', marginBottom: 6, color: 'var(--text-muted)' }}>
                                    <span>Resolution Rate</span><span style={{ color }}>{rate}%</span>
                                </div>
                                <ProgressBar value={rate} max={100} color={color} />
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                                {[
                                    { l: 'Resolved', v: d.resolved, c: '#00f260' },
                                    { l: 'Pending', v: d.pending, c: '#f7971e' },
                                    { l: 'In Prog', v: d.inProgress, c: '#00d2ff' },
                                ].map((s, j) => (
                                    <div key={j} style={{ background: 'rgba(255,255,255,.03)', borderRadius: 10, padding: '8px 10px', textAlign: 'center' }}>
                                        <div style={{ fontSize: '1.2rem', fontWeight: 900, color: s.c }}>{s.v}</div>
                                        <div style={{ fontSize: '.6rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.l}</div>
                                    </div>
                                ))}
                            </div>
                            <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', fontSize: '.72rem', color: 'var(--text-muted)' }}>
                                <span>Avg SLA: <strong style={{ color: '#00d2ff' }}>{d.avgSla} days</strong></span>
                                <span>Budget: <strong style={{ color: '#f7971e' }}>₹{fmt(d.totalBudget)}</strong></span>
                            </div>
                        </div>
                    );
                })}
                {departments.length === 0 && <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>No department data yet</div>}
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// CITIZENS TAB
// ═══════════════════════════════════════════════
function CitizensTab({ citizens }) {
    const LEVEL_COLOR = { Gold: '#ffd700', Silver: '#9ba1ad', Bronze: '#cd7f32' };
    return (
        <div>
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '1.4rem 2rem', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
                    <h3 style={{ margin: 0, fontWeight: 800 }}>👥 CITIZEN REGISTRY <span style={{ fontSize: '.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>({citizens.length} registered)</span></h3>
                </div>
                <table>
                    <thead style={{ background: 'rgba(10,14,20,.9)', backdropFilter: 'blur(10px)' }}>
                        <tr><th>#</th><th>CITIZEN</th><th>LEVEL</th><th>POINTS</th><th>REPUTATION</th><th>REPORTS</th><th>RESOLVED</th><th>FLAGGED</th><th>JOINED</th></tr>
                    </thead>
                    <tbody>
                        {citizens.map((u, i) => {
                            const lvl = u.points >= 500 ? 'Gold' : u.points >= 200 ? 'Silver' : 'Bronze';
                            return (
                                <tr key={u._id}>
                                    <td style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '.8rem' }}>{i + 1}</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'linear-gradient(135deg,var(--primary),var(--secondary))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '.9rem', flexShrink: 0 }}>
                                                {u.name?.charAt(0).toUpperCase()}
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 700, fontSize: '.9rem' }}>{u.name}</div>
                                                <div style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>{u.email}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td><span style={{ fontWeight: 800, color: LEVEL_COLOR[lvl], fontSize: '.8rem' }}>🏅 {lvl}</span></td>
                                    <td><span style={{ fontWeight: 900, color: '#00d2ff' }}>{u.points}</span></td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                            <span style={{ fontWeight: 700 }}>{u.reputation}</span>
                                            <ProgressBar value={Math.max(0, u.reputation)} max={200} color={u.reputation >= 100 ? '#00f260' : '#ff4b2b'} />
                                        </div>
                                    </td>
                                    <td style={{ fontWeight: 800 }}>{u.totalReports}</td>
                                    <td><span style={{ color: '#00f260', fontWeight: 700 }}>{u.resolvedReports}</span></td>
                                    <td><span style={{ color: u.flaggedReports > 0 ? '#ff4b2b' : 'var(--text-muted)', fontWeight: 700 }}>{u.flaggedReports}</span></td>
                                    <td style={{ fontSize: '.7rem', color: 'var(--text-muted)' }}>{new Date(u.createdAt).toLocaleDateString()}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                {citizens.length === 0 && <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>No citizens registered yet</div>}
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// DETAIL MODAL
// ═══════════════════════════════════════════════
function DetailModal({ c, isUpdating, adminNote, setAdminNote, onClose, onUpdate }) {
    const [costs, setCosts] = React.useState({ material: 5000, labor: 3000, transport: 1500, equipment: 500 });
    const [deadline, setDeadline] = React.useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
    const [nearby, setNearby] = React.useState([]);
    const [selectedContractor, setSelectedContractor] = React.useState('');
    const [loadingNearby, setLoadingNearby] = React.useState(false);

    const total = Object.values(costs).reduce((a, b) => Number(a) + Number(b), 0);
    const contractPay = Math.round(total * 0.85);

    React.useEffect(() => {
        const fetchNearby = async () => {
            setLoadingNearby(true);
            try {
                const token = localStorage.getItem('token');
                const res = await axios.get(`http://localhost:5000/nearby-contractors/${c._id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setNearby(res.data);
                if (res.data.length > 0) setSelectedContractor(res.data[0]._id);
            } catch (err) {
                console.error("Fetch contractors failed", err);
            } finally {
                setLoadingNearby(false);
            }
        };
        fetchNearby();
    }, [c._id]);

    const handleAssign = async () => {
        if (!selectedContractor) return alert("Select a contractor first");
        try {
            const token = localStorage.getItem('token');
            await axios.post(`http://localhost:5000/complaints/assign`, {
                complaintId: c._id,
                contractorId: selectedContractor,
                materialCost: costs.material,
                laborCost: costs.labor,
                transportCost: costs.transport,
                equipmentCost: costs.equipment,
                deadline
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            alert("Work Assigned Successfully! 🚀");
            onUpdate(c._id, { status: 'Assigned' });
            onClose();
        } catch (err) {
            alert("Assignment failed: " + (err.response?.data?.message || err.message));
        }
    };
    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.92)', zIndex: 2000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40, backdropFilter: 'blur(8px)' }} onClick={onClose}>
            <div className="card fade-in" style={{ maxWidth: 1080, width: '100%', padding: '3rem', borderRadius: 32, border: '1px solid var(--primary)', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }} onClick={e => e.stopPropagation()}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                    <div>
                        <div style={{ fontSize: '.65rem', color: 'var(--primary)', fontWeight: 800, letterSpacing: 2, marginBottom: 6 }}>INCIDENT AUDIT — {c._id}</div>
                        <h1 style={{ margin: 0, fontSize: '2rem', letterSpacing: '-1px' }}>{c.title?.toUpperCase()}</h1>
                        <div style={{ marginTop: 10, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                            <StatusBadge status={c.status} />
                            <span style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>SLA: <strong style={{ color: '#ff4b2b' }}>{new Date(c.expectedResolutionDate).toLocaleDateString()}</strong></span>
                            <span style={{ fontSize: '.75rem', color: 'var(--text-muted)' }}>Trust: <strong style={{ color: '#00f260' }}>{c.trustConfidence}%</strong></span>
                        </div>
                    </div>
                    <button className="btn btn-secondary" onClick={onClose}>CLOSE ✕</button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
                    {/* Media */}
                    <div>
                        <div style={{ borderRadius: 20, overflow: 'hidden', background: '#000', height: 380, border: '1px solid rgba(255,255,255,.08)' }}>
                            {c.image ? (
                                c.mediaType === 'video'
                                    ? <video src={`http://localhost:5000/uploads/${c.image}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} controls autoPlay muted />
                                    : <img src={`http://localhost:5000/uploads/${c.image}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} alt="evidence" />
                            ) : (
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-muted)', fontSize: '3rem' }}>📷</div>
                            )}
                        </div>
                        {/* Stats grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
                            {[
                                { l: 'Area', v: c.area, c: '#00d2ff' },
                                { l: 'Category', v: c.category, c: '#9d50bb' },
                                { l: 'Severity', v: c.severityScore, c: '#f7971e' },
                                { l: 'Upvotes', v: c.upvotes, c: '#ffd700' },
                                { l: 'Est. Cost', v: `₹${fmt(c.estimatedCost)}`, c: '#f7971e' },
                                { l: 'Impact Score', v: c.impactScore, c: '#00f260' },
                            ].map((s, i) => (
                                <div key={i} style={{ background: 'rgba(255,255,255,.03)', borderRadius: 12, padding: '12px 14px' }}>
                                    <div style={{ fontSize: '.6rem', color: 'var(--text-muted)', marginBottom: 4 }}>{s.l}</div>
                                    <div style={{ fontWeight: 800, color: s.c }}>{s.v}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Controls */}
                    <div>
                        <div style={{ background: 'rgba(255,255,255,.02)', padding: '1.6rem', borderRadius: 20, border: '1px solid rgba(255,255,255,.06)' }}>
                            <h4 style={{ marginBottom: 14, opacity: .6 }}>DESCRIPTION</h4>
                            <p style={{ lineHeight: 1.7, color: 'var(--text-muted)' }}>{c.description}</p>

                            <div style={{ marginTop: 24 }}>
                                <label style={{ fontSize: '.75rem', fontWeight: 700, letterSpacing: 1 }}>DEPARTMENT ASSIGNMENT</label>
                                <select value={c.department} onChange={e => onUpdate(c._id, { department: e.target.value })} disabled={isUpdating} style={{ marginTop: 8 }}>
                                    {['Roads & Highways Department', 'Urban Waste Management', 'Public Lighting & Energy', 'Municipal Water & Sewerage', 'Traffic & Signage Control', 'Animal Welfare Services', 'Parks & Landscaping Dept', 'Public Safety & Health', 'General Municipal Services'].map(d => <option key={d}>{d}</option>)}
                                </select>
                            </div>

                            <div style={{ marginTop: 20 }}>
                                <label style={{ fontSize: '.75rem', fontWeight: 700, letterSpacing: 1 }}>STATUS UPDATE</label>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                                    {['Pending', 'In Progress', 'Resolved', 'Flagged/Suspicious'].map(s => (
                                        <button key={s} className={`btn ${c.status === s ? 'btn-primary' : 'btn-secondary'}`}
                                            style={{ fontSize: '.65rem', padding: '10px' }} disabled={isUpdating}
                                            onClick={() => onUpdate(c._id, { status: s })}>{s.split('/')[0]}</button>
                                    ))}
                                </div>
                            </div>

                            <div style={{ marginTop: 20 }}>
                                <label style={{ fontSize: '.75rem', fontWeight: 700, letterSpacing: 1 }}>ADMIN NOTE</label>
                                <textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="Add internal note for this complaint..." rows={3} style={{ marginTop: 8, resize: 'vertical' }} />
                                <button className="btn btn-primary" style={{ marginTop: 8, width: '100%', fontSize: '.75rem' }}
                                    onClick={() => onUpdate(c._id, { adminNote })} disabled={isUpdating}>
                                    💾 SAVE NOTE
                                </button>
                            </div>

                            {/* CONTRACTOR ASSIGNMENT SECTION */}
                            <div style={{ marginTop: 30, padding: '20px', background: 'rgba(0,120,212,0.05)', borderRadius: 20, border: '1px solid rgba(0,120,212,0.15)' }}>
                                <h4 style={{ color: 'var(--primary)', marginBottom: 15, fontWeight: 900, display: 'flex', alignItems: 'center', gap: 10 }}>
                                    🏗️ ASSIGN CONTRACTOR
                                </h4>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
                                    {['material', 'labor', 'transport', 'equipment'].map(k => (
                                        <div key={k}>
                                            <label style={{ fontSize: '.65rem', textTransform: 'uppercase', opacity: .6 }}>{k} Cost</label>
                                            <input type="number" value={costs[k]} onChange={e => setCosts({ ...costs, [k]: e.target.value })} style={{ marginTop: 5, padding: '8px' }} />
                                        </div>
                                    ))}
                                </div>

                                <div style={{ marginBottom: 15 }}>
                                    <label style={{ fontSize: '.65rem', textTransform: 'uppercase', opacity: .6 }}>Deadline</label>
                                    <input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} style={{ marginTop: 5, padding: '8px' }} />
                                </div>

                                <div style={{ marginBottom: 15 }}>
                                    <label style={{ fontSize: '.65rem', textTransform: 'uppercase', opacity: .6 }}>Choose Nearest Partner ({nearby.length} Found)</label>
                                    <select value={selectedContractor} onChange={e => setSelectedContractor(e.target.value)} style={{ marginTop: 5 }}>
                                        {nearby.map(con => (
                                            <option key={con._id} value={con._id}>
                                                {con.companyName} ({con.rating} ⭐)
                                            </option>
                                        ))}
                                        {nearby.length === 0 && <option>No matching contractors found nearby</option>}
                                    </select>
                                </div>

                                <div style={{ background: 'rgba(0,0,0,0.1)', padding: '15px', borderRadius: 12, marginBottom: 15 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.8rem' }}>
                                        <span>Total Budget:</span>
                                        <span style={{ fontWeight: 900, color: 'var(--primary)' }}>₹{fmt(total)}</span>
                                    </div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '.7rem', marginTop: 5, opacity: .7 }}>
                                        <span>Contractor Payout (85%):</span>
                                        <span>₹{fmt(contractPay)}</span>
                                    </div>
                                </div>

                                <button className="btn btn-primary" style={{ width: '100%', background: 'linear-gradient(45deg, #00d2ff, #3a7bd5)' }}
                                    onClick={handleAssign} disabled={loadingNearby || nearby.length === 0}>
                                    APPROVE & ASSIGN WORK 🚀
                                </button>
                            </div>
                        </div>


                        {/* Blockchain strip */}
                        <div style={{ marginTop: 16, padding: '14px 18px', background: 'rgba(0,0,0,.3)', borderRadius: 14, border: '1px solid rgba(0,242,96,.15)', display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span style={{ fontSize: '1.4rem' }}>⛓️</span>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: '.6rem', opacity: .5, marginBottom: 2 }}>BLOCKCHAIN HASH</div>
                                <div style={{ fontFamily: 'monospace', fontSize: '.7rem', color: 'var(--primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.blockchainHash}</div>
                            </div>
                            <span style={{ color: '#00f260', fontSize: '1rem' }}>✓</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// HEATMAP TAB
// ═══════════════════════════════════════════════
const HeatLayer = ({ points }) => {
    const map = useMap();
    useEffect(() => {
        if (!map || !points.length) return;
        const heat = L.heatLayer(points, {
            radius: 40,
            blur: 25,
            maxZoom: 17,
            gradient: { 0.2: '#00d2ff', 0.5: '#00f260', 0.8: '#f7971e', 1: '#ff4b2b' }
        }).addTo(map);
        return () => { if (map.hasLayer(heat)) map.removeLayer(heat); };
    }, [map, points]);
    return null;
};

function HeatmapTab({ complaints }) {
    // Generate valid lat/lng array for heatmap
    const heatPoints = complaints
        .filter(c => c.latitude && c.longitude)
        .map(c => [
            c.latitude,
            c.longitude,
            (c.severityScore || 3) / 5 // Intensity based on severity
        ]);

    return (
        <div className="fade-in glass-card" style={{ padding: '2rem', height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                    <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.2rem' }}>🔥 3D TACTICAL INCIDENT HEATMAP</h3>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '5px' }}>
                        Real-time visualization of city infrastructure failures based on NLP severity and reports.
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <div className="status-badge" style={{ background: '#ff4b2b22', color: '#ff4b2b' }}>High Risk Zones</div>
                    <div className="status-badge" style={{ background: '#00d2ff22', color: '#00d2ff' }}>Stable Zones</div>
                </div>
            </div>

            <div style={{ height: '550px', borderRadius: '24px', overflow: 'hidden', border: '2px solid rgba(0,210,255,0.2)' }}>
                {heatPoints.length > 0 ? (
                    <MapContainer center={[16.506, 80.648]} zoom={13} style={{ height: "100%", width: "100%", background: '#000' }}>
                        <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
                        <HeatLayer points={heatPoints} />
                    </MapContainer>
                ) : (
                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                        Intercepting Geo-Coordinates...
                    </div>
                )}
            </div>
        </div>
    );
}

// ═══════════════════════════════════════════════
// CSS
// ═══════════════════════════════════════════════
const adminCSS = `
  .ticker-inner {
    display: flex;
    white-space: nowrap;
    animation: ticker 35s linear infinite;
  }
  @keyframes ticker {
    from { transform: translateX(0); }
    to { transform: translateX(-50%); }
  }
  .glass-card {
    background: rgba(255,255,255,.03);
    border: 1px solid rgba(255,255,255,.08);
    border-radius: 20px;
    backdrop-filter: blur(12px);
    transition: all .3s;
  }
  .glass-card:hover {
    border-color: rgba(0,210,255,.2);
    transform: translateY(-3px);
  }
  ::-webkit-scrollbar { width: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(0,210,255,.3); border-radius: 10px; }
  @keyframes pulseGlow {
    0%, 100% { box-shadow: 0 0 8px rgba(0,210,255,.2); }
    50% { box-shadow: 0 0 20px rgba(0,210,255,.4); }
  }
  @keyframes slideIn {
    from { opacity: 0; transform: translateX(-20px); }
    to { opacity: 1; transform: translateX(0); }
  }
`;
