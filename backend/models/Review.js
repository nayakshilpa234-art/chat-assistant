const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination' },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
    username: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Review', reviewSchema);
