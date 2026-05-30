const express = require('express');
const router = express.Router();
const Transport = require('../models/Transport');

const Amadeus = require('amadeus');

const amadeus = (process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET) 
    ? new Amadeus({ clientId: process.env.AMADEUS_CLIENT_ID, clientSecret: process.env.AMADEUS_CLIENT_SECRET }) 
    : null;

const cityToIata = {
    'bangalore': 'BLR', 'goa': 'GOI', 'mumbai': 'BOM', 'delhi': 'DEL', 'chennai': 'MAA', 
    'hyderabad': 'HYD', 'kolkata': 'CCU', 'jaipur': 'JAI', 'pune': 'PNQ', 'ahmedabad': 'AMD'
};

function tagBestOptions(results) {
    if (results.length === 0) return results;
    const arr = [...results].map(r => r.toObject ? r.toObject() : r);
    const cheapest = arr.reduce((a, b) => a.price < b.price ? a : b);
    const fastest = arr.reduce((a, b) => parseDuration(a.duration) < parseDuration(b.duration) ? a : b);
    arr.forEach(r => {
        r.isCheapest = r.name === cheapest.name && r.price === cheapest.price;
        r.isFastest = r.name === fastest.name && r.duration === fastest.duration;
        r.isBestValue = r.rating >= 4.3 && r.price <= cheapest.price * 1.3;
    });
    return arr;
}

// GET /api/transports?from=Bangalore&to=Goa&type=flight
router.get('/', async (req, res) => {
    try {
        const { from, to, type } = req.query;
        let query = {};
        if (from) query.from = { $regex: from, $options: 'i' };
        if (to) query.to = { $regex: to, $options: 'i' };
        if (type) query.type = type.toLowerCase();

        // 1. LIVE AMADEUS API INTEGRATION (If keys are present and type is flight)
        if (type === 'flight' && amadeus && from && to) {
            const originCode = cityToIata[from.toLowerCase()];
            const destCode = cityToIata[to.toLowerCase()];
            if (originCode && destCode) {
                try {
                    // Fetch for a date 7 days from now
                    const travelDate = new Date();
                    travelDate.setDate(travelDate.getDate() + 7);
                    const depDate = travelDate.toISOString().split('T')[0];

                    const response = await amadeus.shopping.flightOffersSearch.get({
                        originLocationCode: originCode,
                        destinationLocationCode: destCode,
                        departureDate: depDate,
                        adults: '1',
                        currencyCode: 'INR',
                        max: 6
                    });
                    
                    if (response.data && response.data.length > 0) {
                        const liveFlights = response.data.map(offer => {
                            const segment = offer.itineraries[0].segments[0];
                            const airlineCode = segment.carrierCode;
                            const airlineName = airlineCode === '6E' ? 'IndiGo' : airlineCode === 'AI' ? 'Air India' : airlineCode === 'UK' ? 'Vistara' : airlineCode === 'SG' ? 'SpiceJet' : airlineCode;
                            return {
                                type: 'flight',
                                name: `${airlineName} ${segment.number}`,
                                number: `${airlineCode}-${segment.number}`,
                                from, to,
                                fromStation: `${from} (${segment.departure.iataCode})`,
                                toStation: `${to} (${segment.arrival.iataCode})`,
                                departureTime: segment.departure.at.split('T')[1].substring(0, 5),
                                arrivalTime: segment.arrival.at.split('T')[1].substring(0, 5),
                                duration: segment.duration.replace('PT', '').toLowerCase(),
                                price: parseInt(offer.price.total), // Live real price in INR!
                                availableSeats: offer.numberOfBookableSeats || 9,
                                rating: (Math.random() * (5.0 - 3.8) + 3.8).toFixed(1), // Mock rating as Amadeus doesn't provide it
                                logo: `https://images.kiwi.com/airlines/64/${airlineCode}.png`, // Dynamic airline logo CDN
                                flightType: offer.itineraries[0].segments.length === 1 ? 'Non-stop' : 'Connecting',
                                airline: airlineName
                            };
                        });
                        console.log(`[Amadeus API] Successfully fetched ${liveFlights.length} live flights!`);
                        return res.json(tagBestOptions(liveFlights));
                    }
                } catch (e) {
                    console.log('[Amadeus API Error] Falling back to database/mock data.', e.message);
                }
            }
        }

        // 2. Fallback to Database Cache
        let results = await Transport.find(query).sort({ price: 1 });

        // 3. Fallback to Mock Data Generator if DB is empty
        if (results.length === 0) {
            results = generateDynamicTransport(from || 'Bangalore', to || 'Goa', type);
        }

        res.json(tagBestOptions(results));
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch transport data' });
    }
});

// POST /api/transports/seed — populate database with sample routes
router.post('/seed', async (req, res) => {
    try {
        const count = await Transport.countDocuments();
        if (count > 0) return res.json({ message: `Already seeded (${count} records exist)` });

        const sampleData = buildSeedData();
        await Transport.insertMany(sampleData);
        res.json({ message: `Seeded ${sampleData.length} transport records successfully!` });
    } catch (err) {
        res.status(500).json({ error: 'Seed failed: ' + err.message });
    }
});

function parseDuration(d) {
    const match = d.match(/(\d+)h\s*(\d*)m?/);
    if (!match) return 999;
    return parseInt(match[1]) * 60 + (parseInt(match[2]) || 0);
}

function generateDynamicTransport(from, to, type) {
    const flights = [
        { type:'flight', name:'IndiGo 6E-302', number:'6E-302', from, to, fromStation:`${from} International Airport`, toStation:`${to} Airport`, departureTime:'06:15', arrivalTime:'08:30', duration:'2h 15m', price:4299, availableSeats:32, rating:4.2, logo:'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/IndiGo_Airlines_logo.svg/200px-IndiGo_Airlines_logo.svg.png', flightType:'Non-stop', airline:'IndiGo' },
        { type:'flight', name:'Air India AI-501', number:'AI-501', from, to, fromStation:`${from} International Airport`, toStation:`${to} Airport`, departureTime:'09:45', arrivalTime:'11:50', duration:'2h 05m', price:5899, availableSeats:18, rating:4.5, logo:'https://upload.wikimedia.org/wikipedia/en/thumb/5/58/Air_India_Logo.svg/200px-Air_India_Logo.svg.png', flightType:'Non-stop', airline:'Air India' },
        { type:'flight', name:'SpiceJet SG-415', number:'SG-415', from, to, fromStation:`${from} Airport`, toStation:`${to} Airport`, departureTime:'14:30', arrivalTime:'17:00', duration:'2h 30m', price:3699, availableSeats:45, rating:3.9, logo:'https://upload.wikimedia.org/wikipedia/en/thumb/a/a1/SpiceJet_logo.svg/200px-SpiceJet_logo.svg.png', flightType:'Non-stop', airline:'SpiceJet' },
        { type:'flight', name:'Vistara UK-839', number:'UK-839', from, to, fromStation:`${from} International Airport`, toStation:`${to} Airport`, departureTime:'18:10', arrivalTime:'20:30', duration:'2h 20m', price:6499, availableSeats:12, rating:4.7, logo:'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Vistara_logo.svg/200px-Vistara_logo.svg.png', flightType:'Non-stop', airline:'Vistara' }
    ];
    const buses = [
        { type:'bus', name:'SRS Travels', from, to, fromStation:`${from} Majestic Bus Stand`, toStation:`${to} Central Bus Stand`, departureTime:'21:00', arrivalTime:'07:30', duration:'10h 30m', price:899, availableSeats:28, rating:4.1, busType:'AC Sleeper', acType:'AC', seatType:'Sleeper', boardingPoint:`${from} Majestic`, logo:'' },
        { type:'bus', name:'VRL Travels', from, to, fromStation:`${from} Satellite Bus Stand`, toStation:`${to} Bus Station`, departureTime:'22:15', arrivalTime:'08:00', duration:'9h 45m', price:1199, availableSeats:15, rating:4.4, busType:'Volvo Multi-Axle AC Sleeper', acType:'AC', seatType:'Sleeper', boardingPoint:`${from} Satellite`, logo:'' },
        { type:'bus', name:'KPN Travels', from, to, fromStation:`${from} Central`, toStation:`${to} Stand`, departureTime:'20:00', arrivalTime:'07:00', duration:'11h', price:699, availableSeats:38, rating:3.8, busType:'Non-AC Seater', acType:'Non-AC', seatType:'Seater', boardingPoint:`${from} Central`, logo:'' },
        { type:'bus', name:'Orange Travels', from, to, fromStation:`${from} Majestic`, toStation:`${to} Bus Stand`, departureTime:'23:00', arrivalTime:'08:30', duration:'9h 30m', price:1499, availableSeats:10, rating:4.6, busType:'Mercedes AC Semi-Sleeper', acType:'AC', seatType:'Semi-Sleeper', boardingPoint:`${from} Majestic`, logo:'' }
    ];
    const trains = [
        { type:'train', name:'Shatabdi Express', number:'12027', from, to, fromStation:`${from} City Junction`, toStation:`${to} Main Station`, departureTime:'06:00', arrivalTime:'14:30', duration:'8h 30m', price:1285, availableSeats:120, rating:4.3, platform:'3', coachType:'AC Chair Car', logo:'' },
        { type:'train', name:'Rajdhani Express', number:'12431', from, to, fromStation:`${from} Central`, toStation:`${to} Terminus`, departureTime:'17:00', arrivalTime:'23:30', duration:'6h 30m', price:2150, availableSeats:65, rating:4.6, platform:'1', coachType:'AC 2-Tier', logo:'' },
        { type:'train', name:'Vande Bharat Express', number:'20651', from, to, fromStation:`${from} City Junction`, toStation:`${to} Main Station`, departureTime:'05:50', arrivalTime:'11:00', duration:'5h 10m', price:2690, availableSeats:40, rating:4.8, platform:'1A', coachType:'Executive Chair Car', logo:'' },
        { type:'train', name:'Jan Shatabdi Express', number:'12066', from, to, fromStation:`${from} Junction`, toStation:`${to} Station`, departureTime:'07:15', arrivalTime:'16:45', duration:'9h 30m', price:685, availableSeats:200, rating:3.9, platform:'5', coachType:'Sleeper', logo:'' }
    ];

    if (type === 'flight') return flights;
    if (type === 'bus') return buses;
    if (type === 'train') return trains;
    return [...flights, ...buses, ...trains];
}

function buildSeedData() {
    const routes = [
        ['Bangalore', 'Goa'], ['Mumbai', 'Delhi'], ['Chennai', 'Hyderabad'],
        ['Delhi', 'Jaipur'], ['Bangalore', 'Mysore'], ['Kolkata', 'Darjeeling']
    ];
    let allData = [];
    for (const [from, to] of routes) {
        allData.push(...generateDynamicTransport(from, to, null));
    }
    return allData;
}

module.exports = router;
