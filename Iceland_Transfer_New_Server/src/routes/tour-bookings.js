const express = require("express");
const crypto = require("crypto");
const { getSupabase } = require("../lib/supabase");

const router = express.Router();

// These are the published, pre-discount prices shown by data/tours.js.
// The server is authoritative: it never trusts a price sent by the browser.
const DAY_PRICES = {
  "golden-circle": { sedan: 600, suv: 700, minivan: 800, van: 900 },
  "south-coast": { sedan: 700, suv: 800, minivan: 900, van: 950 },
  "snaefellsnes": { sedan: 640, suv: 790, minivan: 790, van: 930 },
  "northern-lights": { sedan: 360, suv: 460, minivan: 460, van: 570 },
  "golden-blue-lagoon": { sedan: 680, suv: 750, minivan: 860, van: 960 },
  "south-glacier-lagoon": { sedan: 930, suv: 1040, minivan: 1130, van: 1250 },
  "2-day-south-glacier": { sedan: 2100, suv: 2300, minivan: 2750, van: 3200 },
  "3-day-golden-south": { sedan: 2570, suv: 2790, minivan: 3300, van: 3950 },
  "4-day-highlights": { sedan: 3430, suv: 3710, minivan: 4000, van: 4290 },
  "5-day-complete": { sedan: 4290, suv: 4640, minivan: 5000, van: 5360 }
};

const CAPS = { sedan: 3, electric: 3, suv: 4, minivan: 6, van: 8 };
const AIRPORT = { sedan: 105, electric: 110, suv: 115, minivan: 140, van: 145 };
const BLUE_LAGOON = { sedan: 105, electric: 115, suv: 115, minivan: 135, van: 140 };
const clean = value => String(value ?? "").trim();

function validDate(value) {
  const text = clean(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

function validTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(clean(value));
}

router.post("/", async (req, res, next) => {
  try {
    const body = req.body || {};
    const customer = body.customer && typeof body.customer === "object" && !Array.isArray(body.customer)
      ? body.customer
      : {};
    const type = clean(body.tourType);
    const id = clean(body.tourId);
    const vehicle = clean(body.vehicleType);

    const required = ["tourId", "tourName", "tourType", "startDate", "passengers", "vehicleType", "pickupAddress"];
    const missing = required.filter(key => body[key] === undefined || body[key] === null || body[key] === "");
    if (missing.length) {
      return res.status(400).json({ error: "Missing required fields.", missing });
    }

    if (!["day", "multi", "transfer", "custom"].includes(type)) {
      return res.status(400).json({ error: "Invalid booking type." });
    }
    if (!validDate(body.startDate)) {
      return res.status(400).json({ error: "A valid start date is required." });
    }
    if (body.startTime && body.startTime !== "To be confirmed" && !validTime(body.startTime)) {
      return res.status(400).json({ error: "A valid pickup time is required." });
    }

    const passengers = Number(body.passengers);
    if (!Number.isInteger(passengers) || passengers < 1 || passengers > 50) {
      return res.status(400).json({ error: "Passenger count is invalid." });
    }

    const childrenCount = Number(body.childrenCount || 0);
    const childAges = body.childAges === undefined ? [] : body.childAges;
    if (
      !Number.isInteger(childrenCount) || childrenCount < 0 || childrenCount > 8 ||
      !Array.isArray(childAges) || childAges.length !== childrenCount ||
      !childAges.every(age => Number.isInteger(Number(age)) && Number(age) >= 0 && Number(age) <= 17)
    ) {
      return res.status(400).json({ error: "Please provide a valid age for every child." });
    }

    if (!clean(customer.name) || !/^\S+@\S+\.\S+$/.test(clean(customer.email)) || !clean(customer.phone)) {
      return res.status(400).json({ error: "Valid customer name, email and phone are required." });
    }

    if (["day", "multi"].includes(type) && !clean(body.country)) {
      return res.status(400).json({ error: "Country of residence is required for tour bookings." });
    }

    let price = 0;
    if (type === "day" || type === "multi") {
      const row = DAY_PRICES[id];
      if (!row || row[vehicle] === undefined) {
        return res.status(400).json({ error: "Unknown tour or vehicle price." });
      }
      if (passengers + childrenCount > CAPS[vehicle]) {
        return res.status(400).json({ error: "The selected vehicle cannot accommodate this passenger count." });
      }
      price = row[vehicle];
    } else if (type === "transfer") {
      const priceTable = id === "blue-lagoon-transfer" ? BLUE_LAGOON : id === "airport-transfer" ? AIRPORT : null;
      if (!priceTable || priceTable[vehicle] === undefined) {
        return res.status(400).json({ error: "Invalid transfer type or vehicle." });
      }
      if (passengers > CAPS[vehicle]) {
        return res.status(400).json({ error: "The selected vehicle cannot accommodate this passenger count." });
      }
      const isReturn = body.tripType === "round-trip";
      if (body.tripType && !["one-way", "round-trip"].includes(body.tripType)) {
        return res.status(400).json({ error: "Invalid transfer trip type." });
      }
      // Airport transfers collect an exact return date/time. Blue Lagoon returns
      // are scheduled approximately three hours after drop-off, so no return
      // date/time fields are required for that product.
      if (isReturn && id === "airport-transfer") {
        if (!validDate(body.returnDate) || !validTime(body.returnTime)) {
          return res.status(400).json({ error: "A valid return date and time are required." });
        }
        const departure = new Date(`${body.startDate}T${body.startTime || "00:00"}:00`);
        const returning = new Date(`${body.returnDate}T${body.returnTime}:00`);
        if (returning <= departure) {
          return res.status(400).json({ error: "Return date and time must be after the pickup." });
        }
      }
      // Airport and Blue Lagoon return prices are exactly twice the one-way price.
      price = priceTable[vehicle] * (isReturn ? 2 : 1);
    } else {
      // Custom itinerary requests are quotations, not fixed-price bookings.
      price = 0;
    }

    const notesParts = [clean(body.notes)];
    if (type === "transfer") {
      if (body.returnDate) notesParts.push(`Return date: ${clean(body.returnDate)}`);
      if (body.returnTime) notesParts.push(`Return time: ${clean(body.returnTime)}`);
      if (body.returnAddress) notesParts.push(`Return address: ${clean(body.returnAddress)}`);
      if (body.returnFlight) notesParts.push(`Return flight: ${clean(body.returnFlight)}`);
    }

    const reference = `IT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const record = {
      booking_reference: reference,
      booking_type: type,
      tour_id: id,
      tour_name: clean(body.tourName),
      start_date: body.startDate,
      start_time: clean(body.startTime) || null,
      passengers,
      children_count: childrenCount,
      child_ages: childAges.map(Number),
      country_of_residence: clean(body.country) || null,
      flight_number: clean(body.flightNumber) || null,
      vehicle_type: vehicle,
      pickup_address: clean(body.pickupAddress),
      transfer_direction: clean(body.transferDirection) || null,
      trip_type: clean(body.tripType) || null,
      luggage: Number.isInteger(Number(body.luggage)) ? Number(body.luggage) : null,
      customer: {
        name: clean(customer.name),
        email: clean(customer.email),
        phone: clean(customer.phone)
      },
      notes: notesParts.filter(Boolean).join("\n") || null,
      total_price_eur: price,
      status: "request_received"
    };

    const { data, error } = await getSupabase().rpc("create_tour_booking_limited", {
      booking_data: record,
      max_per_day: 5
    });
    if (error) throw error;
    if (!data || data.error === "daily_limit") {
      return res.status(409).json({ error: "This date has reached the maximum of 5 bookings. Please choose another date." });
    }

    return res.status(201).json({ message: "Booking request received.", booking: data });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
