const mongoose = require('mongoose');

const memorySchema = new mongoose.Schema({
    sessionId: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    preferences: {
        budget: { type: Number },
        days: { type: Number },
        interests: [{ type: String, enum: ['beach', 'mountain', 'historical', 'adventure', 'cultural'] }],
        travelStyle: { type: String }
    },
    conversationHistory: [
        {
            role: { type: String, enum: ['user', 'bot'] },
            text: { type: String },
            timestamp: { type: Date, default: Date.now }
        }
    ],
    lastActive: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('Memory', memorySchema);
