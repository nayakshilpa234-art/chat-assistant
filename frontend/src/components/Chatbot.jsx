import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { Send, MapPin, DollarSign, Mic, MicOff, Brain } from 'lucide-react';
import TripTable from './TripTable';

const API = 'http://localhost:5005';

const Chatbot = ({ addToCart }) => {
    const username = localStorage.getItem('username') || 'guest';
    const [sessionId] = useState(() => username + '_' + Date.now());

    const [messages, setMessages] = useState(() => {
        const saved = localStorage.getItem(`chatHistory_${username}`);
        return saved ? JSON.parse(saved) : [
            { text: "Hi! 👋 I'm your AI Tourist Assistant!\n\nTell me your budget, number of days, and interests (beach 🏖️, mountain ⛰️, temple 🛕) and I'll plan your perfect trip!\n\nOr simply ask: \"Recommend beach places under ₹5000\" or \"Plan a 3-day trip\".", sender: 'bot' }
        ];
    });
    const [input, setInput] = useState('');
    const [bookingForm, setBookingForm] = useState(null);
    const [formData, setFormData] = useState({ name: '', email: '', travelDate: '', numberOfPeople: 1 });
    const [pendingBookings, setPendingBookings] = useState([]);
    const [allDestinations, setAllDestinations] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResult, setSearchResult] = useState(null);
    const [postBookingFlow, setPostBookingFlow] = useState(null);
    const [isListening, setIsListening] = useState(false);
    const [memory, setMemory] = useState({ budget: null, days: null, interests: [] });
    const messagesEndRef = useRef(null);

    // Persist chat history
    useEffect(() => {
        localStorage.setItem(`chatHistory_${username}`, JSON.stringify(messages));
    }, [messages, username]);

    // Auto-scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, bookingForm]);

    // Load destinations and memory
    useEffect(() => {
        axios.get(`${API}/api/destinations`).then(r => setAllDestinations(r.data)).catch(() => {});
        axios.get(`${API}/api/memory/${username}`).then(r => {
            if (r.data.preferences) setMemory(r.data.preferences);
        }).catch(() => {});
    }, [username]);

    // Booking status polling
    useEffect(() => {
        if (pendingBookings.length === 0) return;
        const interval = setInterval(async () => {
            const still = [];
            for (const id of pendingBookings) {
                try {
                    const res = await axios.get(`${API}/api/bookings/${id}/status`);
                    if (res.data.status === 'Confirmed') {
                        setMessages(p => [...p, { text: `🎉 Your booking for ${res.data.destination?.name} has been Confirmed!`, sender: 'bot' }]);
                    } else if (res.data.status === 'Cancelled') {
                        setMessages(p => [...p, { text: `❌ Your booking for ${res.data.destination?.name} was cancelled. Please contact support.`, sender: 'bot' }]);
                    } else {
                        still.push(id);
                    }
                } catch { still.push(id); }
            }
            setPendingBookings(still);
        }, 5000);
        return () => clearInterval(interval);
    }, [pendingBookings]);

    const toggleListening = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { alert('Voice recognition not supported. Please use Chrome.'); return; }
        if (isListening) { setIsListening(false); return; }
        const recognition = new SR();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.onstart = () => setIsListening(true);
        recognition.onresult = (e) => setInput(p => (p + ' ' + e.results[0][0].transcript).trim());
        recognition.onend = () => setIsListening(false);
        recognition.onerror = () => setIsListening(false);
        try { recognition.start(); } catch { setIsListening(false); }
    };

    const handleSend = async () => {
        if (!input.trim()) return;
        const userMsg = input.trim();
        setInput('');
        setMessages(p => [...p, { text: userMsg, sender: 'user' }]);

        // Handle post-booking text inputs
        if (postBookingFlow?.step === 'payment_amount') {
            setMessages(p => [...p, { text: '⏳ Processing payment...', sender: 'bot' }]);
            try {
                const payRes = await axios.post(`${API}/api/payments`, {
                    bookingId: postBookingFlow.bookingId,
                    amount: postBookingFlow.totalCost,
                    method: postBookingFlow.selections.paymentMethod,
                    userId: localStorage.getItem('userId') || null
                });
                const payData = payRes.data;
                setMessages(p => [
                    ...p.slice(0, -1),
                    { text: payData.success ? `✅ ${payData.message}` : `❌ ${payData.message}`, sender: 'bot' },
                    {
                        text: payData.success
                            ? 'Please rate your experience (1-5 stars):'
                            : 'Payment failed. Would you like to retry?',
                        sender: 'bot',
                        options: payData.success
                            ? [1,2,3,4,5].map(n => ({ label: `${'⭐'.repeat(n)} ${n}`, val: n }))
                            : [{ label: 'Retry', val: 'retry' }, { label: 'Pay Later', val: 'later' }],
                        step: payData.success ? 'review_rating' : 'payment_retry'
                    }
                ]);
                setPostBookingFlow(p => ({ ...p, step: 'review_rating', paymentSuccess: payData.success }));
            } catch {
                setMessages(p => [...p.slice(0, -1), { text: '❌ Payment service unavailable. Booking saved.', sender: 'bot' }]);
                finalizeBooking(postBookingFlow);
                setPostBookingFlow(null);
            }
            return;
        }

        if (postBookingFlow?.step === 'review_comment') {
            setMessages(p => [...p, {
                text: `Thank you for your review! 🌟 Your booking is complete. You'll be notified when an admin confirms it!`,
                sender: 'bot'
            }]);
            setPostBookingFlow(p => {
                const final = { ...p, selections: { ...p.selections, reviewComment: userMsg } };
                finalizeBooking(final);
                return null;
            });
            return;
        }

        // Regular chat
        try {
            setMessages(p => [...p, { text: '💬 Thinking...', sender: 'bot', isTyping: true }]);
            const res = await axios.post(`${API}/api/chat`, { message: userMsg, sessionId });
            setMessages(p => {
                const withoutTyping = p.filter(m => !m.isTyping);
                const botMsg = {
                    text: res.data.reply,
                    sender: 'bot',
                    data: res.data.data,
                    itinerary: res.data.itinerary,
                    weather: res.data.weather,
                    showTrips: res.data.action === 'SHOW_TRIPS'
                };
                return [...withoutTyping, botMsg];
            });
            if (res.data.action === 'START_BOOKING') {
                setBookingForm({ destination: res.data.destination, itinerary: res.data.itinerary || [] });
            }
            // Refresh memory badge
            axios.get(`${API}/api/memory/${username}`).then(r => {
                if (r.data.preferences) setMemory(r.data.preferences);
            }).catch(() => {});
        } catch {
            setMessages(p => p.filter(m => !m.isTyping).concat({ text: 'Sorry, I cannot connect to the server.', sender: 'bot' }));
        }
    };

    const submitBooking = async (e) => {
        e.preventDefault();
        try {
            const payload = { ...formData, destination: bookingForm.destination._id };
            const token = localStorage.getItem('token');
            const config = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
            const response = await axios.post(`${API}/api/bookings`, payload, config);
            const bookingId = response.data._id;

            setMessages(p => [
                ...p,
                { text: `✅ Booking created for **${bookingForm.destination.name}**! Let's finalize your trip.`, sender: 'bot' },
                { text: 'How would you like to travel?', sender: 'bot', options: ['Flight','Bus','Train'].map(v => ({ label: v, val: v })), step: 'transport' }
            ]);
            setPostBookingFlow({
                bookingId,
                destination: bookingForm.destination,
                step: 'transport',
                basePrice: bookingForm.destination.price * formData.numberOfPeople,
                selections: {}
            });
            setBookingForm(null);
            setFormData({ name: '', email: '', travelDate: '', numberOfPeople: 1 });
        } catch {
            alert('Failed to submit booking. Please try again.');
        }
    };

    const handleOptionSelect = (step, option) => {
        setMessages(p => [...p, { text: option.label, sender: 'user' }]);

        if (step === 'transport') {
            const opts = {
                Flight: [{ label: 'IndiGo — ₹5,000 (2h)', cost: 5000, name: 'IndiGo Flight' }, { label: 'Air India — ₹6,500 (1.5h)', cost: 6500, name: 'Air India Flight' }],
                Bus: [{ label: 'Volvo Sleeper — ₹1,000 (10h)', cost: 1000, name: 'Volvo Sleeper Bus' }, { label: 'AC Seater — ₹800 (12h)', cost: 800, name: 'AC Seater Bus' }],
                Train: [{ label: 'Shatabdi Exp — ₹1,500 (8h)', cost: 1500, name: 'Shatabdi Express' }, { label: 'Rajdhani — ₹2,000 (6h)', cost: 2000, name: 'Rajdhani Express' }]
            };
            setMessages(p => [...p, { text: 'Select your preferred option:', sender: 'bot', options: opts[option.val].map(o => ({ label: o.label, val: o })), step: 'transport_selection' }]);
        }
        if (step === 'transport_selection') {
            setPostBookingFlow(p => ({ ...p, selections: { ...p.selections, transport: option.val } }));
            setMessages(p => [...p, { text: 'Select your stay type:', sender: 'bot', options: [{ label: 'Hotel — ₹2,000/night', val: 'Hotel', cost: 2000 }, { label: 'Homestay — ₹1,000/night', val: 'Homestay', cost: 1000 }, { label: 'Budget Lodge — ₹500/night', val: 'Budget Lodge', cost: 500 }], step: 'stay' }]);
        }
        if (step === 'stay') {
            setPostBookingFlow(p => ({ ...p, selections: { ...p.selections, stay: { name: option.val, cost: option.cost } } }));
            setMessages(p => [...p, { text: 'Select food preference:', sender: 'bot', options: ['Veg','Non-Veg','Both'].map(v => ({ label: v, val: v })), step: 'food_pref' }]);
        }
        if (step === 'food_pref') {
            setPostBookingFlow(p => ({ ...p, selections: { ...p.selections, foodPref: option.val } }));
            setMessages(p => [...p, { text: 'Select meal plan:', sender: 'bot', options: [{ label: 'Breakfast only — ₹300', val: 'Breakfast', cost: 300 }, { label: 'Breakfast + Dinner — ₹800', val: 'Breakfast+Dinner', cost: 800 }, { label: 'Full Package — ₹1,500', val: 'Full Package', cost: 1500 }], step: 'meal_plan' }]);
        }
        if (step === 'meal_plan') {
            setPostBookingFlow(p => {
                const ns = { ...p, selections: { ...p.selections, mealPlan: { plan: option.val, cost: option.cost } } };
                const total = ns.basePrice + ns.selections.transport.cost + ns.selections.stay.cost + ns.selections.mealPlan.cost;
                const summary = `📋 **Trip Summary**\n\n🏖️ Destination Base: ₹${ns.basePrice}\n✈️ Transport: ${ns.selections.transport.name} (₹${ns.selections.transport.cost})\n🏨 Stay: ${ns.selections.stay.name} (₹${ns.selections.stay.cost})\n🍽️ Food: ${ns.selections.foodPref} - ${ns.selections.mealPlan.plan} (₹${ns.selections.mealPlan.cost})\n\n💰 Total: ₹${total}`;
                setMessages(m => [...m,
                    { text: summary, sender: 'bot' },
                    { text: 'Proceed with payment?', sender: 'bot', options: [{ label: '✅ Yes, Pay Now', val: 'Yes' }, { label: '⏰ Pay Later', val: 'No' }], step: 'payment_confirm' }
                ]);
                return { ...ns, totalCost: total };
            });
        }
        if (step === 'payment_confirm') {
            if (option.val === 'Yes') {
                setMessages(p => [...p, { text: 'Select payment method:', sender: 'bot', options: ['UPI','Card','NetBanking'].map(v => ({ label: v, val: v })), step: 'payment_method' }]);
            } else {
                setMessages(p => [...p, { text: 'Booking saved as pending! You can pay later from your dashboard.', sender: 'bot' }]);
                finalizeBooking(postBookingFlow);
                setPostBookingFlow(null);
            }
        }
        if (step === 'payment_method') {
            setPostBookingFlow(p => ({ ...p, step: 'payment_amount', selections: { ...p.selections, paymentMethod: option.val } }));
            setTimeout(() => {
                setMessages(p => [...p, { text: `Enter the amount to pay (₹${postBookingFlow.totalCost}):`, sender: 'bot' }]);
            }, 100);
        }
        if (step === 'payment_retry') {
            if (option.val === 'retry') {
                setMessages(p => [...p, { text: `Enter the amount to retry (₹${postBookingFlow.totalCost}):`, sender: 'bot' }]);
                setPostBookingFlow(p => ({ ...p, step: 'payment_amount' }));
            } else {
                setMessages(p => [...p, { text: 'Booking saved. You can pay later!', sender: 'bot' }]);
                finalizeBooking(postBookingFlow);
                setPostBookingFlow(null);
            }
        }
        if (step === 'review_rating') {
            setPostBookingFlow(p => ({ ...p, step: 'review_comment', selections: { ...p.selections, reviewRating: option.val } }));
            setMessages(p => [...p, { text: 'Leave a quick comment about your booking experience:', sender: 'bot' }]);
        }
    };

    const finalizeBooking = async (flowState) => {
        try {
            const payload = {
                transport: flowState.selections.transport,
                stay: flowState.selections.stay,
                food: flowState.selections.foodPref ? {
                    preference: flowState.selections.foodPref,
                    mealPlan: flowState.selections.mealPlan?.plan,
                    cost: flowState.selections.mealPlan?.cost
                } : null,
                totalCost: flowState.totalCost,
                payment: flowState.selections.paymentMethod ? {
                    method: flowState.selections.paymentMethod,
                    amount: flowState.totalCost,
                    status: flowState.paymentSuccess ? 'Success' : 'Pending'
                } : null,
                review: flowState.selections.reviewRating ? {
                    rating: flowState.selections.reviewRating,
                    comment: flowState.selections.reviewComment || ''
                } : null
            };
            await axios.put(`${API}/api/bookings/${flowState.bookingId}/complete`, payload);

            // Save review separately
            if (flowState.selections.reviewRating) {
                await axios.post(`${API}/api/reviews`, {
                    bookingId: flowState.bookingId,
                    rating: flowState.selections.reviewRating,
                    comment: flowState.selections.reviewComment || '',
                    destinationId: flowState.destination?._id,
                    username
                });
            }

            setPendingBookings(p => [...p, flowState.bookingId]);
        } catch (err) {
            console.error('Failed to finalize booking:', err.message);
        }
    };

    const topBeach = allDestinations.find(d => d.category === 'beach');

    return (
        <div style={{ display: 'flex', gap: '20px', width: '100%', height: 'calc(100vh - 100px)' }}>
            {/* Sidebar */}
            <div className="glass-panel" style={{ flex: '0 0 280px', display: 'flex', flexDirection: 'column', padding: '20px', overflowY: 'auto', gap: '20px' }}>
                {/* Memory badge */}
                {(memory.budget || memory.days || (memory.interests && memory.interests.length > 0)) && (
                    <div style={{ background: 'rgba(129,140,248,0.1)', border: '1px solid rgba(129,140,248,0.3)', borderRadius: '10px', padding: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px', color: '#818cf8', fontSize: '13px', fontWeight: 'bold' }}>
                            <Brain size={14} /> Remembered Preferences
                        </div>
                        {memory.budget && <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>💰 Budget: ₹{memory.budget}</div>}
                        {memory.days && <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>📅 Days: {memory.days}</div>}
                        {memory.interests?.length > 0 && <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>❤️ Interests: {memory.interests.join(', ')}</div>}
                    </div>
                )}

                {/* Quick search */}
                <div>
                    <h3 style={{ borderBottom: '2px solid var(--accent)', paddingBottom: '8px', marginBottom: '12px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>🔍 Quick Search</h3>
                    <input type="text" placeholder="Search destinations..." value={searchQuery}
                        onChange={e => {
                            setSearchQuery(e.target.value);
                            if (!e.target.value) { setSearchResult(null); return; }
                            const r = allDestinations.find(d => d.name.toLowerCase().includes(e.target.value.toLowerCase()));
                            setSearchResult(r || 'Not Found');
                        }}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg-main)', color: 'var(--text-main)', fontSize: '13px' }}
                    />
                    {searchResult && searchResult !== 'Not Found' && (
                        <div style={{ marginTop: '10px', border: '1px solid rgba(255,255,255,0.1)', padding: '10px', borderRadius: '10px', background: 'rgba(255,255,255,0.05)' }}>
                            <img src={searchResult.imageUrl} alt={searchResult.name} style={{ width: '100%', height: '100px', objectFit: 'cover', borderRadius: '6px' }} />
                            <h4 style={{ fontSize: '14px', margin: '8px 0 3px 0' }}>{searchResult.name}</h4>
                            <p style={{ margin: 0, fontSize: '13px', color: 'var(--accent)', fontWeight: 'bold' }}>₹{searchResult.price}/person</p>
                        </div>
                    )}
                    {searchResult === 'Not Found' && <p style={{ color: 'var(--danger)', fontSize: '13px', marginTop: '8px' }}>No destination found.</p>}
                </div>

                {/* Top beach */}
                {topBeach && (
                    <div style={{ marginTop: 'auto' }}>
                        <h3 style={{ borderBottom: '2px solid var(--accent)', paddingBottom: '8px', marginBottom: '12px', fontSize: '14px', textTransform: 'uppercase', letterSpacing: '1px' }}>🏖️ Top Pick</h3>
                        <img src={topBeach.imageUrl} alt={topBeach.name} style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '10px' }} />
                        <h4 style={{ fontSize: '16px', margin: '10px 0 4px 0' }}>{topBeach.name}</h4>
                        <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}><MapPin size={12} /> {topBeach.location}</p>
                        <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '18px', color: 'var(--accent)', fontWeight: 'bold', margin: '6px 0 0 0' }}><DollarSign size={16} />{topBeach.price}</p>
                    </div>
                )}
            </div>

            {/* Chat window */}
            <div className="glass-panel chatbot-container" style={{ flex: 1, height: '100%' }}>
                <div className="chat-messages">
                    {messages.map((msg, i) => (
                        <div key={i} className={`message ${msg.sender}`}>
                            <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{msg.text}</p>

                            {/* Option buttons */}
                            {msg.options && msg.options.length > 0 && (
                                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                                    {msg.options.map((opt, idx) => (
                                        <button key={idx} className="btn btn-accent" style={{ padding: '6px 12px', fontSize: '13px' }} onClick={() => handleOptionSelect(msg.step, opt)}>
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Destination cards */}
                            {msg.data && msg.data.length > 0 && (
                                <div className="message-data">
                                    {msg.data.map((dest, idx) => (
                                        <div key={idx} className="dest-card">
                                            <img src={dest.imageUrl} alt={dest.name} />
                                            <h4>{dest.name}</h4>
                                            <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '13px', color: 'var(--text-muted)' }}><MapPin size={12} />{dest.location}</p>
                                            <p style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '14px', color: 'var(--accent)', marginTop: '4px' }}><DollarSign size={12} />{dest.price}/person</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Itinerary timeline */}
                            {msg.itinerary && msg.itinerary.length > 0 && (
                                <div style={{ marginTop: '16px', background: 'rgba(255,255,255,0.02)', padding: '15px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)' }}>
                                    <h4 style={{ color: 'var(--accent)', marginBottom: '12px', fontSize: '15px' }}>📅 Day-wise Itinerary</h4>
                                    <div style={{ borderLeft: '2px solid var(--accent)', marginLeft: '8px', paddingLeft: '16px' }}>
                                        {msg.itinerary.map((day, dIdx) => (
                                            <div key={dIdx} style={{ position: 'relative', marginBottom: '16px' }}>
                                                <div style={{ position: 'absolute', left: '-22px', top: '4px', width: '10px', height: '10px', background: 'var(--accent)', borderRadius: '50%', boxShadow: '0 0 8px var(--accent)' }}></div>
                                                <p style={{ margin: 0, fontSize: '13px', lineHeight: '1.6' }}>{day}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Weather */}
                            {msg.weather && (
                                <div style={{ marginTop: '10px', background: 'rgba(59,130,246,0.1)', padding: '12px', borderRadius: '10px', display: 'flex', gap: '12px', alignItems: 'center', border: '1px solid rgba(59,130,246,0.3)' }}>
                                    <span style={{ fontSize: '24px' }}>🌤️</span>
                                    <div>
                                        <strong style={{ color: '#3b82f6', fontSize: '13px' }}>Live Weather</strong>
                                        <div style={{ fontSize: '14px', marginTop: '3px' }}>{msg.weather.temperature}°C · Wind: {msg.weather.windspeed} km/h</div>
                                    </div>
                                </div>
                            )}

                            {/* Trip packages table */}
                            {msg.showTrips && (
                                <div style={{ marginTop: '12px' }}>
                                    <TripTable addToCart={addToCart} onTripAdded={trip => {
                                        setMessages(p => [...p, { text: `🎒 Added the ${trip.type} to ${trip.destination} to your cart!`, sender: 'bot' }]);
                                    }} />
                                </div>
                            )}
                        </div>
                    ))}

                    {/* Booking form */}
                    {bookingForm && (
                        <div className="message bot">
                            <form onSubmit={submitBooking}>
                                <h3 style={{ marginBottom: '12px' }}>📝 Book: {bookingForm.destination?.name}</h3>
                                {bookingForm.itinerary && bookingForm.itinerary.length > 0 && (
                                    <div style={{ marginBottom: '15px', background: 'rgba(129,140,248,0.1)', padding: '12px', borderRadius: '10px', fontSize: '13px' }}>
                                        <strong style={{ color: 'var(--accent)' }}>Suggested Itinerary:</strong>
                                        {bookingForm.itinerary.slice(0, 3).map((d, i) => <p key={i} style={{ margin: '4px 0 0 0', color: 'var(--text-muted)' }}>{d}</p>)}
                                        {bookingForm.itinerary.length > 3 && <p style={{ margin: '4px 0 0 0', color: 'var(--text-muted)', fontSize: '12px' }}>...and {bookingForm.itinerary.length - 3} more days</p>}
                                    </div>
                                )}
                                <div className="form-group"><input type="text" placeholder="Full Name" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} /></div>
                                <div className="form-group"><input type="email" placeholder="Email Address" required value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} /></div>
                                <div className="form-group"><input type="date" required value={formData.travelDate} onChange={e => setFormData({ ...formData, travelDate: e.target.value })} /></div>
                                <div className="form-group"><input type="number" min="1" placeholder="Number of People" required value={formData.numberOfPeople} onChange={e => setFormData({ ...formData, numberOfPeople: e.target.value })} /></div>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <button type="submit" className="btn btn-accent">Submit Booking</button>
                                    <button type="button" className="btn btn-danger" onClick={() => setBookingForm(null)}>Cancel</button>
                                </div>
                            </form>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input bar */}
                <div className="chat-input" style={{ display: 'flex', gap: '8px' }}>
                    <button className="btn" onClick={toggleListening}
                        style={{ padding: '10px', background: isListening ? '#ef4444' : 'transparent', color: isListening ? '#fff' : 'var(--accent)' }}
                        title="Voice input">
                        {isListening ? <MicOff size={20} /> : <Mic size={20} />}
                    </button>
                    <input type="text" placeholder={isListening ? 'Listening...' : 'Ask me something... e.g. "Plan a 3-day beach trip under ₹10000"'}
                        value={input} onChange={e => setInput(e.target.value)}
                        onKeyPress={e => e.key === 'Enter' && handleSend()}
                        style={{ flex: 1 }} />
                    <button className="btn" onClick={handleSend}><Send size={20} /></button>
                </div>
            </div>
        </div>
    );
};

export default Chatbot;
