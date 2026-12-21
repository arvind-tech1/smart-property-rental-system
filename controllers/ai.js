const Listing = require("../models/listing.js");

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    DEFAULT_GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 450,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || "")
    .join("")
    .trim();

  return text || null;
}

function buildFallbackDescription({ title, location, country, category, price, stayType, nearbyCollege }) {
  const place = [location, country].filter(Boolean).join(", ") || "a scenic destination";
  const tag = stayType ? stayType.toLowerCase() : (category ? `${category.toLowerCase()} stay` : "stay");
  const collegeNote = nearbyCollege ? ` Conveniently located near ${nearbyCollege}, ideal for students and newcomers.` : "";
  const priceNote = price ? ` Available at ₹${Number(price).toLocaleString("en-IN")} per month.` : "";
  return `Experience ${title || "this welcoming property"} — a thoughtfully curated ${tag} located in ${place}.${collegeNote} Designed for comfort and convenience with reliable essentials nearby.${priceNote}`;
}

function fallbackRecommend(listings, query) {
  const q = query.toLowerCase();
  const budgetMatch = q.match(/(?:under|below|less than|max|<)\s*₹?\s*(\d+)/i);
  const maxBudget = budgetMatch ? Number(budgetMatch[1]) : null;

  const tokens = q
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !["under", "below", "with", "for", "stay", "place", "best", "find", "show", "near", "in"].includes(w));

  const scored = listings
    .filter((item) => (maxBudget != null && item.price != null ? item.price <= maxBudget : true))
    .map((item) => {
      const amenitiesText = Array.isArray(item.amenities) ? item.amenities.join(" ") : "";
      const haystack = `${item.title} ${item.description || ""} ${item.location || ""} ${item.country || ""} ${item.category || ""} ${item.stayType || ""} ${item.nearbyCollege || ""} ${item.genderPreference || ""} ${amenitiesText}`.toLowerCase();
      let score = 0;
      for (const t of tokens) {
        if (haystack.includes(t)) score += 1;
      }
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);

  const summary =
    scored.length > 0
      ? `Here are ${scored.length} matching stays based on your request:`
      : "No exact matches found for those filters. Try broadening your location or budget.";

  return { summary, listings: scored };
}

module.exports.generateDescription = async (req, res) => {
  const { title, location, country, category, price, stayType, nearbyCollege } = req.body || {};

  if (!title && !location) {
    return res.status(400).json({
      error: "Please enter at least a title or location first.",
    });
  }

  const prompt = [
    "Write a concise, inviting 2-3 sentence property listing description for a student/traveler stay finder app (no markdown, no bullet points, plain text only).",
    `Title: ${title || "N/A"}`,
    `Stay Type: ${stayType || "N/A"}`,
    `Nearby College: ${nearbyCollege || "N/A"}`,
    `Location: ${location || "N/A"}`,
    `Country: ${country || "N/A"}`,
    `Category: ${category || "General"}`,
    `Price (INR): ${price || "N/A"}`,
  ].join("\n");

  try {
    const aiText = await callGemini(prompt);
    if (aiText) {
      return res.json({ description: aiText, source: "gemini" });
    }
    return res.json({
      description: buildFallbackDescription({ title, location, country, category, price, stayType, nearbyCollege }),
      source: "template",
      note: "Set GEMINI_API_KEY in environment variables to enable live Gemini AI generation.",
    });
  } catch (err) {
    console.error("AI description error:", err.message);
    return res.json({
      description: buildFallbackDescription({ title, location, country, category, price, stayType, nearbyCollege }),
      source: "template",
      note: "AI service unavailable right now; generated a starter description instead.",
    });
  }
};

module.exports.recommendListings = async (req, res) => {
  const query = (req.body?.query || "").trim();
  if (!query) {
    return res.status(400).json({ error: "Please enter a search question or preference." });
  }

  const listings = await Listing.find({
    availability: { $ne: false },
    $or: [{ approvalStatus: "Approved" }, { approvalStatus: { $exists: false } }],
  })
    .select("title description location country price category stayType nearbyCollege genderPreference amenities")
    .limit(50)
    .lean();

  if (listings.length === 0) {
    return res.json({
      summary: "There are no listings in the database yet.",
      matches: [],
      source: "database",
    });
  }

  const fallback = fallbackRecommend(listings, query);

  if (!process.env.GEMINI_API_KEY) {
    return res.json({
      summary: fallback.summary,
      matches: fallback.listings.map((l) => ({
        _id: l._id,
        title: l.title,
        location: l.location,
        country: l.country,
        price: l.price,
        stayType: l.stayType,
        nearbyCollege: l.nearbyCollege,
      })),
      source: "keyword",
      note: "Set GEMINI_API_KEY to enable natural-language Gemini recommendations.",
    });
  }

  const catalog = listings.map((l) => ({
    id: String(l._id),
    title: l.title,
    location: l.location,
    country: l.country,
    price: l.price,
    category: l.category || "General",
    stayType: l.stayType || "Stay",
    nearbyCollege: l.nearbyCollege || "",
    genderPreference: l.genderPreference || "Any",
    amenities: l.amenities || [],
    description: (l.description || "").slice(0, 140),
  }));

  const prompt = [
    "You are Wanderlust AI, a helpful travel accommodation concierge.",
    `User query: "${query}"`,
    "Select up to 3 best matching listings ONLY from the JSON catalog below.",
    'Respond ONLY with valid JSON matching: {"summary":"short 1-2 sentence helpful recommendation","ids":["id1","id2"]}',
    `Catalog: ${JSON.stringify(catalog)}`,
  ].join("\n");

  try {
    const raw = await callGemini(prompt);
    const cleaned = (raw || "").replace(/```json|```/gi, "").trim();
    const parsed = JSON.parse(cleaned);
    const idSet = new Set(Array.isArray(parsed.ids) ? parsed.ids.map(String) : []);
    const matched = listings.filter((l) => idSet.has(String(l._id))).slice(0, 3);

    const finalMatches = matched.length > 0 ? matched : fallback.listings;
    return res.json({
      summary: parsed.summary || fallback.summary,
      matches: finalMatches.map((l) => ({
        _id: l._id,
        title: l.title,
        location: l.location,
        country: l.country,
        price: l.price,
      })),
      source: "gemini",
    });
  } catch (err) {
    console.error("AI recommendation error:", err.message);
    return res.json({
      summary: fallback.summary,
      matches: fallback.listings.map((l) => ({
        _id: l._id,
        title: l.title,
        location: l.location,
        country: l.country,
        price: l.price,
      })),
      source: "keyword",
    });
  }
};
