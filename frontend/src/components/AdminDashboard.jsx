import React, { useEffect } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { Map, Calendar, LogOut } from 'lucide-react';

const AdminDashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            navigate('/admin');
        }
    }, [navigate]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        navigate('/');
    };

    return (
        <div className="glass-panel admin-layout">
            <div className="admin-sidebar" style={{ borderRight: '1px solid var(--border)', padding: '20px' }}>
                <h3 style={{ marginBottom: '20px', paddingLeft: '20px' }}>Dashboard</h3>
                <Link to="/admin/dashboard/destinations" className={location.pathname.includes('destinations') ? 'active' : ''}>
                    <Map size={18} /> Destinations
                </Link>
                <Link to="/admin/dashboard/tripplans" className={location.pathname.includes('tripplans') ? 'active' : ''}>
                    <Map size={18} /> Trip Plans
                </Link>
                <Link to="/admin/dashboard/bookings" className={location.pathname.includes('bookings') ? 'active' : ''}>
                    <Calendar size={18} /> Bookings
                </Link>
                <div style={{ marginTop: 'auto' }}>
                    <button className="btn btn-danger" style={{ width: '100%' }} onClick={handleLogout}>
                        <LogOut size={18} /> Logout
                    </button>
                </div>
            </div>
            <div style={{ padding: '30px' }}>
                <Outlet />
            </div>
        </div>
    );
};

export default AdminDashboard;
