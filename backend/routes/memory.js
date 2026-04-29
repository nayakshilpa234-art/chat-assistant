const express = require('express');
const router = express.Router();
const Memory = require('../models/Memory');

// Get memory by session ID
router.get('/:sessionId', async (req, res) => {
    try {
        const memory = await Memory.findOne({ sessionId: req.params.sessionId });
        if (!memory) return res.json({ preferences: {}, conversationHistory: [] });
        res.json(memory);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

// Save / update memory for a session
router.post('/:sessionId', async (req, res) => {
    try {
        const { preferences, message, role, userId } = req.body;
        let memory = await Memory.findOne({ sessionId: req.params.sessionId });

        if (!memory) {
            memory = new Memory({ sessionId: req.params.sessionId, userId: userId || null });
        }

        // Merge preferences
        if (preferences) {
            if (preferences.budget) memory.preferences.budget = preferences.budget;
            if (preferences.days) memory.preferences.days = preferences.days;
            if (preferences.interests && preferences.interests.length > 0) {
                const existing = memory.preferences.interests || [];
                const merged = [...new Set([...existing, ...preferences.interests])];
                memory.preferences.interests = merged;
            }
        }

        // Add message to history
        if (message && role) {
            memory.conversationHistory.push({ role, text: message });
            // Keep only last 50 messages to prevent bloat
            if (memory.conversationHistory.length > 50) {
                memory.conversationHistory = memory.conversationHistory.slice(-50);
            }
        }

        memory.lastActive = new Date();
        memory.markModified('preferences');
        memory.markModified('conversationHistory');
        await memory.save();

        res.json(memory);
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
});

// Clear memory for a session
router.delete('/:sessionId', async (req, res) => {
    try {
        await Memory.findOneAndDelete({ sessionId: req.params.sessionId });
        res.json({ msg: 'Memory cleared' });
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

module.exports = router;
