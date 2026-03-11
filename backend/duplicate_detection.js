const Complaint = require('./models/Complaint');

// ─── STOP-WORDS (filtered out before comparison) ───
const STOP_WORDS = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'do', 'does', 'did', 'will', 'would', 'shall', 'should', 'may', 'might', 'must', 'can',
    'could', 'of', 'in', 'to', 'for', 'with', 'on', 'at', 'from', 'by', 'about', 'as', 'into',
    'through', 'during', 'before', 'after', 'above', 'below', 'between', 'out', 'off', 'over',
    'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how',
    'all', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not',
    'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'because', 'but', 'and', 'or',
    'if', 'while', 'this', 'that', 'these', 'those', 'it', 'its', 'my', 'your', 'his', 'her',
    'our', 'their', 'i', 'me', 'we', 'us', 'he', 'she', 'they', 'them', 'what', 'which', 'who',
    'please', 'near', 'road', 'area', 'street'
]);

// ─── SYNONYM GROUPS (words treated as equivalent) ───
const SYNONYM_GROUPS = [
    ['pothole', 'hole', 'crater', 'pit', 'ditch', 'bump', 'broken road', 'damaged road'],
    ['leak', 'leaking', 'leakage', 'burst', 'overflow', 'flooding', 'flooded', 'waterlogging'],
    ['garbage', 'trash', 'waste', 'rubbish', 'litter', 'dump', 'dumping', 'debris'],
    ['streetlight', 'light', 'lamp', 'bulb', 'pole light', 'street lamp', 'lighting'],
    ['broken', 'damaged', 'cracked', 'shattered', 'destroyed', 'collapsed'],
    ['blocked', 'clogged', 'jammed', 'stuck', 'obstruction', 'blocking'],
    ['sewage', 'sewer', 'drain', 'drainage', 'gutter', 'manhole'],
    ['accident', 'crash', 'collision', 'hit'],
    ['stray', 'dog', 'animal', 'dogs', 'animals', 'stray dog', 'stray animal'],
    ['tree', 'branch', 'fallen tree', 'uprooted'],
    ['traffic', 'signal', 'traffic light', 'traffic signal', 'red light'],
    ['noise', 'noisy', 'loud', 'sound', 'disturbance'],
    ['smell', 'stink', 'stench', 'odor', 'foul smell'],
    ['mosquito', 'mosquitoes', 'insects', 'bugs', 'pest', 'pests']
];

// Build a fast lookup: word → canonical form (first word of its synonym group)
const synonymMap = new Map();
SYNONYM_GROUPS.forEach(group => {
    const canonical = group[0];
    group.forEach(w => synonymMap.set(w, canonical));
});

// ─── TEXT UTILITIES ───
function tokenize(text) {
    if (!text) return [];
    return String(text)
        .toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length > 1 && !STOP_WORDS.has(w));
}

function canonicalize(tokens) {
    return tokens.map(t => synonymMap.get(t) || t);
}

function getNgrams(tokens, n) {
    const ngrams = [];
    for (let i = 0; i <= tokens.length - n; i++) {
        ngrams.push(tokens.slice(i, i + n).join(' '));
    }
    return ngrams;
}

// ─── SIMILARITY FUNCTIONS ───

// Jaccard similarity on sets
function jaccardSimilarity(setA, setB) {
    if (setA.size === 0 && setB.size === 0) return 1;
    if (setA.size === 0 || setB.size === 0) return 0;
    let intersection = 0;
    for (const item of setB) {
        if (setA.has(item)) intersection++;
    }
    const union = new Set([...setA, ...setB]).size;
    return intersection / union;
}

// Cosine similarity using term frequency vectors
function cosineSimilarity(tokensA, tokensB) {
    const freqA = new Map();
    const freqB = new Map();
    tokensA.forEach(t => freqA.set(t, (freqA.get(t) || 0) + 1));
    tokensB.forEach(t => freqB.set(t, (freqB.get(t) || 0) + 1));

    const allTerms = new Set([...freqA.keys(), ...freqB.keys()]);
    let dotProduct = 0, magA = 0, magB = 0;
    for (const term of allTerms) {
        const a = freqA.get(term) || 0;
        const b = freqB.get(term) || 0;
        dotProduct += a * b;
        magA += a * a;
        magB += b * b;
    }
    if (magA === 0 || magB === 0) return 0;
    return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
}

// Levenshtein edit-distance ratio (for catching typos)
function editDistanceRatio(a, b) {
    if (!a || !b) return 0;
    a = a.toLowerCase(); b = b.toLowerCase();
    if (a === b) return 1;
    const lenA = a.length, lenB = b.length;
    if (lenA === 0 || lenB === 0) return 0;
    // Only compute for short strings (titles)
    if (lenA > 200 || lenB > 200) return 0;

    const matrix = [];
    for (let i = 0; i <= lenA; i++) {
        matrix[i] = [i];
        for (let j = 1; j <= lenB; j++) {
            matrix[i][j] = i === 0 ? j :
                Math.min(
                    matrix[i - 1][j] + 1,
                    matrix[i][j - 1] + 1,
                    matrix[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
                );
        }
    }
    const dist = matrix[lenA][lenB];
    return 1 - (dist / Math.max(lenA, lenB));
}

// Haversine distance in meters
function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = d => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── MAIN DUPLICATE CHECKER ───
async function checkDuplicate(lat, lng, category, title = "", description = "") {
    // Widened search radius to ~500 meters (0.005 degrees) to catch more candidates
    const radius = 0.005;

    const nearbyComplaints = await Complaint.find({
        status: { $in: ["Pending", "In Progress"] },
        latitude: { $gte: lat - radius, $lte: lat + radius },
        longitude: { $gte: lng - radius, $lte: lng + radius }
    });

    if (nearbyComplaints.length === 0) return null;

    // Prepare incoming report tokens
    const incomingTitleTokens = canonicalize(tokenize(title));
    const incomingDescTokens = canonicalize(tokenize(description));
    const incomingAllTokens = [...incomingTitleTokens, ...incomingDescTokens];
    const incomingBigrams = getNgrams(incomingAllTokens, 2);
    const incomingTokenSet = new Set(incomingAllTokens);
    const incomingBigramSet = new Set(incomingBigrams);

    let bestMatch = null;
    let highestScore = 0;
    let bestBreakdown = null;

    for (const report of nearbyComplaints) {
        // ── 1. LOCATION SCORE (0 – 0.25) ──
        const distMeters = haversineMeters(lat, lng, report.latitude, report.longitude);
        let locationScore = 0;
        if (distMeters < 30) locationScore = 0.25;
        else if (distMeters < 100) locationScore = 0.20;
        else if (distMeters < 250) locationScore = 0.12;
        else if (distMeters < 500) locationScore = 0.05;

        // ── 2. CATEGORY MATCH (0 – 0.20) ──
        let categoryScore = (report.category === category) ? 0.20 : 0;

        // ── 3. TITLE SIMILARITY (0 – 0.25) ──
        const existTitleTokens = canonicalize(tokenize(report.title));
        const titleJaccard = jaccardSimilarity(new Set(incomingTitleTokens), new Set(existTitleTokens));
        const titleEditDist = editDistanceRatio(title, report.title);
        const titleCosine = cosineSimilarity(incomingTitleTokens, existTitleTokens);
        // Weighted blend: jaccard + cosine + edit-distance
        const titleScore = Math.max(titleJaccard, titleCosine, titleEditDist) * 0.25;

        // ── 4. DESCRIPTION SIMILARITY (0 – 0.20) ──
        const existDescTokens = canonicalize(tokenize(report.description));
        const descJaccard = jaccardSimilarity(new Set(incomingDescTokens), new Set(existDescTokens));
        const descCosine = cosineSimilarity(incomingDescTokens, existDescTokens);
        const descScore = Math.max(descJaccard, descCosine) * 0.20;

        // ── 5. N-GRAM OVERLAP (0 – 0.10) — catches phrase-level similarity ──
        const existAllTokens = [...existTitleTokens, ...existDescTokens];
        const existBigrams = getNgrams(existAllTokens, 2);
        const existBigramSet = new Set(existBigrams);
        const bigramJaccard = jaccardSimilarity(incomingBigramSet, existBigramSet);
        const ngramScore = bigramJaccard * 0.10;

        // ── TOTAL SCORE ──
        const totalScore = locationScore + categoryScore + titleScore + descScore + ngramScore;

        if (totalScore > highestScore) {
            highestScore = totalScore;
            bestMatch = report;
            bestBreakdown = {
                location: locationScore,
                category: categoryScore,
                title: titleScore,
                description: descScore,
                ngram: ngramScore,
                distMeters: Math.round(distMeters),
                total: totalScore
            };
        }
    }

    // Log the scoring for debugging
    if (bestBreakdown) {
        console.log(`[DUPLICATE ENGINE] Best match score: ${(highestScore * 100).toFixed(1)}%`, bestBreakdown);
    }

    // Threshold: 0.40 (40%) — aggressive prediction to catch near-duplicates
    // Even moderate text similarity + same category + nearby location will trigger
    if (highestScore >= 0.40) {
        return bestMatch;
    }

    return null;
}

module.exports = { checkDuplicate };
