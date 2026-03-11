import React, { useState, useEffect } from 'react';
import axios from 'axios';
import io from 'socket.io-client';

const socket = io("http://localhost:5000");

const ContractorDashboard = () => {
    const [jobs, setJobs] = useState([]);
    const [contractors, setContractors] = useState([]);
    const [contractor, setContractor] = useState(null);
    const [notification, setNotification] = useState(null); // Real-time job popup

    useEffect(() => {
        axios.get("http://localhost:5000/nearby-contractors-all").then(res => {
            setContractors(res.data);
            if (res.data.length > 0) setContractor(res.data[0]);
        });
    }, []);

    useEffect(() => {
        if (!contractor) return;

        const fetchJobs = async () => {
            const res = await axios.get(`http://localhost:5000/contractor/jobs/${contractor._id}`);
            setJobs(res.data);
        };

        fetchJobs();

        const handleNewJob = (data) => {
            console.log("Job Assigned Event Received:", data);
            if (data.contractorId === contractor._id) {
                setNotification(data);
                fetchJobs();
            }
        };

        socket.on("job_assigned", handleNewJob);
        return () => socket.off("job_assigned", handleNewJob);
    }, [contractor]);

    const handleAction = async (jobId, status) => {
        await axios.put(`http://localhost:5000/jobs/${jobId}/status`, { status });
        setJobs(jobs.map(j => j._id === jobId ? { ...j, status } : j));
        if (notification && notification._id === jobId) setNotification(null);
    };

    if (!contractor) return <div style={{ color: 'white', padding: 50 }}>Initializing Neural Contractor Interface...</div>;

    return (
        <div style={{ padding: '2rem', background: '#0f172a', minHeight: '100vh', color: 'white' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 style={{ fontSize: '2.5rem', fontWeight: 900 }}>CONTRACTOR <span style={{ color: 'var(--primary)' }}>HUB</span></h1>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10 }}>
                        <p style={{ opacity: 0.7, margin: 0 }}>Active As:</p>
                        <select
                            value={contractor?._id}
                            onChange={(e) => setContractor(contractors.find(c => c._id === e.target.value))}
                            style={{ padding: '4px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.1)', color: 'white', border: '1px solid rgba(255,255,255,0.2)' }}
                        >
                            {contractors.map(c => <option key={c._id} value={c._id}>{c.companyName}</option>)}
                        </select>
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>{contractor.rating} ⭐</div>
                    <div style={{ fontSize: '.7rem', opacity: .5 }}>PERFORMANCE RATING</div>
                </div>
            </div>

            {notification && (
                <div style={{ position: 'fixed', top: '2rem', right: '2rem', zIndex: 5000, width: 400, background: '#1e293b', border: '2px solid var(--primary)', borderRadius: 24, padding: '2rem', boxShadow: '0 20px 50px rgba(0,0,0,0.5)', animation: 'slideIn 0.5s ease' }}>
                    <h2 style={{ fontSize: '1.5rem', marginBottom: 15 }}>🚨 NEW JOB ASSIGNMENT</h2>
                    <div style={{ marginBottom: 15, background: 'rgba(255,255,255,0.05)', padding: 15, borderRadius: 12 }}>
                        <div style={{ fontWeight: 800 }}>{notification.complaint.title}</div>
                        <div style={{ fontSize: '.8rem', opacity: .7 }}>{notification.complaint.area}</div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: '.9rem', marginBottom: 20 }}>
                        <div>
                            <div style={{ opacity: .5, fontSize: '.7rem' }}>PAYMENT</div>
                            <div style={{ fontWeight: 800, color: 'var(--primary)' }}>₹{notification.contractorPayment}</div>
                        </div>
                        <div>
                            <div style={{ opacity: .5, fontSize: '.7rem' }}>DEADLINE</div>
                            <div style={{ fontWeight: 800 }}>{new Date(notification.completionDeadline).toLocaleDateString()}</div>
                        </div>
                    </div>
                    <div style={{ marginBottom: 20, fontSize: '.8rem' }}>
                        <div style={{ opacity: .5 }}>ASSIGNED ENGINEER</div>
                        <div style={{ fontWeight: 700 }}>{notification.engineer.name} ({notification.engineer.phone})</div>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => handleAction(notification._id, "Accepted")}>ACCEPT</button>
                        <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => handleAction(notification._id, "Declined")}>DECLINE</button>
                    </div>
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))', gap: 20 }}>
                {jobs.map(job => (
                    <div key={job._id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 24, padding: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 15 }}>
                            <div style={{ padding: '4px 12px', background: 'rgba(0,120,212,0.1)', color: 'var(--primary)', borderRadius: 20, fontSize: '.7rem', fontWeight: 800 }}>{job.complaintId.category}</div>
                            <div style={{ fontSize: '.7rem', opacity: .5 }}>{job.status}</div>
                        </div>
                        <h3 style={{ fontSize: '1.2rem', marginBottom: 10 }}>{job.complaintId.title}</h3>
                        <p style={{ fontSize: '.9rem', opacity: .7, height: 40, overflow: 'hidden' }}>{job.complaintId.description}</p>

                        <div style={{ margin: '20px 0', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 20 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                                <span style={{ opacity: .6 }}>Total Budget:</span>
                                <strong>₹{job.totalEstimatedCost}</strong>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <span style={{ opacity: .6 }}>Your Payout:</span>
                                <strong style={{ color: 'var(--primary)' }}>₹{job.contractorPayment}</strong>
                            </div>
                        </div>

                        {job.status === 'Accepted' && (
                            <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => handleAction(job._id, "Completed")}>MARK AS COMPLETED ✅</button>
                        )}
                        {job.status === 'Assigned' && (
                            <div style={{ display: 'flex', gap: 10 }}>
                                <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => handleAction(job._id, "Accepted")}>ACCEPT</button>
                                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => handleAction(job._id, "Declined")}>DECLINE</button>
                            </div>
                        )}
                    </div>
                ))}
            </div>

            <style>{`
                @keyframes slideIn {
                    from { transform: translateX(100%); opacity: 0; }
                    to { transform: translateX(0); opacity: 1; }
                }
            `}</style>
        </div>
    );
};

export default ContractorDashboard;
