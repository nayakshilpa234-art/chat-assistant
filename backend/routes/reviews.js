const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Review = require('../models/Review');
const Booking = require('../models/Booking');

// Submit a review
router.post('/', async (req, res) => {
    try {
        const { bookingId, rating, comment, userId, destinationId, username } = req.body;

        const review = new Review({
            booking: bookingId,
            user: userId || null,
            destination: destinationId || null,
            rating,
            comment,
            username: username || 'Anonymous'
        });

        await review.save();

        // Update booking with review reference
        await Booking.findByIdAndUpdate(bookingId, {
            review: { rating, comment }
        });

        res.json({ success: true, review, message: 'Thank you for your review! 🌟' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while saving review' });
    }
});

// Get reviews for a destination
router.get('/destination/:destinationId', async (req, res) => {
    try {
        const reviews = await Review.find({ destination: req.params.destinationId })
            .sort({ createdAt: -1 });
        res.json(reviews);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

// Get all reviews (admin)
router.get('/', auth, async (req, res) => {
    try {
        const reviews = await Review.find().populate('destination').sort({ createdAt: -1 });
        res.json(reviews);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

module.exports = router;
