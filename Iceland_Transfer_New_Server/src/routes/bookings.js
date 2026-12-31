const express = require("express");
const crypto = require("crypto");
const { getSupabase } = require("../lib/supabase");
const {
  normalizeName,
  normalizeVehicleType,
  getAllRoutePrices
} = require("../lib/route-utils");

const router = express.Router();

const SEAT_TYPES = new Set(["infant", "convertible", "booster"]);

// Clean text values.
function clean(value) {
  return String(value ?? "").trim();
}

// Escape HTML to protect email content.
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean(value))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

function validTime(value) {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(clean(value));
}

function validNumber(value, min = 0, max = 100) {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max;
}

// Send booking confirmation email using Resend.
async function sendBookingEmail(booking) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    console.error("Booking email not sent: Resend environment variables are missing.");
    return false;
  }

  const customer = booking.customer;

  const name = escapeHtml(customer.name);
  const reference = escapeHtml(booking.booking_reference);
  const pickupDate = escapeHtml(booking.pickup_date);
  const pickupTime = escapeHtml(booking.pickup_time);
  const pickupAddress = escapeHtml(booking.pickup_address);
  const dropoffAddress = escapeHtml(booking.dropoff_address);
  const vehicle = escapeHtml(booking.vehicle_type);
  const passengers = escapeHtml(booking.passengers);
  const price = escapeHtml(booking.total_price_eur);

  const returnDetails = booking.transfer_type === "return"
    ? `
      <p><strong>Return date:</strong> ${escapeHtml(booking.return_date)}</p>
      <p><strong>Return time:</strong> ${escapeHtml(booking.return_time)}</p>
    `
    : "";

  const text = `
ICELAND TRANSFER

Hello ${customer.name},

Your booking request has been received successfully.

Booking reference: ${booking.booking_reference}

Pickup date: ${booking.pickup_date}
Pickup time: ${booking.pickup_time}
Pickup location: ${booking.pickup_address}
Drop-off location: ${booking.dropoff_address}
Vehicle: ${booking.vehicle_type}
Passengers: ${booking.passengers}
${booking.transfer_type === "return"
    ? `Return date: ${booking.return_date}\nReturn time: ${booking.return_time}`
    : ""}
Total price: EUR ${booking.total_price_eur}

Thank you for choosing ICELAND TRANSFER.
YOUR JOURNEY, OUR DRIVE
  `.trim();

  const html = `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#293c2e;background:#f5f1e8;padding:30px;">
    <div style="background:#465b45;color:white;padding:25px;text-align:center;">
      <h1 style="margin:0;letter-spacing:2px;">ICELAND TRANSFER</h1>
      <p style="margin-bottom:0;">YOUR JOURNEY, OUR DRIVE</p>
    </div>

    <div style="background:#fffdf9;padding:25px;">
      <h2>Hello ${name},</h2>
      <p>Your booking request has been received successfully.</p>

      <div style="background:#f5f1e8;padding:15px;text-align:center;margin:20px 0;">
        <p style="margin:0;">Your booking reference</p>
        <h2 style="margin:8px 0;color:#465b45;">${reference}</h2>
      </div>

      <h3>Booking details</h3>

      <p><strong>Pickup date:</strong> ${pickupDate}</p>
      <p><strong>Pickup time:</strong> ${pickupTime}</p>
      <p><strong>Pickup location:</strong> ${pickupAddress}</p>
      <p><strong>Drop-off location:</strong> ${dropoffAddress}</p>
      <p><strong>Vehicle:</strong> ${vehicle}</p>
      <p><strong>Passengers:</strong> ${passengers}</p>

      ${returnDetails}

      <hr style="border:none;border-top:1px solid #ddd;margin:20px 0;">

      <p style="font-size:18px;">
        <strong>Total price: €${price}</strong>
      </p>

      <p>Thank you for choosing ICELAND TRANSFER.</p>
    </div>
  </div>
  `;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [customer.email],
        subject: `Booking Confirmation - ${booking.booking_reference}`,
        html,
        text
      })
    });

    const result = await response.json();

    if (!response.ok) {
      console.error("Resend email error:", result);
      return false;
    }

    console.log(
      `Booking confirmation email sent for ${booking.booking_reference}`
    );

    return true;

  } catch (error) {
    console.error("Booking email sending failed:", error.message);
    return false;
  }
}

router.post("/", async (req, res, next) => {
  try {
    const body = req.body || {};

    const required = [
      "pickupDate", "pickupTime", "pickupPlaceId", "pickupAddress",
      "dropoffPlaceId", "dropoffAddress", "transferType", "passengers",
      "vehicleType", "customer", "routeOrigin", "routeDestination"
    ];

    const missing = required.filter(key =>
      body[key] === undefined || body[key] === null || body[key] === ""
    );

    if (missing.length) {
      return res.status(400).json({
        error: "Missing required booking fields.",
        missing
      });
    }

    if (!["one_way", "return"].includes(body.transferType)) {
      return res.status(400).json({ error: "Invalid transfer type." });
    }

    if (!validDate(body.pickupDate) || !validTime(body.pickupTime)) {
      return res.status(400).json({ error: "Invalid pickup date or time." });
    }

    if (body.transferType === "return") {
      if (!validDate(body.returnDate) || !validTime(body.returnTime)) {
        return res.status(400).json({
          error: "Valid return date and time are required."
        });
      }

      const pickup = new Date(`${body.pickupDate}T${body.pickupTime}`);
      const returning = new Date(`${body.returnDate}T${body.returnTime}`);

      if (returning <= pickup) {
        return res.status(400).json({
          error: "The return date and time must be after pickup."
        });
      }
    }

    const passengers = Number(body.passengers);

    if (!validNumber(passengers, 1, 8)) {
      return res.status(400).json({
        error: "Passengers must be between 1 and 8."
      });
    }

    const largeSuitcases = Number(body.largeSuitcases ?? 0);
    const cabinBags = Number(body.cabinBags ?? 0);

    if (!validNumber(largeSuitcases) || !validNumber(cabinBags)) {
      return res.status(400).json({
        error: "Invalid luggage quantities."
      });
    }

    const customer = body.customer;

    if (
      !customer ||
      typeof customer !== "object" ||
      Array.isArray(customer) ||
      !clean(customer.name) ||
      !clean(customer.email) ||
      !clean(customer.phone)
    ) {
      return res.status(400).json({
        error: "Customer name, email and phone are required."
      });
    }

    const email = clean(customer.email);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        error: "A valid customer email is required."
      });
    }

    const childSeats = Array.isArray(body.childSeats)
      ? body.childSeats
      : [];

    let totalSeats = 0;

    for (const seat of childSeats) {
      if (!seat || !SEAT_TYPES.has(seat.type)) {
        return res.status(400).json({
          error: "Unknown child seat type."
        });
      }

      const quantity = Number(seat.quantity || 0);
      const ages = Array.isArray(seat.ages) ? seat.ages : [];

      if (!validNumber(quantity, 1, 3) || ages.length !== quantity) {
        return res.status(400).json({
          error: "Invalid child seat quantities or ages."
        });
      }

      if (!ages.every(age => validNumber(age, 0, 17))) {
        return res.status(400).json({
          error: "Invalid child age."
        });
      }

      totalSeats += quantity;
    }

    if (totalSeats > 3) {
      return res.status(400).json({
        error: "A maximum of 3 child seats can be requested."
      });
    }

    const db = getSupabase();
    const vehicleType = normalizeVehicleType(body.vehicleType);

    if (!vehicleType) {
      return res.status(400).json({
        error: "Invalid vehicle type."
      });
    }

    const { data: vehicle, error: vehicleError } = await db
      .from("vehicles")
      .select("vehicle_type, max_passengers, max_large_suitcases, max_cabin_bags, is_active")
      .eq("vehicle_type", vehicleType)
      .maybeSingle();

    if (vehicleError) throw vehicleError;

    if (!vehicle || vehicle.is_active !== true) {
      return res.status(400).json({
        error: "Selected vehicle is not available."
      });
    }

    const capacity = {
      passengers: Number(vehicle.max_passengers),
      largeSuitcases: Number(vehicle.max_large_suitcases),
      cabinBags: Number(vehicle.max_cabin_bags ?? 0)
    };

    if (
      passengers > capacity.passengers ||
      largeSuitcases > capacity.largeSuitcases ||
      cabinBags > capacity.cabinBags
    ) {
      return res.status(400).json({
        error: "The selected vehicle cannot accommodate the passengers or luggage.",
        vehicleCapacity: capacity
      });
    }

    const originKey = normalizeName(body.routeOrigin);
    const destinationKey = normalizeName(body.routeDestination);

    const routeRows = await getAllRoutePrices(db);

    const route = routeRows.find(item =>
      normalizeName(item.origin_name) === originKey &&
      normalizeName(item.destination_name) === destinationKey &&
      normalizeVehicleType(item.vehicle_type) === vehicleType
    );

    if (!route || route.is_available !== true) {
      return res.status(400).json({
        error: "This vehicle is not available for the selected route."
      });
    }

    const totalPrice = Number(route.price_eur);

    if (!Number.isFinite(totalPrice) || totalPrice <= 0) {
      return res.status(400).json({
        error: "A valid route price was not found."
      });
    }

    const reference =
      `ICT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

    const record = {
      booking_reference: reference,
      status: "received",
      pickup_date: body.pickupDate,
      pickup_time: body.pickupTime,
      pickup_place_id: clean(body.pickupPlaceId),
      pickup_address: clean(body.pickupAddress),
      dropoff_place_id: clean(body.dropoffPlaceId),
      dropoff_address: clean(body.dropoffAddress),
      transfer_type: body.transferType,
      return_date: body.transferType === "return"
        ? body.returnDate
        : null,
      return_time: body.transferType === "return"
        ? body.returnTime
        : null,
      passengers,
      vehicle_type: vehicleType,
      child_seats: childSeats,
      large_suitcases: largeSuitcases,
      cabin_bags: cabinBags,
      flight_number: clean(body.flightNumber) || null,
      customer: {
        name: clean(customer.name),
        email,
        phone: clean(customer.phone),
        country: clean(customer.country)
      },
      notes: clean(body.notes) || null,
      route_distance_meters: route.distance_km != null
        ? Math.round(Number(route.distance_km) * 1000)
        : null,
      route_duration_seconds: route.duration_minutes != null
        ? Number(route.duration_minutes) * 60
        : null,
      total_price_eur: totalPrice
    };

    // Save booking first.
    const { data, error } = await db
      .from("bookings")
      .insert(record)
      .select("booking_reference, status, created_at, total_price_eur")
      .single();

    if (error) throw error;

    // Send confirmation only after the booking is saved.
    const emailSent = await sendBookingEmail(record);

    return res.status(201).json({
      message: "Booking request received successfully.",
      booking: data,
      emailSent
    });

  } catch (error) {
    next(error);
  }
});

module.exports = router;