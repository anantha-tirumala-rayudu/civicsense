require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

const MONGO_URI = process.env.MONGODB_URI || "mongodb+srv://civicsense:civicsense%40123@cluster0.lhya0hd.mongodb.net/civicsense";

async function setupAdmin() {
    try {
        await mongoose.connect(MONGO_URI);
        const email = "admin@civic.com";
        const existing = await User.findOne({ email });

        if (existing) {
            existing.role = "admin";
            await existing.save();
            console.log(`✅ ${email} role confirmed as ADMIN.`);
        } else {
            const hashedPassword = await bcrypt.hash("admin123", 10);
            await User.create({
                name: "Command Center",
                email: email,
                password: "admin123", // The Schema handles the hash if used correctly, or we can use the model save
                role: "admin"
            });
            console.log(`✅ Created NEW ${email} with role ADMIN (Pass: admin123).`);
        }
    } catch (err) {
        console.error("Setup failed:", err);
    } finally {
        mongoose.disconnect();
    }
}

setupAdmin();
