import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Chart as ChartJS, registerables } from 'chart.js';
import { Line, Pie, Radar } from 'react-chartjs-2';

// Register all ChartJS components to prevent missing controller errors
ChartJS.register(...registerables);

function Transparency() {
    const [analytics, setAnalytics] = useState({
        total: 0,
        resolved: 0,
        categories: [],
        areas: [],
        leaderboard: [],
        govIntel: {
            totalBudgetEstimate: 0,
            cityHealthScore: 0,
            envImpactAvoided: 0
        }
    });
    const [risks, setRisks] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, []);

    const fetchData = async () => {
        try {
            const [resA, resR] = await Promise.all([
                axios.get('http://localhost:5000/analytics'),
                axios.get('http://localhost:5000/predict-risk')
            ]);

            if (resA.data) setAnalytics(resA.data);
            if (resR.data) setRisks(resR.data);
        } catch (err) {
            console.error("Critical: Transparency Engine Synchronization Failure", err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return (
        <div style={{ height: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div className="spinner" style={{ width: '40px', height: '40px' }}></div>
            <p style={{ marginTop: '20px', letterSpacing: '2px', opacity: 0.6, color: 'var(--text-muted)' }}>SYNCHRONIZING PUBLIC LEDGER...</p>
        </div>
    );

    // AI Risk Radar Data - CRASH PROOFING
    const riskData = {
        labels: (risks || []).map(r => (r.area || "UNDEFINED SECTOR")),
        datasets: [{
            label: 'AI RISK PROBABILITY',
            data: (risks || []).map(r => r.riskScore || 0),
            backgroundColor: 'rgba(0, 120, 212, 0.12)',
            borderColor: '#0078d4',
            pointBackgroundColor: '#ef4444',
            borderWidth: 2,
            fill: true
        }]
    };

    // Trend Data - CRASH PROOFING
    const trendData = {
        labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
        datasets: [{
            label: 'CITIZEN ENGAGEMENT',
            data: [12, 19, 15, 25, 22, 30, (analytics.total || 0)],
            borderColor: '#0078d4',
            backgroundColor: 'rgba(0, 120, 212, 0.08)',
            fill: true,
            tension: 0.4
        }, {
            label: 'RESOLUTION SPEED',
            data: [10, 15, 12, 20, 18, 25, (analytics.resolved || 0)],
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.08)',
            fill: true,
            tension: 0.4
        }]
    };

    // Sector Data - CRASH PROOFING
    const sectorData = {
        labels: (analytics.categories || []).map(c => c._id || "Other"),
        datasets: [{
            data: (analytics.categories || []).map(c => c.count || 0),
            backgroundColor: ['#0078d4', '#7c3aed', '#10b981', '#ef4444', '#f59e0b'],
            hoverOffset: 30,
            borderWidth: 0
        }]
    };

    const lightChartOpts = {
        maintainAspectRatio: false,
        scales: {
            y: { display: true, ticks: { color: '#6b7280' }, grid: { color: 'rgba(0,0,0,0.04)' } },
            x: { ticks: { color: '#6b7280' }, grid: { color: 'rgba(0,0,0,0.04)' } }
        },
        plugins: { legend: { labels: { color: '#374151' } } }
    };

    const radarOpts = {
        maintainAspectRatio: false,
        scales: {
            r: {
                grid: { color: 'rgba(0,0,0,0.06)' },
                pointLabels: { color: '#374151' },
                ticks: { backdropColor: 'transparent', color: '#6b7280' }
            }
        },
        plugins: { legend: { labels: { color: '#374151' } } }
    };

    const pieOpts = {
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { color: '#374151', boxWidth: 10 } } }
    };

    return (
        <div className="fade-in" style={{ padding: '3rem 4rem 6rem 4rem', maxWidth: '1600px', margin: '0 auto' }}>
            {/* Executive Hub Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4rem' }}>
                <div>
                    <h1 style={{ fontSize: '4rem', fontWeight: 900, letterSpacing: '-3px', margin: 0, background: 'linear-gradient(to right, #1a1d24, #6b7280)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        CITY <span style={{ color: 'var(--primary)' }}>TRANSPARENCY</span> HUB
                    </h1>
                    <p style={{ fontSize: '1.2rem', color: 'var(--text-muted)', marginTop: '8px' }}>Public Governance Ledger & AI Predictive Infrastructure Monitor</p>
                </div>
                <div className="glass-card" style={{ padding: '20px 30px', textAlign: 'center' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--accent-green)', letterSpacing: '1px' }}>ECO-GAIN AVOIDED</div>
                    <div style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--text-main)' }}>{(analytics.govIntel?.envImpactAvoided || 0)} PTS</div>
                </div>
            </div>

            {/* Smart KPIs - CRASH PROOFED */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '25px', marginBottom: '4rem' }}>
                {[
                    { label: 'PUBLIC INCIDENTS', val: (analytics.total || 0), color: 'var(--primary)', icon: '🎫' },
                    { label: 'SLA COMPLIANCE', val: `${analytics.total > 0 ? Math.round(((analytics.resolved || 0) / analytics.total) * 100) : 0}%`, color: 'var(--accent-green)', icon: '⏱️' },
                    { label: 'BUDGET EXPOSURE', val: `₹${(analytics.govIntel?.totalBudgetEstimate || 0).toLocaleString()}`, color: '#d97706', icon: '💰' },
                    { label: 'CITY HEALTH INDEX', val: `${(analytics.govIntel?.cityHealthScore || 0)}%`, color: '#7c3aed', icon: '🏥' }
                ].map((kpi, i) => (
                    <div key={i} className="card" style={{ padding: '2.5rem', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
                        <div style={{ position: 'absolute', top: '-10px', right: '-10px', fontSize: '4rem', opacity: 0.06 }}>{kpi.icon}</div>
                        <small style={{ letterSpacing: '2px', color: 'var(--text-muted)', fontWeight: 800 }}>{kpi.label}</small>
                        <h2 style={{ fontSize: '3.5rem', margin: '15px 0', color: kpi.color, fontWeight: 900 }}>{kpi.val}</h2>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', opacity: 0.7 }}>Updated in real-time by AI Ledger</div>
                    </div>
                ))}
            </div>

            <div className="dashboard-grid" style={{ gridTemplateColumns: '1.5fr 1fr', gap: '40px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
                    {/* Public Engagement & Trend Chart */}
                    <div className="card" style={{ padding: '2rem' }}>
                        <h3 style={{ fontSize: '1.2rem', marginBottom: '2rem' }}>📈 INFRASTRUCTURE & ENGAGEMENT TRENDS</h3>
                        <div style={{ height: '350px' }}>
                            <Line data={trendData} options={lightChartOpts} />
                        </div>
                    </div>

                    {/* AI Risk Radar */}
                    <div className="card" style={{ padding: '2rem' }}>
                        <h3 style={{ fontSize: '1.2rem', marginBottom: '1.5rem' }}>🎯 SECTOR RISK RADAR (PREDICTIVE)</h3>
                        <div style={{ height: '320px' }}>
                            <Radar data={riskData} options={radarOpts} />
                        </div>
                    </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
                    {/* Sector Distribution */}
                    <div className="card" style={{ padding: '2rem' }}>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '2rem' }}>🏗️ LOAD DISTRIBUTION</h3>
                        <div style={{ height: '260px' }}>
                            <Pie data={sectorData} options={pieOpts} />
                        </div>
                    </div>

                    {/* Leaderboard - City Areas CRASH PROOFED */}
                    <div className="card" style={{ padding: '2rem' }}>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '1.5rem' }}>🏆 AREA PERFORMANCE INDEX</h3>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {(analytics.areas || []).slice(0, 5).map((area, i) => (
                                <div key={i} className="glass-card" style={{ padding: '1rem', borderLeft: `3px solid ${i === 0 ? 'var(--accent-green)' : 'var(--primary)'}` }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--text-main)' }}>{(area.area || "UNASSIGNED").toUpperCase()}</div>
                                            <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{area.total || 0} Incident Checks</div>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '1rem', fontWeight: 900, color: 'var(--accent-green)' }}>{(area.resolutionRate || 0).toFixed(1)}%</div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Citizen Leaderboard CRASH PROOFED */}
                    <div className="card" style={{ background: 'linear-gradient(135deg, #0078d4, #2563eb)', color: '#fff', padding: '2rem' }}>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '1.2rem', fontWeight: 900, color: '#fff' }}>🛡️ CITIZEN GUARDIANS</h3>
                        {(analytics.leaderboard || []).slice(0, 3).map((user, i) => (
                            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px', background: 'rgba(255,255,255,0.15)', padding: '10px', borderRadius: '10px' }}>
                                <span style={{ fontWeight: 800, fontSize: '0.75rem' }}>{(user._id || "ANONYMOUS").split('@')[0].toUpperCase()}</span>
                                <span style={{ fontWeight: 900 }}>{(user.count || 0) * 10} XP</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Transparency;
