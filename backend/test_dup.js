const { checkDuplicate } = require('./duplicate_detection');
const mongoose = require('mongoose');
const Complaint = require('./models/Complaint');

mongoose.connect("mongodb+srv://civicsense:civicsense%40123@cluster0.lhya0hd.mongodb.net/civicsense")
    .then(async () => {
        console.log("MongoDB Connected");

        console.log("Creating a mock pending complaint...");
        const mock = new Complaint({
            title: "Large pothole on Main Street",
            description: "There is a massive pothole causing severe traffic near the intersection.",
            category: "Roads",
            latitude: 16.51,
            longitude: 80.61,
            status: "Pending"
        });
        await mock.save();

        console.log("Testing duplicate detection with exact semantic match...");
        const dup = await checkDuplicate(16.5101, 80.6101, "Roads", "Huge pothole on Main St", "Big pothole blocking traffic at the intersection");

        if (dup) {
            console.log("Duplicate predicted successfully! ID:", dup._id);
        } else {
            console.log("Failed to predict duplicate.");
        }

        console.log("Cleaning up...");
        await Complaint.deleteOne({ _id: mock._id });
        mongoose.disconnect();
    })
    .catch(err => console.error(err));
