require("dotenv").config();
const mongoose = require("mongoose");
const Event = require("./src/models/Event"); // <- adjust path if needed

async function seed() {
  try {
    await mongoose.connect("mongodb+srv://bilalbelhadj2025_db_user:i8R7blOwUSykGHKU@cluster0.l0wdrj5.mongodb.net/?appName=Cluster0");
    console.log("Connected to MongoDB");

    // Clean previous seed
    await Event.deleteMany({});
    console.log("Old events removed");

    const bannerUrl =
      "https://res.cloudinary.com/dbfyhtr7h/image/upload/v1763028791/events/6915ae0955e28f2c23cbe366/banner/ksafdgjyni4gfsklgend.jpg";

    const events = [
      {
        userId: new mongoose.Types.ObjectId(),

        title: "Live Music Night",
        description:
          "A spectacular live music event featuring talented artists, live performances, and a night full of entertainment. Experience the best atmosphere with sound, lights, and unforgettable vibes.",
        allowedAge: "all",
        targetAudience: ["music lovers", "youth"],
        category: "music",
        keywords: ["concert", "live", "music", "band"],
        maxCapacity: 300,

        venueName: "Casablanca Arena",
        country: "Morocco",
        city: "Casablanca",
        address: "Boulevard Al Massira Al Khadra",
        coordinates: { lat: 33.5731, lng: -7.5898 },

        date: new Date("2025-01-20"),
        startTime: "18:00",
        endTime: "22:00",
        timeZone: "UTC",

        banner: {
          url: bannerUrl,
          public_id: ""
        },

        gallery: [
          {
            url: bannerUrl,
            public_id: "",
            type: "image"
          }
        ],

        tickets: [
          {
            name: "Regular",
            price: 120,
            stock: 100,
            perks: ["General access"],
          },
          {
            name: "VIP",
            price: 350,
            stock: 50,
            perks: ["Front seats", "Free drink"],
          },
        ],

        speakersArtists: [
          { name: "DJ Redone", role: "Performer", photo: "" },
          { name: "Band Echo", role: "Band", photo: "" },
        ],

        status: "published",
        draftStep: 3,
      },

      // ---------------- EDUCATION EVENT ----------------------
      {
        userId: new mongoose.Types.ObjectId(),

        title: "Tech & Education Summit",
        description:
          "A full-day summit focused on the future of education, technology integration, digital learning systems, and workshops by experts in the field. Perfect for students, teachers, and innovators.",
        allowedAge: "all",
        targetAudience: ["students", "developers", "teachers"],
        category: "Education",
        keywords: ["education", "tech", "learning", "innovation"],
        maxCapacity: 200,

        venueName: "Rabat Tech Hub",
        country: "Morocco",
        city: "Rabat",
        address: "Avenue Mohammed VI",
        coordinates: { lat: 34.0209, lng: -6.8416 },

        date: new Date("2025-03-12"),
        startTime: "09:00",
        endTime: "17:00",
        timeZone: "UTC",

        banner: {
          url: bannerUrl,
          public_id: ""
        },

        gallery: [
          {
            url: bannerUrl,
            public_id: "",
            type: "image"
          }
        ],

        tickets: [
          {
            name: "Standard",
            price: 80,
            stock: 120,
            perks: ["Access to all talks"],
          },
          {
            name: "Workshop Pass",
            price: 150,
            stock: 40,
            perks: ["Workshops", "Certificate"],
          },
        ],

        speakersArtists: [
          { name: "Sara El Amrani", role: "Keynote Speaker", photo: "" },
          { name: "Prof. Idrissi", role: "Educator", photo: "" },
        ],

        status: "published",
        draftStep: 3,
      },
    ];

    await Event.insertMany(events);

    console.log("Seed completed!");
    process.exit();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

seed();
