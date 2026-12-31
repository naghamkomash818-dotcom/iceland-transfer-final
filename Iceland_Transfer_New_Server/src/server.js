require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { getSupabase } = require("./lib/supabase");

const placesRoutes = require("./routes/places");
const routeRoutes = require("./routes/routes");
const bookingRoutes = require("./routes/bookings");
const tourBookingRoutes = require("./routes/tour-bookings");

const app = express();
const PORT = Number(process.env.PORT || 3000);

function getAllowedOrigins() {
  const configured = String(process.env.CORS_ORIGIN || "").trim();
  if (!configured || configured === "*") return true;

  return configured.split(",").map(value => {
    const trimmed = value.trim();
    try {
      return new URL(trimmed).origin;
    } catch {
      return trimmed.replace(/\/+$/, "");
    }
  }).filter(Boolean);
}

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);

    const allowedOrigins = getAllowedOrigins();
    if (allowedOrigins === true || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    // Permit local Live Server origins only in non-production environments.
    try {
      const parsed = new URL(origin);
      if (
        process.env.NODE_ENV !== "production" &&
        ["localhost", "127.0.0.1"].includes(parsed.hostname)
      ) {
        return callback(null, true);
      }
    } catch {
      // Invalid origins are rejected below.
    }

    return callback(null, false);
  },
  credentials: false
}));
app.use(express.json({ limit: "100kb" }));
app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 100,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      error: "Too many requests. Please wait one minute and try again."
    });
  }
}));

// Process health: confirms that the API process is running.
app.get("/api/health", (req, res) => {
  const databaseConfigured = Boolean(
    process.env.SUPABASE_URL &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)
  );

  res.json({
    ok: true,
    service: "ICELAND TRANSFER API",
    version: "1.1.0",
    databaseConfigured,
    geoapifyConfigured: Boolean(process.env.GEOAPIFY_API_KEY),
    emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM),
    payment: "not included"
  });
});

// Database health: checks an actual Supabase request without exposing credentials.
app.get("/api/health/database", async (req, res) => {
  try {
    const { error } = await getSupabase()
      .from("route_prices")
      .select("id")
      .limit(1);

    if (error) throw error;

    return res.json({ ok: true, database: "connected" });
  } catch (error) {
    console.error("[DATABASE HEALTH]", error.message);
    return res.status(503).json({
      ok: false,
      database: "unavailable",
      error: process.env.NODE_ENV === "production"
        ? "Database connection failed. Check the server environment and Supabase project."
        : error.message
    });
  }
});


// Booking health: checks that both booking tables required by the active forms exist.
app.get("/api/health/bookings", async (req, res) => {
  try {
    const db = getSupabase();
    const [routeBookings, tourBookings] = await Promise.all([
      db.from("bookings").select("id").limit(1),
      db.from("tour_bookings").select("id").limit(1)
    ]);
    if (routeBookings.error) throw routeBookings.error;
    if (tourBookings.error) throw tourBookings.error;
    return res.json({
      ok: true,
      routeBookings: "ready",
      tourAndTransferBookings: "ready",
      emailConfigured: Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)
    });
  } catch (error) {
    console.error("[BOOKING HEALTH]", error.message);
    return res.status(503).json({
      ok: false,
      error: process.env.NODE_ENV === "production"
        ? "Booking database tables are unavailable. Check the Supabase migrations."
        : error.message
    });
  }
});

app.use("/api/places", placesRoutes);
app.use("/api/routes", routeRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/tour-bookings", tourBookingRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((error, req, res, next) => {
  console.error("[API ERROR]", error.message);
  const status = Number(error.status) || 500;

  res.status(status).json({
    error: status >= 500 && process.env.NODE_ENV === "production"
      ? "An unexpected server error occurred."
      : error.message
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`ICELAND TRANSFER API running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
    console.log("Payment module: intentionally excluded.");
  });
}

module.exports = app;
