require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const Listing = require("../models/listing.js");
const User = require("../models/user.js");

const MONGO_URL = process.env.ATLASDB_URL || "mongodb://127.0.0.1:27017/wanderlust";

const INDORE_SAMPLE_LISTINGS = [
  {
    title: "Scholar's Haven Boys PG near Medi-Caps",
    description:
      "Walking distance from Medi-Caps University main gate in Pigdamber, Rau. Includes home-style tiffin meals, high-speed WiFi, study tables, and 24x7 power backup.",
    image: {
      url: "https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=800&q=80",
      filename: "indore_medicaps_pg_1",
    },
    price: 6500,
    location: "Pigdamber, Rau, Indore",
    country: "India",
    category: "Rooms",
    stayType: "PG",
    nearbyCollege: "Medi-Caps University",
    genderPreference: "Boys",
    amenities: ["WiFi", "Food / Mess", "Laundry", "24x7 Security"],
    geometry: { type: "Point", coordinates: [75.8055, 22.6224] },
  },
  {
    title: "Green Park Girls Hostel - Rau Circle",
    description:
      "Safe and well-ventilated girls hostel just 1.2 km from Medi-Caps University. CCTV monitored campus, nutritious meals, RO drinking water, and warden on site.",
    image: {
      url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
      filename: "indore_medicaps_hostel_2",
    },
    price: 7200,
    location: "Rau Circle, AB Road, Indore",
    country: "India",
    category: "Top Rated",
    stayType: "Hostel",
    nearbyCollege: "Medi-Caps University",
    genderPreference: "Girls",
    amenities: ["WiFi", "Food / Mess", "AC", "24x7 Security"],
    geometry: { type: "Point", coordinates: [75.8112, 22.6311] },
  },
  {
    title: "Furnished Single Room near Medi-Caps & Silicon City",
    description:
      "Independent semi-furnished private room with attached washroom, bed, wardrobe, and bike parking. Ideal for students wanting quiet study space near Rau.",
    image: {
      url: "https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=800&q=80",
      filename: "indore_medicaps_room_3",
    },
    price: 5500,
    location: "Silicon City, Rau, Indore",
    country: "India",
    category: "Rooms",
    stayType: "Room",
    nearbyCollege: "Medi-Caps University",
    genderPreference: "Any",
    amenities: ["WiFi", "Parking"],
    geometry: { type: "Point", coordinates: [75.8265, 22.6402] },
  },
  {
    title: "Simrol Campus View Student Residency",
    description:
      "Peaceful furnished rooms and shared PG accommodations near IIT Indore Simrol campus with shuttle access, fiber WiFi, and mess options.",
    image: {
      url: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80",
      filename: "indore_iiti_pg_4",
    },
    price: 6000,
    location: "Simrol, Khandwa Road, Indore",
    country: "India",
    category: "Top Rated",
    stayType: "PG",
    nearbyCollege: "IIT Indore",
    genderPreference: "Co-ed",
    amenities: ["WiFi", "Food / Mess", "Parking"],
    geometry: { type: "Point", coordinates: [75.9185, 22.5245] },
  },
  {
    title: "Bhawarkua Student Hub Hostel near DAVV",
    description:
      "Located in Indore's main student hub at Bhawarkua Square, 5 minutes from DAVV Takshashila Campus. Surrounded by libraries, coaching centers, and cafes.",
    image: {
      url: "https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=800&q=80",
      filename: "indore_davv_hostel_5",
    },
    price: 6800,
    location: "Bhawarkua Square, Indore",
    country: "India",
    category: "Iconic Cities",
    stayType: "Hostel",
    nearbyCollege: "DAVV (Takshashila Campus)",
    genderPreference: "Boys",
    amenities: ["WiFi", "Food / Mess", "Laundry", "24x7 Security"],
    geometry: { type: "Point", coordinates: [75.8675, 22.6926] },
  },
  {
    title: "Palasia Cozy 1RK Studio near SGSITS",
    description:
      "Bright 1RK studio room near Vallabh Nagar & Park Road, 800m from SGSITS Indore. Great connectivity to iBus and city markets.",
    image: {
      url: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
      filename: "indore_sgsits_room_6",
    },
    price: 8500,
    location: "Vallabh Nagar, Indore",
    country: "India",
    category: "Iconic Cities",
    stayType: "Flat / Apartment",
    nearbyCollege: "SGSITS Indore",
    genderPreference: "Any",
    amenities: ["WiFi", "AC", "Parking"],
    geometry: { type: "Point", coordinates: [75.8758, 22.7284] },
  },
  {
    title: "Manglia Bypass Comfort PG near Acropolis",
    description:
      "Clean, affordable PG accommodation just off Manglia Bypass near Acropolis Institute with 3-time meals, housekeeping, and laundry.",
    image: {
      url: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
      filename: "indore_acropolis_pg_7",
    },
    price: 5800,
    location: "Manglia, Indore",
    country: "India",
    category: "Rooms",
    stayType: "PG",
    nearbyCollege: "Acropolis Institute",
    genderPreference: "Co-ed",
    amenities: ["WiFi", "Food / Mess", "Laundry", "24x7 Security"],
    geometry: { type: "Point", coordinates: [75.9395, 22.8172] },
  },
  {
    title: "Mata Mandir Scholar PG near MANIT Bhopal",
    description:
      "Comfortable student PG 700m from MANIT Bhopal gate with fiber WiFi, nutritious meals, RO water, and study desks.",
    image: {
      url: "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80",
      filename: "bhopal_manit_pg_8",
    },
    price: 6200,
    location: "Mata Mandir, Bhopal",
    country: "India",
    category: "Top Rated",
    stayType: "PG",
    nearbyCollege: "MANIT Bhopal",
    genderPreference: "Boys",
    amenities: ["WiFi", "Food / Mess", "Laundry", "24x7 Security"],
    contactPhone: "+91 9826000001",
    geometry: { type: "Point", coordinates: [77.4105, 23.2185] },
  },
  {
    title: "Madhav Nagar Student Room near Vikram University",
    description:
      "Quiet independent room in Madhav Nagar, Ujjain — walking distance to Vikram University and Kothi Road.",
    image: {
      url: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
      filename: "ujjain_vikram_room_9",
    },
    price: 4500,
    location: "Madhav Nagar, Ujjain",
    country: "India",
    category: "Rooms",
    stayType: "Room",
    nearbyCollege: "Vikram University Ujjain",
    genderPreference: "Any",
    amenities: ["WiFi", "Parking"],
    contactPhone: "+91 9826000002",
    geometry: { type: "Point", coordinates: [75.7941, 23.1622] },
  },
  {
    title: "Shivajinagar Girls Hostel near COEP Pune",
    description:
      "Modern, secure girls hostel 5 minutes from COEP Technological University and Shivajinagar metro station.",
    image: {
      url: "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?auto=format&fit=crop&w=800&q=80",
      filename: "pune_coep_hostel_10",
    },
    price: 9500,
    location: "Shivajinagar, Pune",
    country: "India",
    category: "Iconic Cities",
    stayType: "Hostel",
    nearbyCollege: "COEP Technological University",
    genderPreference: "Girls",
    amenities: ["WiFi", "Food / Mess", "AC", "24x7 Security"],
    contactPhone: "+91 9826000003",
    geometry: { type: "Point", coordinates: [73.8542, 18.5275] },
  },
  {
    title: "Kamla Nagar Residency near DU North Campus",
    description:
      "Twin and single student rooms in Kamla Nagar right beside Delhi University North Campus with AC, WiFi, and home meals.",
    image: {
      url: "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80",
      filename: "delhi_du_pg_11",
    },
    price: 11500,
    location: "Kamla Nagar, Delhi",
    country: "India",
    category: "Top Rated",
    stayType: "PG",
    nearbyCollege: "Delhi University (North Campus)",
    genderPreference: "Co-ed",
    amenities: ["WiFi", "Food / Mess", "AC", "Laundry"],
    contactPhone: "+91 9826000004",
    geometry: { type: "Point", coordinates: [77.2065, 28.6815] },
  },
];

async function seedIndore() {
  await mongoose.connect(MONGO_URL);
  console.log("Connected to MongoDB for Indore student stays seed");

  const existingUser = await User.findOne({}).select("_id");
  let inserted = 0;

  for (const item of INDORE_SAMPLE_LISTINGS) {
    const exists = await Listing.findOne({ title: item.title }).select("_id");
    if (!exists) {
      await Listing.create({
        ...item,
        ...(existingUser ? { owner: existingUser._id } : {}),
      });
      inserted++;
    }
  }

  console.log(`Indore student stays seed complete. Added ${inserted} new listings (existing data preserved).`);
  await mongoose.connection.close();
}

seedIndore().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
