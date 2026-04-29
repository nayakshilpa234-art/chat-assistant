require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Destination = require('./models/Destination');
const TripPlan = require('./models/TripPlan');
const User = require('./models/User');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ai-tourist';

mongoose.connect(MONGO_URI).then(async () => {
    console.log('Connected to MongoDB. Seeding...');

    // Create admin user
    await User.deleteMany({ role: 'admin' });
    const salt = await bcrypt.genSalt(10);
    const hashedPwd = await bcrypt.hash('admin123', salt);
    await User.create({ username: 'admin', password: hashedPwd, email: 'admin@tourist.com', role: 'admin' });
    console.log('Admin created: username=admin, password=admin123');

    // Seed destinations
    await Destination.deleteMany({});
    await Destination.insertMany([
        { name: 'Goa Beach', location: 'Goa, India', category: 'beach', description: 'Vibrant beaches, nightlife, and Portuguese heritage. Perfect for a fun beach getaway.', price: 4500, imageUrl: 'https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=500&h=300&fit=crop' },
        { name: 'Malibu Beach', location: 'California, USA', category: 'beach', description: 'Iconic sandy beach with perfect waves and stunning Pacific Ocean views.', price: 20000, imageUrl: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=500&h=300&fit=crop' },
        { name: 'Andaman Islands', location: 'Andaman & Nicobar, India', category: 'beach', description: 'Crystal-clear waters, coral reefs, and pristine white sand beaches.', price: 8000, imageUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500&h=300&fit=crop' },
        { name: 'Manali', location: 'Himachal Pradesh, India', category: 'mountain', description: 'Snow-capped peaks, river valleys, and thrilling adventure sports in the Himalayas.', price: 5000, imageUrl: 'https://images.unsplash.com/photo-1542401886-65d6c61db217?w=500&h=300&fit=crop' },
        { name: 'Munnar', location: 'Kerala, India', category: 'mountain', description: 'Lush tea plantations, misty hills, and breathtaking Western Ghats scenery.', price: 3500, imageUrl: 'https://images.unsplash.com/photo-1585914920688-e78e0b6da9a7?w=500&h=300&fit=crop' },
        { name: 'Aspen Mountain', location: 'Colorado, USA', category: 'mountain', description: 'World-class skiing, mountain biking, and stunning Rocky Mountain views.', price: 35000, imageUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=500&h=300&fit=crop' },
        { name: 'Hampi', location: 'Karnataka, India', category: 'historical', description: 'UNESCO World Heritage Site — ruins of the Vijayanagara Empire amidst boulder-strewn landscape.', price: 2500, imageUrl: 'https://images.unsplash.com/photo-1582053433976-25c00369fc93?w=500&h=300&fit=crop' },
        { name: 'Colosseum', location: 'Rome, Italy', category: 'historical', description: 'Ancient amphitheater — one of the greatest works of Roman engineering and architecture.', price: 15000, imageUrl: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=500&h=300&fit=crop' },
        { name: 'Khajuraho Temples', location: 'Madhya Pradesh, India', category: 'historical', description: 'Famous for intricately carved medieval Hindu and Jain temples, a UNESCO World Heritage Site.', price: 3000, imageUrl: 'https://images.unsplash.com/photo-1598091383021-15ddea10925d?w=500&h=300&fit=crop' }
    ]);
    console.log('9 destinations seeded!');

    // Seed trip plans
    await TripPlan.deleteMany({});
    await TripPlan.insertMany([
        { type: 'Family Trip', destination: 'Goa, India', duration: '3 Day Trip', price: 15000 },
        { type: 'Friends Trip', destination: 'Manali, India', duration: '4 Day Trip', price: 12000 },
        { type: 'Vacation Trip', destination: 'Maldives', duration: '1 Week Trip', price: 80000 },
        { type: 'Couple Trip', destination: 'Paris, France', duration: '4 Day Trip', price: 50000 },
        { type: 'Family Trip', destination: 'Hampi, Karnataka', duration: '2 Day Trip', price: 8000 },
        { type: 'Solo Trip', destination: 'Rishikesh, India', duration: '3 Day Trip', price: 5000 },
        { type: 'Friends Trip', destination: 'Andaman Islands', duration: '1 Week Trip', price: 35000 },
        { type: 'Couple Trip', destination: 'Munnar, Kerala', duration: '3 Day Trip', price: 10000 }
    ]);
    console.log('8 trip plans seeded!');

    console.log('\n✅ Database seeded successfully!');
    process.exit(0);
}).catch(err => { console.error(err); process.exit(1); });
