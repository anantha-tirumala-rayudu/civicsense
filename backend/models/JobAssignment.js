const mongoose = require("mongoose");

const JobAssignmentSchema = new mongoose.Schema({
    complaintId: { type: mongoose.Schema.Types.ObjectId, ref: "Complaint", required: true },
    contractorId: { type: mongoose.Schema.Types.ObjectId, ref: "Contractor", required: true },
    engineerId: { type: mongoose.Schema.Types.ObjectId, ref: "Engineer", required: true },

    materialCost: { type: Number, required: true },
    laborCost: { type: Number, required: true },
    transportCost: { type: Number, required: true },
    equipmentCost: { type: Number, required: true },
    totalEstimatedCost: { type: Number, required: true },
    governmentBudgetAllocation: { type: Number, required: true },
    contractorPayment: { type: Number, required: true },

    status: { type: String, enum: ["Assigned", "Accepted", "Declined", "In Progress", "Completed"], default: "Assigned" },
    assignmentTimestamp: { type: Date, default: Date.now },
    completionTimestamp: { type: Date },
    completionDeadline: { type: Date, required: true }
}, { timestamps: true });

module.exports = mongoose.model("JobAssignment", JobAssignmentSchema);
