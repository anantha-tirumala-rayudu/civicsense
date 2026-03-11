const mongoose = require("mongoose");

const ContractorSchema = new mongoose.Schema({
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    companyName: { type: String, required: true },
    domain: { type: String, enum: ["Roads", "Garbage", "Water", "Electricity", "Streetlight", "Other"], required: true },
    rating: { type: Number, default: 4.5 },
    isAvailable: { type: Boolean, default: true },
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true } // [longitude, latitude]
    },
    serviceRadius: { type: Number, default: 50 }, // in km
}, { timestamps: true });

ContractorSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Contractor", ContractorSchema);
