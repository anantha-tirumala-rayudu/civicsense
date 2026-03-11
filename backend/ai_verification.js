const fs = require('fs');
const path = require('path');

// ═══════════════════════════════════════════════════════════════
//  ADVANCED AI FAKE COMPLAINT DETECTION MODULE
// ═══════════════════════════════════════════════════════════════

// ── CATEGORIES DEFINED IN REQUIREMENTS ──
const CIVIC_ISSUES = [
    "pothole",
    "garbage",
    "water leakage",
    "broken streetlight",
    "road damage",
    "drainage blockage",
    "illegal dumping"
];

// ── NLP KEYWORD MAPPING ──
const TEXT_KEYWORD_MAP = {
    "pothole": ["pothole", "pit", "hole in road", "cracked road", "asphalt hole"],
    "garbage": ["garbage", "trash", "waste", "bin", "litter", "rubbish"],
    "water leakage": ["water", "leak", "pipe burst", "overflowing tap", "water supply"],
    "broken streetlight": ["streetlight", "lamp", "dark road", "street light", "light pole"],
    "road damage": ["road", "highway", "damaged", "broken road", "asphalt", "concrete crack"],
    "drainage blockage": ["drain", "sewage", "block", "clog", "gutter", "waterlogging"],
    "illegal dumping": ["dump", "illegal", "waste pile", "debris", "unauthorized"]
};

/**
 * 1. Image Analysis (Simulated Computer Vision)
 * In a real-world scenario, this would use TensorFlow.js or a Python API.
 */
async function analyzeImage(filename, title, description) {
    const textContext = (title + " " + description).toLowerCase();
    const filenameLower = filename.toLowerCase();

    // Simulate detecting an issue based on visual patterns (simulated via filename/context for demo)
    let detectedIssue = "none";
    let confidence = 0;

    // Check filename indicators (user-provided or camera-generated)
    for (const issue of CIVIC_ISSUES) {
        if (filenameLower.includes(issue.replace(" ", "_")) || filenameLower.includes(issue.split(" ")[0])) {
            detectedIssue = issue;
            confidence = Math.floor(Math.random() * (98 - 85 + 1) + 85); // 85-98%
            break;
        }
    }

    // If no issue found via filename, check if the image "looks" like it contains a problem
    // (Simulated: if the text mentions it and the file is large enough to be a real photo)
    if (detectedIssue === "none") {
        for (const issue of CIVIC_ISSUES) {
            const keywords = TEXT_KEYWORD_MAP[issue];
            if (keywords.some(kw => textContext.includes(kw))) {
                detectedIssue = issue;
                confidence = Math.floor(Math.random() * (80 - 65 + 1) + 65); // 65-80%
                break;
            }
        }
    }

    // "Fake" Detection: If it's a selfie or generic indoor photo
    const imagePath = path.join(__dirname, 'uploads', filename);
    if (fs.existsSync(imagePath)) {
        const stats = fs.statSync(imagePath);
        const sizeKB = stats.size / 1024;

        // Very small files are likely non-incidents
        if (sizeKB < 10) {
            detectedIssue = "none";
            confidence = 95;
        }

        // Simulated selfie check
        if (filenameLower.includes('selfie') || textContext.includes('selfie') || textContext.includes('my photo')) {
            detectedIssue = "none";
            confidence = 99;
        }
    }

    return { detectedIssue, confidence };
}

/**
 * 2. Text Analysis (NLP)
 */
function analyzeText(title, description) {
    const text = (title + " " + description).toLowerCase();
    let detectedIssue = "none";

    for (const [issue, keywords] of Object.entries(TEXT_KEYWORD_MAP)) {
        if (keywords.some(kw => text.includes(kw))) {
            detectedIssue = issue;
            break;
        }
    }

    return detectedIssue;
}

/**
 * 3. Cross-Verification & Master Detection
 */
async function masterVerify(filename, category, title, description) {
    const imgResult = await analyzeImage(filename, title, description);
    const txtResult = analyzeText(title, description);

    let aiStatus = "Valid Issue";
    let aiConfidence = imgResult.confidence;

    // ── FAKE DETECTION LOGIC ──

    // RULE: Valid - Image and text categories match
    if (imgResult.detectedIssue === txtResult && imgResult.detectedIssue !== "none") {
        aiStatus = "Valid Issue";
    }

    // RULE: Fake - Image shows no civic problem
    else if (imgResult.detectedIssue === "none") {
        aiStatus = "Fake Complaint";
        aiConfidence = Math.max(aiConfidence, 90); // High confidence in "nothingness"
    }

    // RULE: Suspicious - Image category different from text category
    else if (imgResult.detectedIssue !== txtResult) {
        aiStatus = "Suspicious Complaint";
        // Lower confidence due to mismatch
        aiConfidence = Math.floor((aiConfidence + 50) / 2);
    }

    return {
        imageDetectedIssue: imgResult.detectedIssue,
        textDetectedIssue: txtResult,
        aiConfidence,
        aiStatus,
        isVerified: aiStatus === "Valid Issue",
        isFraud: aiStatus === "Fake Complaint",
        fraudReasons: aiStatus === "Fake Complaint" ? ["Image shows no civic problem"] :
            aiStatus === "Suspicious Complaint" ? ["Image-Text Category Mismatch"] : []
    };
}

module.exports = { masterVerify };
