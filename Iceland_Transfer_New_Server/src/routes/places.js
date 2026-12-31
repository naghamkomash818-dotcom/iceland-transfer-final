const express = require("express");
const router = express.Router();

const regionCache = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000;

function geoapifyKey() {
  const key = process.env.GEOAPIFY_API_KEY;

  if (!key) {
    const error = new Error(
      "Geoapify is not configured. Add GEOAPIFY_API_KEY."
    );
    error.status = 503;
    throw error;
  }

  return key;
}

function clean(value) {
  return String(value || "").trim();
}

function normalizeRegion(region) {
  const value = clean(region);
  const normalized = value.toLowerCase();

  if (
    normalized.includes("keflavik") &&
    normalized.includes("airport")
  ) {
    return "Keflavik, Iceland";
  }

  if (normalized.endsWith(", iceland")) {
    return value;
  }

  return `${value}, Iceland`;
}

async function geoapifyRequest(url) {
  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      data.message || "Geoapify request failed."
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

/*
Resolve the selected route area to a Geoapify
administrative boundary.
*/
async function resolveRegionPlaceId(region) {
  const originalRegion = clean(region);

  if (!originalRegion) {
    const error = new Error("A route region is required.");
    error.status = 400;
    throw error;
  }

  const cacheKey = originalRegion.toLowerCase();

  const cached = regionCache.get(cacheKey);

  if (cached && Date.now() - cached.time < CACHE_TTL) {
    return cached.placeId;
  }

  const key = geoapifyKey();
  const searchText = normalizeRegion(originalRegion);

  const searchTypes = ["locality", "city"];

  for (const type of searchTypes) {
    const params = new URLSearchParams({
      text: searchText,
      type,
      format: "json",
      limit: "5",
      filter: "countrycode:is",
      lang: "en",
      apiKey: key
    });

    const data = await geoapifyRequest(
      `https://api.geoapify.com/v1/geocode/search?${params}`
    );

    const results = data.results || [];

    const match = results.find(place =>
      place.place_id &&
      (
        place.result_type === "city" ||
        place.result_type === "district" ||
        place.result_type === "county" ||
        place.result_type === "locality" ||
        place.result_type === "suburb" ||
        place.result_type === "state"
      )
    );

    if (match) {
      regionCache.set(cacheKey, {
        placeId: match.place_id,
        time: Date.now()
      });

      return match.place_id;
    }
  }

  const error = new Error(
    `Could not identify the selected area "${originalRegion}".`
  );

  error.status = 422;
  throw error;
}

/*
GET /api/places/autocomplete

Required:
input
region
*/
router.get("/autocomplete", async (req, res, next) => {
  try {
    const input = clean(req.query.input);
    const region = clean(req.query.region);

    if (input.length < 2) {
      return res.json({ suggestions: [] });
    }

    if (!region) {
      return res.status(400).json({
        error: "The selected route region is required."
      });
    }

    const placeId = await resolveRegionPlaceId(region);

    const params = new URLSearchParams({
      text: input,
      format: "json",
      limit: "10",
      filter: `countrycode:is|place:${placeId}`,
      lang: "en",
      apiKey: geoapifyKey()
    });

    const data = await geoapifyRequest(
      `https://api.geoapify.com/v1/geocode/autocomplete?${params}`
    );

    const suggestions = (data.results || []).map(place => ({
      placeId: place.place_id,
      text: place.formatted || "",
      mainText: place.address_line1 || place.name || "",
      secondaryText: place.address_line2 || "",
      address: place.formatted || "",
      location: {
        latitude: place.lat ?? null,
        longitude: place.lon ?? null
      }
    }));

    return res.json({
      region,
      suggestions
    });

  } catch (error) {
    next(error);
  }
});

/*
GET /api/places/:placeId
*/
router.get("/:placeId", async (req, res, next) => {
  try {
    const placeId = clean(req.params.placeId);

    if (!placeId) {
      return res.status(400).json({
        error: "A valid Geoapify place ID is required."
      });
    }

    const params = new URLSearchParams({
      id: placeId,
      apiKey: geoapifyKey()
    });

    const data = await geoapifyRequest(
      `https://api.geoapify.com/v2/place-details?${params}`
    );

    const place = data.features?.[0]?.properties;

    if (!place) {
      return res.status(404).json({
        error: "Place details not found."
      });
    }

    return res.json({
      placeId: place.place_id || placeId,
      name: place.name || place.address_line1 || "",
      address: place.formatted || "",
      location: {
        latitude: place.lat ?? null,
        longitude: place.lon ?? null
      }
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;