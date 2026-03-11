const mongoose = require("mongoose");

const ComplaintSchema = new mongoose.Schema({
  title: String,
  description: String,
  category: { type: String, default: "Other" },
  email: String,
  area: String,
  image: String,
  latitude: Number,
  longitude: Number,
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], index: '2dsphere' } // [longitude, latitude]
  },
  priorityScore: { type: Number, default: 0 },
  priorityLevel: { type: String, default: "Low" },
  status: {
    type: String,
    enum: ["Pending", "In Progress", "Resolved", "Flagged/Suspicious", "Assigned", "Fake Detected"],
    default: "Pending"
  },
  upvotes: { type: Number, default: 0 },

  // Advanced AI Detection Fields
  imageDetectedIssue: { type: String, default: "None" },
  textDetectedIssue: { type: String, default: "None" },
  aiConfidence: { type: Number, default: 0 },
  aiStatus: { type: String, enum: ["Valid Issue", "Suspicious Complaint", "Fake Complaint"], default: "Valid Issue" },

  trustConfidence: { type: Number, default: 50 },
  isDuplicate: { type: Boolean, default: false },
  department: String,
  mediaType: { type: String, enum: ["image", "video"], default: "image" },
  blockchainHash: String,
  severityScore: { type: Number, default: 0 },
  impactScore: { type: Number, default: 0 },
  estimatedCost: { type: Number, default: 0 },
  envImpact: { type: Number, default: 0 },
  slaDays: { type: Number, default: 7 },
  expectedResolutionDate: Date,
  citizenImpact: { type: Number, default: 0 },
  mergedWith: { type: mongoose.Schema.Types.ObjectId, ref: "Complaint" },
  adminNote: { type: String, default: "" },
  resolvedAt: { type: Date, default: null }
}, { timestamps: true });

ComplaintSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Complaint", ComplaintSchema);