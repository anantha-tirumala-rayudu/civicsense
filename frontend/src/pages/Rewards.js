import React from "react";
import "./Rewards.css";

const MOCK_REWARDS = [
    { id: 1, title: "1-Month Free Metro Pass", points: 150, icon: "🚇", desc: "Unlimited rides on City Metro for 30 days." },
    { id: 2, title: "Priority City Parking", points: 200, icon: "🅿️", desc: "VIP parking access in downtown zones for a week." },
    { id: 3, title: "10% Utility Bill Discount", points: 300, icon: "💡", desc: "Redeem 10% off on your next municipal electricity or water bill." },
    { id: 4, title: "Mayor's 'City Guardian' Certificate", points: 50, icon: "🎖️", desc: "A digitally signed certificate from the Mayor's office." },
    { id: 5, title: "Free Zoo Tickets (x2)", points: 100, icon: "🦁", desc: "Entry for two to the Municipal Zoo & Botanical Garden." },
    { id: 6, title: "Property Tax Rebate Token", points: 1000, icon: "🏠", desc: "High-tier reward offering a 1% rebate on annual property tax." }
];

export default function Rewards() {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    // For demo if user does not have points property in localstorage, we'll give them a mock number or fetch it
    const citizenPoints = user.points || 120; // Default mock score
    const citizenLevel = citizenPoints >= 500 ? 'Gold' : citizenPoints >= 200 ? 'Silver' : 'Bronze';
    const levelColor = citizenLevel === 'Gold' ? '#ffd700' : citizenLevel === 'Silver' ? '#9ba1ad' : '#cd7f32';

    return (
        <div className="fade-in" style={{ padding: '2rem 3rem', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ textAlign: "center", marginBottom: "3rem" }}>
                <h1 style={{ fontSize: "3rem", fontWeight: 900, marginBottom: "1rem" }}>
                    CIVIC <span style={{ color: "var(--primary)" }}>REWARDS</span>
                </h1>
                <p style={{ color: "var(--text-muted)", fontSize: "1.2rem", maxWidth: "600px", margin: "0 auto" }}>
                    Your active participation keeps our city running. Spend your Civic Points to unlock exclusive government perks.
                </p>
            </div>

            <div className="card" style={{ padding: "2rem", marginBottom: "3rem", display: "flex", justifyContent: "space-between", alignItems: "center", borderLeft: `6px solid ${levelColor}` }}>
                <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                    <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: `linear-gradient(135deg, ${levelColor}, #fff)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem' }}>
                        {citizenLevel === 'Gold' ? '🏆' : citizenLevel === 'Silver' ? '🥈' : '🥉'}
                    </div>
                    <div>
                        <div style={{ fontSize: "0.85rem", letterSpacing: "2px", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase" }}>Current Status</div>
                        <h2 style={{ fontSize: "1.8rem", margin: 0 }}>{citizenLevel} Guardian</h2>
                    </div>
                </div>
                <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: "0.85rem", letterSpacing: "2px", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase" }}>Available Points</div>
                    <h2 style={{ fontSize: "2.5rem", color: "var(--primary)", margin: 0, fontWeight: 900 }}>{citizenPoints}</h2>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "2rem" }}>
                {MOCK_REWARDS.map(r => (
                    <div key={r.id} className="card reward-card" style={{ padding: "2rem", display: "flex", flexDirection: "column", opacity: citizenPoints >= r.points ? 1 : 0.6 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1rem" }}>
                            <span style={{ fontSize: "3rem" }}>{r.icon}</span>
                            <span style={{ background: "rgba(0,120,212,0.1)", color: "var(--primary)", fontWeight: 900, padding: "8px 16px", borderRadius: "20px" }}>
                                {r.points} PTS
                            </span>
                        </div>
                        <h3 style={{ fontSize: "1.2rem", fontWeight: 800, marginBottom: "0.5rem" }}>{r.title}</h3>
                        <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", flex: 1 }}>{r.desc}</p>

                        <button
                            className={`btn ${citizenPoints >= r.points ? 'btn-primary' : 'btn-secondary'}`}
                            disabled={citizenPoints < r.points}
                            style={{ width: "100%", marginTop: "1.5rem", padding: "12px", borderRadius: "10px" }}
                            onClick={() => alert(`🎫 Reward Redeemed! Your ${r.title} voucher has been sent to your email.`)}
                        >
                            {citizenPoints >= r.points ? "REDEEM NOW" : `NEED ${r.points - citizenPoints} MORE PTS`}
                        </button>
                    </div>
                ))}
            </div>

            <style>{`
        .reward-card {
            transition: all 0.3s ease;
        }
        .reward-card:hover {
            transform: translateY(-5px);
            box-shadow: 0 10px 30px rgba(0,0,0,0.1);
        }
      `}</style>
        </div>
    );
}
