const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');

// Process a payment (simulated)
router.post('/', async (req, res) => {
    try {
        const { bookingId, amount, method, userId } = req.body;

        // Simulate payment: 90% success rate
        const isSuccess = Math.random() > 0.1;

        const payment = new Payment({
            booking: bookingId,
            user: userId || null,
            amount,
            method,
            status: isSuccess ? 'Success' : 'Failed',
            failureReason: isSuccess ? null : 'Simulated payment failure. Please retry.'
        });

        await payment.save();

        // Update booking payment info
        await Booking.findByIdAndUpdate(bookingId, {
            payment: {
                method,
                amount,
                status: payment.status,
                transactionId: payment.transactionId
            }
        });

        res.json({
            success: isSuccess,
            status: payment.status,
            transactionId: payment.transactionId,
            message: isSuccess
                ? `Payment of ₹${amount} via ${method} was successful! Transaction ID: ${payment.transactionId}`
                : `Payment failed. ${payment.failureReason}`
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error during payment' });
    }
});

// Get payment by booking ID
router.get('/booking/:bookingId', async (req, res) => {
    try {
        const payment = await Payment.findOne({ booking: req.params.bookingId });
        if (!payment) return res.status(404).json({ msg: 'No payment found for this booking' });
        res.json(payment);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

// Get all payments (admin)
router.get('/', auth, async (req, res) => {
    try {
        const payments = await Payment.find().populate('booking').sort({ createdAt: -1 });
        res.json(payments);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

module.exports = router;
