const fs = require('fs');

async function run() {
    try {
        const form = new FormData();
        form.append("title", "Test Title");
        form.append("description", "Test Description");
        form.append("category", "Roads");
        form.append("latitude", "16.51");
        form.append("longitude", "80.64");
        form.append("severity", "3");

        const file = new Blob([fs.readFileSync(__filename)], { type: 'image/jpeg' });
        form.append("image", file, "test.jpg");

        const res = await fetch("http://localhost:5000/report", {
            method: 'POST',
            body: form
        });

        if (!res.ok) {
            throw new Error(await res.text());
        }
        const data = await res.json();
        console.log("SUCCESS:", data);
    } catch (err) {
        console.error("FAILED:");
        console.error(err.message);
    }
}
run();
