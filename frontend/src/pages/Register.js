import React, { useState } from "react";
import axios from "axios";

const Register = () => {
    const [formData, setFormData] = useState({ name: "", email: "", password: "", role: "citizen" });
    const [error, setError] = useState("");

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        try {
            const res = await axios.post("http://localhost:5000/auth/register", formData);
            localStorage.setItem("token", res.data.token);
            localStorage.setItem("user", JSON.stringify(res.data.user));
            localStorage.setItem("userEmail", res.data.user.email);
            window.location.href = "/";
        } catch (err) {
            setError(err.response?.data?.message || "Registration failed");
        }
    };

    return (
        <div className="auth-page fade-in">
            <div className="card auth-container">
                <h2>Join the Future</h2>
                <p style={{ textAlign: 'center', color: 'var(--text-muted)', marginBottom: '2rem' }}>Help monitor and improve your city.</p>

                {error && <p style={{ color: 'var(--accent-red)', textAlign: 'center', marginBottom: '1.5rem' }}>{error}</p>}

                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
                    <div>
                        <label>Full Name</label>
                        <input
                            type="text"
                            name="name"
                            placeholder="Alex Citykeeper"
                            onChange={handleChange}
                            required
                        />
                    </div>
                    <div>
                        <label>Email Address</label>
                        <input
                            type="email"
                            name="email"
                            placeholder="mail@example.com"
                            onChange={handleChange}
                            required
                        />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label>Password</label>
                            <input
                                type="password"
                                name="password"
                                placeholder="••••••••"
                                onChange={handleChange}
                                required
                            />
                        </div>
                        <div>
                            <label>Role</label>
                            <select name="role" onChange={handleChange} value={formData.role}>
                                <option value="citizen">Citizen</option>
                                <option value="admin">Authority</option>
                            </select>
                        </div>
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
                        Connect to CivicSense
                    </button>
                    <p className="auth-link">
                        Already joined? <span onClick={() => window.location.href = '/login'}>Sign In</span>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Register;
