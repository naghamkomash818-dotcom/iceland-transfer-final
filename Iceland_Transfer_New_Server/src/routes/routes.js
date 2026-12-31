const express = require("express");
const { getSupabase } = require("../lib/supabase");
const { normalizeName, getAllRoutePrices } = require("../lib/route-utils");

const router = express.Router();

// Return only origin/destination combinations with at least one bookable vehicle.
router.get("/options", async (req, res, next) => {
  try {
    const rows = await getAllRoutePrices(getSupabase());
    const unique = new Map();

    for (const row of rows) {
      const price = Number(row.price_eur);
      if (row.is_available !== true || !Number.isFinite(price) || price <= 0) continue;

      const origin = String(row.origin_name || "").trim();
      const destination = String(row.destination_name || "").trim();
      if (!origin || !destination) continue;

      const key = `${normalizeName(origin)}|${normalizeName(destination)}`;
      if (!unique.has(key)) unique.set(key, { origin, destination });
    }

    return res.json({
      routes: [...unique.values()].sort((a, b) =>
        a.origin.localeCompare(b.origin) || a.destination.localeCompare(b.destination)
      )
    });
  } catch (error) {
    next(error);
  }
});

// Fixed customer prices always come from Supabase/Excel, never from route estimates.
router.get("/price", async (req, res, next) => {
  try {
    const origin = String(req.query.origin || "").trim();
    const destination = String(req.query.destination || "").trim();

    if (!origin || !destination) {
      return res.status(400).json({ error: "origin and destination are required." });
    }

    const rows = await getAllRoutePrices(getSupabase());
    const originKey = normalizeName(origin);
    const destinationKey = normalizeName(destination);

    const vehicles = rows.filter(row =>
      normalizeName(row.origin_name) === originKey &&
      normalizeName(row.destination_name) === destinationKey
    );

    return res.json({ origin, destination, vehicles });
  } catch (error) {
    next(error);
  }
});

// Geoapify route estimate. It does not replace the fixed route price.
router.post("/estimate", async (req, res, next) => {
  try {
    const { originPlaceId, destinationPlaceId } = req.body || {};
    if (!originPlaceId || !destinationPlaceId) {
      return res.status(400).json({
        error: "originPlaceId and destinationPlaceId are required."
      });
    }

    const key = process.env.GEOAPIFY_API_KEY;
    if (!key) {
      const error = new Error("Geoapify is not configured.");
      error.status = 503;
      throw error;
    }

    async function getPlace(placeId) {
      const params = new URLSearchParams({ id: placeId, apiKey: key });
      const response = await fetch(`https://api.geoapify.com/v2/place-details?${params}`);
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const error = new Error(data.message || "Could not retrieve place details.");
        error.status = response.status;
        throw error;
      }

      const properties = data.features?.[0]?.properties;
      if (!properties ||
          !Number.isFinite(Number(properties.lat)) ||
          !Number.isFinite(Number(properties.lon))) {
        const error = new Error("Place coordinates were not found.");
        error.status = 404;
        throw error;
      }

      return {
        latitude: Number(properties.lat),
        longitude: Number(properties.lon)
      };
    }

    const [origin, destination] = await Promise.all([
      getPlace(originPlaceId),
      getPlace(destinationPlaceId)
    ]);

    const params = new URLSearchParams({
      waypoints: `${origin.latitude},${origin.longitude}|${destination.latitude},${destination.longitude}`,
      mode: "drive",
      type: "short",
      format: "json",
      apiKey: key
    });

    const response = await fetch(`https://api.geoapify.com/v1/routing?${params}`);
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(data.message || "Geoapify route request failed.");
      error.status = response.status;
      throw error;
    }

    const properties = data.features?.[0]?.properties;
    if (!properties) return res.status(404).json({ error: "No driving route was found." });

    return res.json({
      distanceMeters: properties.distance,
      duration: properties.time,
      encodedPolyline: null
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
