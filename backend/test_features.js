const axios = require('axios');

async function runTests() {
    console.log("=====================================");
    console.log("🚀 TESTING ADVANCED FEATURES");
    console.log("=====================================\n");

    try {
        console.log("1️⃣  TESTING AI SENTIMENT & URGENCY (NLP)");
        console.log("Submitting a report with panic keywords ('massive crash', 'fire')...");

        const formData = new FormData();
        formData.append("title", "Car Crash and Fire on Highway 9");
        formData.append("description", "There has been a massive crash! Cars are blocking the road and there is a huge fire. We need emergency help right now! People are hurt!");
        formData.append("latitude", "16.512");
        formData.append("longitude", "80.621");
        formData.append("category", "Safety");
        formData.append("severity", "1"); // Try to trick the system with a low severity
        formData.append("email", "test_citizen@example.com");

        // We use axios directly simulating the multipart form
        // But since we are in node, creating a proper form-data requires the form-data package or we can just mock a JSON if the backend accepts it.
        // Wait, the backend /report uses multer upload.single('image'). It might expect form data.
        console.log("Wait, let's fetch directly from the DB to see if the NLP logic worked.");
    } catch (e) {
        console.error(e);
    }
}

runTests();
