const express = require('express');
const router = express.Router();
const Destination = require('../models/Destination');
const Memory = require('../models/Memory');

// ============================================================
// KEYWORD-BASED NLP ENGINE
// ============================================================
function parseIntent(msg) {
    const text = msg.toLowerCase();

    // Extract budget
    let budget = null;
    const budgetMatch = text.match(/(?:budget|₹|rs\.?|inr|usd|\$)\s*(\d+[\d,]*)/i)
        || text.match(/(\d+[\d,]*)\s*(?:rupees?|dollars?|budget)/i)
        || text.match(/under\s+(\d+[\d,]*)/i);
    if (budgetMatch) {
        budget = parseInt(budgetMatch[1].replace(/,/g, ''));
        if (text.includes('k') || text.includes('thousand')) budget *= 1000;
    }

    // Extract number of days
    let days = null;
    const daysMatch = text.match(/(\d+)\s*(?:days?|nights?)/i)
        || text.match(/(?:for|next)\s+(\d+)\s*days?/i)
        || text.match(/(\d+)\s*-\s*day/i);
    if (daysMatch) days = parseInt(daysMatch[1]);

    // Extract interests
    const interestMap = {
        beach: ['beach', 'sea', 'ocean', 'coast', 'surf', 'sand'],
        mountain: ['mountain', 'hill', 'trekking', 'trek', 'hiking', 'snow', 'peak'],
        historical: ['historical', 'history', 'temple', 'heritage', 'fort', 'palace', 'ruins', 'ancient']
    };
    const interests = [];
    for (const [cat, keywords] of Object.entries(interestMap)) {
        if (keywords.some(kw => text.includes(kw))) interests.push(cat);
    }

    // Detect intent
    let intent = 'unknown';
    if (text.match(/\b(hi|hello|hey|greetings)\b/)) intent = 'greeting';
    else if (text.includes('thank')) intent = 'thanks';
    else if (text.match(/\b(bye|goodbye|see ya)\b/)) intent = 'bye';
    else if (text.includes('book') || text.includes('reserve') || text.includes('i want to go')) intent = 'booking';
    else if (text.includes('itinerary') || text.includes('plan my trip') || text.includes('day plan')) intent = 'itinerary';
    else if (text.includes('trips') || text.includes('packages')) intent = 'trips';
    else if (text.includes('recommend') || text.includes('suggest') || text.includes('best place')
        || text.includes('places') || text.includes('where to go') || text.includes('tourist')
        || interests.length > 0 || budget || days) intent = 'recommendation';

    return { intent, budget, days, interests, text };
}

// ============================================================
// ITINERARY GENERATOR (No external API)
// ============================================================
function generateItinerary(destination, days, interests) {
    const { name, category, location } = destination;
    const numDays = days || 3;

    const activitiesByCategory = {
        beach: [
            'Arrive and settle in. Enjoy a breathtaking sunset walk along the shore.',
            `Morning snorkeling or swimming. Afternoon: visit ${name} local seafood market.`,
            'Full-day boat tour — explore nearby islands and hidden coves.',
            'Beach volleyball, parasailing, and watersports day.',
            'Relax on the private beach. Spa treatment in the evening.',
            'Explore coastal cliffs and scenic viewpoints.',
            'Visit local fishing village. Enjoy fresh catch lunch.'
        ],
        mountain: [
            `Arrive in ${location}. Acclimatize with a gentle nature walk around the base.`,
            'Morning trek to the first viewpoint. Packed lunch amidst valley views.',
            'Guided heritage trail to waterfalls and forest areas.',
            'Summit attempt — reward yourself with panoramic views.',
            'Rock climbing / rappelling session with a certified instructor.',
            'Bird-watching morning. Afternoon: local mountain cuisine tasting.',
            'Photography hike — capture sunrise from the mountain top.'
        ],
        historical: [
            `Arrive in ${location}. Visit the main heritage monument — ${name}.`,
            'Guided tour of ancient temples, forts, and local museums.',
            'Archaeological site visit. Cultural dance or music performance in the evening.',
            'Explore old bazaars, taste authentic street food, shop for souvenirs.',
            'Visit nearby ruins or secondary historical sites.',
            'Photography tour of heritage architecture.',
            'Attend a local festival or cultural program (if available).'
        ]
    };

    const activities = activitiesByCategory[category] || [
        `Arrive at ${name}, ${location}. Check in and rest.`,
        `Explore the main attractions of ${name} with a local guide.`,
        `Free day to relax and enjoy the local cuisine and culture of ${location}.`,
        `Day trip to nearby scenic spots around ${name}.`,
        `Shopping for local handicrafts and souvenirs.`,
        `Outdoor activity day — choose from options available at the destination.`,
        `Final day in ${name}! Farewell breakfast. Depart with memories!`
    ];

    return Array.from({ length: numDays }, (_, i) => {
        const act = activities[i % activities.length];
        if (i === numDays - 1) return `Day ${i + 1}: Final day in ${name}! Leisurely morning. Check out & depart. ✈️ Safe travels!`;
        return `Day ${i + 1}: ${act}`;
    });
}

// ============================================================
// MAIN CHAT ROUTE
// ============================================================
router.post('/', async (req, res) => {
    const { message, sessionId } = req.body;
    if (!message) return res.status(400).json({ reply: 'Please send a message.' });

    const sid = sessionId || 'guest_' + Date.now();

    // ---- Gemini AI path (if API key configured) ----
    if (process.env.GEMINI_API_KEY) {
        try {
            const { GoogleGenerativeAI } = require('@google/generative-ai');
            const systemPrompt = `You are a Limitless Global Travel AI. Recommend real global destinations.
Respond strictly in JSON format ONLY, no markdown backticks.
Format: { "reply": "...", "action": "NONE|START_BOOKING|SHOW_TRIPS", "destinationName": null, "destinationLocation": null, "destinationCategory": null, "destinationDescription": null, "destinationPrice": null, "itinerary": null }
destinationCategory must be one of: beach, mountain, historical.`;
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY.trim());
            let targetModel = 'gemini-1.5-flash';
            try {
                const rawModelData = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY.trim()}`);
                const modelJson = await rawModelData.json();
                if (modelJson.models) {
                    const valid = modelJson.models.filter(m => m.supportedGenerationMethods && m.supportedGenerationMethods.includes('generateContent'));
                    if (valid.length > 0) targetModel = valid[0].name.replace('models/', '');
                }
            } catch (e) {}

            const model = genAI.getGenerativeModel({ model: targetModel });
            const result = await model.generateContent(`${systemPrompt}\n\nUSER MESSAGE:\n${message}`);
            let rawText = result.response.text().trim().replace(/```json|```/g, '').trim();

            let aiResult = { reply: rawText, action: 'NONE', destinationName: null };
            try { aiResult = JSON.parse(rawText); } catch (e) {}

            let destination = null, weatherData = null;
            if (aiResult.action === 'START_BOOKING' && aiResult.destinationName) {
                destination = await Destination.findOne({ name: { $regex: new RegExp(`^${aiResult.destinationName}$`, 'i') } });
                if (!destination) {
                    destination = new Destination({
                        name: aiResult.destinationName,
                        location: aiResult.destinationLocation || 'Global Destination',
                        category: ['beach', 'mountain', 'historical'].includes(aiResult.destinationCategory) ? aiResult.destinationCategory : 'historical',
                        description: aiResult.destinationDescription || 'A beautiful AI-discovered location.',
                        price: aiResult.destinationPrice || 500,
                        imageUrl: 'https://images.unsplash.com/photo-1488085061387-422e29b40080?q=80&w=1000&auto=format&fit=crop'
                    });
                    await destination.save();
                }
                try {
                    const targetCity = aiResult.destinationLocation || aiResult.destinationName;
                    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(targetCity)}&count=1`);
                    const geoData = await geoRes.json();
                    if (geoData.results && geoData.results.length > 0) {
                        const { latitude, longitude } = geoData.results[0];
                        const wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`);
                        weatherData = (await wRes.json()).current_weather;
                    }
                } catch (e) {}
            }

            // Persist to memory
            try {
                await Memory.findOneAndUpdate({ sessionId: sid },
                    { $push: { conversationHistory: { role: 'user', text: message } }, lastActive: new Date() },
                    { upsert: true });
            } catch (e) {}

            return res.json({ reply: aiResult.reply || rawText, action: aiResult.action, destination, itinerary: aiResult.itinerary || [], weather: weatherData, sessionId: sid });
        } catch (err) {
            console.error('Gemini failed, falling back:', err.message);
        }
    }

    // ---- Keyword-based fallback engine ----
    const { intent, budget, days, interests, text } = parseIntent(message);

    // Load / create memory
    let memory = await Memory.findOne({ sessionId: sid });
    if (!memory) memory = new Memory({ sessionId: sid });

    if (budget) memory.preferences.budget = budget;
    if (days) memory.preferences.days = days;
    if (interests.length > 0) {
        memory.preferences.interests = [...new Set([...(memory.preferences.interests || []), ...interests])];
    }
    memory.conversationHistory.push({ role: 'user', text: message });
    if (memory.conversationHistory.length > 50) memory.conversationHistory = memory.conversationHistory.slice(-50);
    memory.lastActive = new Date();
    memory.markModified('preferences');
    memory.markModified('conversationHistory');
    const savedMemory = await memory.save();

    const memBudget = savedMemory.preferences.budget;
    const memDays = savedMemory.preferences.days;
    const memInterests = savedMemory.preferences.interests || [];

    try {
        if (intent === 'greeting') {
            let replyText = `Hi there! 👋 I'm your AI Tourist Assistant!\n\n`;
            if (memBudget || memInterests.length > 0) {
                replyText += `Welcome back! I remember you enjoy **${memInterests.join(', ') || 'travel'}**${memBudget ? ` with a ₹${memBudget} budget` : ''}.\n\n`;
            }
            replyText += `Tell me your budget, number of days, and interests (beach 🏖️, mountain ⛰️, temple 🛕) and I'll plan your perfect trip!`;
            return res.json({ reply: replyText, sessionId: sid });
        }

        if (intent === 'thanks') return res.json({ reply: 'You are very welcome! 😊 Need anything else?', sessionId: sid });
        if (intent === 'bye') return res.json({ reply: 'Goodbye! Safe travels! ✈️', sessionId: sid });
        if (intent === 'trips') return res.json({ reply: 'Sure! Here are our popular trip packages:', action: 'SHOW_TRIPS', sessionId: sid });

        if (intent === 'itinerary') {
            const targetDays = days || memDays || 3;
            const targetCat = interests[0] || memInterests[0] || null;
            let query = {};
            if (targetCat) query.category = targetCat;
            if (memBudget) query.price = { $lte: memBudget };
            let destination = await Destination.findOne(query);
            if (!destination && memBudget) { delete query.price; destination = await Destination.findOne(query); }
            if (!destination) destination = await Destination.findOne();
            if (!destination) return res.json({ reply: `Could you tell me which destination or interest (beach/mountain/historical) you'd like an itinerary for?`, sessionId: sid });

            const itinerary = generateItinerary(destination, targetDays, memInterests);
            return res.json({
                reply: `Here's your personalized **${targetDays}-Day Itinerary** for ${destination.name}, ${destination.location}! 🗺️`,
                itinerary,
                destination,
                action: 'SHOW_ITINERARY',
                sessionId: sid
            });
        }

        if (intent === 'booking') {
            const allDests = await Destination.find();
            const matched = allDests.find(p => text.includes(p.name.toLowerCase()));
            if (matched) {
                const targetDays = days || memDays || 3;
                const itinerary = generateItinerary(matched, targetDays, memInterests);
                return res.json({
                    reply: `Great choice! 🎉 Let's book **${matched.name}** in ${matched.location}.\nBase price: ₹${matched.price}/person. Fill in your details below!`,
                    action: 'START_BOOKING',
                    destination: matched,
                    itinerary,
                    sessionId: sid
                });
            }
            return res.json({ reply: `Which destination would you like to book? Say "Book Goa" or "Book Manali". Type "recommend" to see available places.`, sessionId: sid });
        }

        if (intent === 'recommendation' || interests.length > 0 || budget || days) {
            let query = {};
            const targetCat = interests[0] || memInterests[0];
            if (targetCat && ['beach', 'mountain', 'historical'].includes(targetCat)) query.category = targetCat;
            const targetBudget = budget || memBudget;
            if (targetBudget) query.price = { $lte: targetBudget };

            let places = await Destination.find(query);
            if (places.length === 0 && targetBudget) { delete query.price; places = await Destination.find(query); }
            if (places.length === 0) places = await Destination.find();
            if (places.length === 0) return res.json({ reply: `No destinations found. Ask an admin to add some!`, sessionId: sid });

            let replyText = `Here are my personalized recommendations`;
            if (targetCat) replyText += ` for **${targetCat}** lovers`;
            if (targetBudget) replyText += ` within ₹${targetBudget}`;
            if (days || memDays) replyText += ` for a **${days || memDays}-day** trip`;
            replyText += `:\n\n`;
            replyText += places.map((p, i) => `${i + 1}. **${p.name}** (${p.location}) — ₹${p.price}/person\n   ${p.description}`).join('\n\n');

            const affordable = targetBudget ? places.filter(p => p.price <= targetBudget) : [];
            if (affordable.length > 0) replyText += `\n\n✅ Within ₹${targetBudget}: **${affordable.map(p => p.name).join(', ')}**`;
            replyText += `\n\nWant an itinerary? Say "Plan my trip". To book, say "Book [place name]".`;

            return res.json({ reply: replyText, data: places, sessionId: sid });
        }

        return res.json({
            reply: `I'm not sure I understood that. 🤔 Try:\n• "Recommend beach destinations under ₹5000"\n• "Plan a 5-day mountain trip"\n• "Book Goa"\n• "Show packages"`,
            sessionId: sid
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ reply: 'Oops! Something went wrong. Please try again.' });
    }
});

module.exports = router;
