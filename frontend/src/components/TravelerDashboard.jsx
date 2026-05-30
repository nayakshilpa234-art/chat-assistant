import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const TravelerDashboard = () => {
    const [bookings, setBookings] = useState([]);
    const [user, setUser] = useState(null);
    const [activeTab, setActiveTab] = useState('upcoming');
    const navigate = useNavigate();

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return navigate('/login');

        const ax = axios.create({ headers: { Authorization: `Bearer ${token}` } });
        
        ax.get('http://localhost:5005/api/auth/me')
            .then(res => setUser(res.data))
            .catch(() => navigate('/login'));

        ax.get('http://localhost:5005/api/bookings/my')
            .then(res => setBookings(res.data))
            .catch(console.error);
    }, [navigate]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        window.dispatchEvent(new Event('authChange'));
        navigate('/');
    };

    if (!user) return <div style={{ padding: '50px', textAlign: 'center' }}>Loading...</div>;

    return (
        <div style={{ padding: '20px', maxWidth: '1000px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
                <h2>Welcome Back, {user.username}!</h2>
                <button className="btn btn-danger" onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <LogOut size={16} /> Logout
                </button>
            </div>

            <div className="glass-panel" style={{ padding: '30px' }}>
                <div style={{ display: 'flex', gap: '20px', marginBottom: '20px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '10px' }}>
                    <h3 style={{ margin: 0, cursor: 'pointer', color: activeTab === 'upcoming' ? 'var(--accent)' : 'var(--text-muted)' }} onClick={() => setActiveTab('upcoming')}>Upcoming Trips</h3>
                    <h3 style={{ margin: 0, cursor: 'pointer', color: activeTab === 'completed' ? 'var(--accent)' : 'var(--text-muted)' }} onClick={() => setActiveTab('completed')}>Completed Trips</h3>
                </div>
                {bookings.filter(b => activeTab === 'upcoming' ? new Date(b.travelDate) >= new Date() : new Date(b.travelDate) < new Date()).length === 0 ? (
                    <p style={{ color: 'var(--text-muted)' }}>You have no {activeTab} trips.</p>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                        {bookings.filter(b => activeTab === 'upcoming' ? new Date(b.travelDate) >= new Date() : new Date(b.travelDate) < new Date()).map(book => (
                            <div key={book._id} style={{ background: 'rgba(255,255,255,0.05)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                                    <h4 style={{ margin: 0, fontSize: '18px', color: 'var(--text-main)' }}>{book.destination?.name || 'Custom Trip'}</h4>
                                    <span style={{
                                        padding: '5px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold',
                                        background: book.status === 'Confirmed' ? 'rgba(16, 185, 129, 0.2)' : book.status === 'Cancelled' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                                        color: book.status === 'Confirmed' ? '#10b981' : book.status === 'Cancelled' ? '#ef4444' : '#f59e0b'
                                    }}>
                                        STATUS: {book.status.toUpperCase()}
                                    </span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', fontSize: '14px', color: 'var(--text-muted)', marginBottom: '15px' }}>
                                    <div><strong>Date:</strong> {new Date(book.travelDate).toLocaleDateString()}</div>
                                    <div><strong>People:</strong> {book.numberOfPeople}</div>
                                    <div><strong>Transport:</strong> {book.transport?.name || 'Not selected'}</div>
                                    <div><strong>Stay:</strong> {book.stay?.name || 'Not selected'}</div>
                                    <div><strong>Total Cost:</strong> ₹{book.totalCost || 'Processing'}</div>
                                </div>
                                <div style={{ display: 'flex', gap: '10px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '15px' }}>
                                    <button className="btn" style={{ padding: '8px 15px', fontSize: '12px', background: 'rgba(255,255,255,0.1)' }} onClick={() => window.print()}>📄 Download PDF</button>
                                    {activeTab === 'completed' && (
                                        <button className="btn btn-accent" style={{ padding: '8px 15px', fontSize: '12px' }} onClick={() => alert('Review submitted!')}>⭐ Leave Review</button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default TravelerDashboard;
