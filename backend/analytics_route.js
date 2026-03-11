app.get("/analytics", async (req, res) => {
    try {
        const totalComplaints = await Complaint.countDocuments();
        const resolvedComplaints = await Complaint.countDocuments({ status: "Resolved" });
        const pendingComplaints = await Complaint.countDocuments({ status: "Pending" });
        const inProgressComplaints = await Complaint.countDocuments({ status: "In Progress" });

        // Category distribution
        const categoryStats = await Complaint.aggregate([
            { $group: { _id: "$category", count: { $sum: 1 } } }
        ]);

        res.json({
            total: totalComplaints,
            resolved: resolvedComplaints,
            pending: pendingComplaints,
            inProgress: inProgressComplaints,
            categories: categoryStats
        });
    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
});
