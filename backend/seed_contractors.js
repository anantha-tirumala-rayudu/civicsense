const mongoose = require("mongoose");
const Contractor = require("./models/Contractor");
const Engineer = require("./models/Engineer");

require('dotenv').config();

const seedData = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || "mongodb+srv://civicsense:civicsense%40123@cluster0.lhya0hd.mongodb.net/civicsense");

        await Contractor.deleteMany({});
        await Engineer.deleteMany({});

        const contractors = [
            {
                name: "RK Infrastructure",
                phone: "+91 98765 43210",
                email: "rk@infra.com",
                companyName: "RK Constructions Ltd.",
                domain: "Roads",
                rating: 4.8,
                isAvailable: true,
                location: { type: "Point", coordinates: [80.6480, 16.5062] },
                serviceRadius: 50
            },
            {
                name: "Vijayawada Cleaners",
                phone: "+91 91234 56789",
                email: "vc@clean.com",
                companyName: "Vijayawada Waste Mgmt",
                domain: "Garbage",
                rating: 4.5,
                isAvailable: true,
                location: { type: "Point", coordinates: [80.6300, 16.5100] },
                serviceRadius: 50
            },
            {
                name: "City Water Solutions",
                phone: "+91 99887 76655",
                email: "water@city.com",
                companyName: "CWS India",
                domain: "Water",
                rating: 4.2,
                isAvailable: true,
                location: { type: "Point", coordinates: [80.6500, 16.5200] },
                serviceRadius: 50
            },
            {
                name: "Bright City Energy",
                phone: "+91 99001 12233",
                email: "power@bright.com",
                companyName: "Bright City Electricals",
                domain: "Streetlight",
                rating: 4.6,
                isAvailable: true,
                location: { type: "Point", coordinates: [80.6400, 16.5300] },
                serviceRadius: 100
            },
            {
                name: "Global Municipal Partner",
                phone: "+91 80000 12345",
                email: "global@municipality.org",
                companyName: "Global City Solutions",
                domain: "Other",
                rating: 4.0,
                isAvailable: true,
                location: { type: "Point", coordinates: [80.0000, 16.0000] }, // Scaled for general coverage
                serviceRadius: 500
            }
        ];

        const engineers = [
            {
                name: "Er. Ramesh Babu",
                phone: "+91 88776 65544",
                department: "Roads",
                designation: "Executive Engineer",
                operationalArea: "Andhra Pradesh East",
                location: { type: "Point", coordinates: [80.60, 16.50] }
            },
            {
                name: "Er. Sumanth Reddi",
                phone: "+91 77665 54433",
                department: "Garbage",
                designation: "Health Officer",
                operationalArea: "Vijayawada Zone",
                location: { type: "Point", coordinates: [80.62, 16.51] }
            },
            {
                name: "Er. Lakshmi Devi",
                phone: "+91 66554 43322",
                department: "Water",
                designation: "Hydraulic Engineer",
                operationalArea: "Basin Zone",
                location: { type: "Point", coordinates: [80.65, 16.52] }
            },
            {
                name: "Er. Arjun Varma",
                phone: "+91 55443 32211",
                department: "Streetlight",
                designation: "Electrical Inspector",
                operationalArea: "Grid Zone",
                location: { type: "Point", coordinates: [80.64, 16.53] }
            },
            {
                name: "Supervisor General",
                phone: "+91 90000 00000",
                department: "Other",
                designation: "General Superintendent",
                operationalArea: "City Wide",
                location: { type: "Point", coordinates: [80.1, 16.1] }
            }
        ];

        await Contractor.insertMany(contractors);
        await Engineer.insertMany(engineers);

        console.log("Seed data inserted successfully!");
        process.exit();
    } catch (err) {
        console.error("Error seeding data:", err);
        process.exit(1);
    }
};

seedData();
