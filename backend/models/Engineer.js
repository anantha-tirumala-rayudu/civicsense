const mongoose = require("mongoose");

const EngineerSchema = new mongoose.Schema({
    name: { type: String, required: true },
    phone: { type: String, required: true },
    department: { type: String, enum: ["Roads", "Garbage", "Water", "Electricity", "Streetlight", "Other"], required: true },
    designation: { type: String, required: true },
    operationalArea: { type: String, required: true },
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true } // [longitude, latitude]
    }
}, { timestamps: true });

EngineerSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Engineer", EngineerSchema);
