import React, { useState, useEffect } from 'react';
import io from 'socket.io-client';

const socket = io("http://localhost:5000");

const LiveActivityFeed = () => {
    const [activities, setActivities] = useState([
        { id: 1, text: "System Online: Monitoring Civic Issues", time: new Date().toLocaleTimeString(), type: 'system' }
    ]);

    useEffect(() => {
        socket.on("new_complaint", (complaint) => {
            addActivity(`New Report: ${complaint.title} in ${complaint.area}`, 'new');
        });

        socket.on("status_update", (complaint) => {
            addActivity(`Status Updated: ${complaint.title} is now ${complaint.status}`, 'update');
        });

        return () => {
            socket.off("new_complaint");
            socket.off("status_update");
        };
    }, []);

    const addActivity = (text, type) => {
        setActivities(prev => [{
            id: Date.now(),
            text,
            time: new Date().toLocaleTimeString(),
            type
        }, ...prev].slice(0, 10)); // Keep last 10
    };

    return (
        <div className="card" style={{ height: '400px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-main)' }}>
                <span style={{ height: '10px', width: '10px', borderRadius: '50%', background: '#10b981', display: 'inline-block', animation: 'pulse 1.5s infinite' }}></span>
                Live City Feed
            </h3>
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '5px' }}>
                {activities.map(act => (
                    <div key={act.id} style={{
                        padding: '12px',
                        borderBottom: '1px solid rgba(0,0,0,0.04)',
                        borderLeft: `4px solid ${act.type === 'new' ? '#0078d4' : act.type === 'update' ? '#10b981' : '#7c3aed'}`,
                        marginBottom: '8px',
                        background: 'rgba(0,0,0,0.015)',
                        borderRadius: '0 8px 8px 0',
                        animation: 'fadeIn 0.5s ease'
                    }}>
                        <p style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-main)' }}>{act.text}</p>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{act.time}</span>
                    </div>
                ))}
            </div>
            <style>{`
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
          70% { box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
          100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
        }
      `}</style>
        </div>
    );
};

export default LiveActivityFeed;
