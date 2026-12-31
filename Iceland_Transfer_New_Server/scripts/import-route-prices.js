require("dotenv").config();

const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");
const { createClient } = require("@supabase/supabase-js");

function clean(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function parseDistance(description) {
  const match = String(description || "").match(/covers\s+([\d,.]+)\s*km/i);
  if (!match) return null;
  return Number(match[1].replace(/,/g, ""));
}

function parseDuration(description) {
  const text = String(description || "").toLowerCase();
  const hours = Number((text.match(/(\d+)\s*hours?/i) || [])[1] || 0);
  const minutes = Number((text.match(/(\d+)\s*minutes?/i) || [])[1] || 0);
  if (!hours && !minutes) return null;
  return hours * 60 + minutes;
}

function isUnavailable(value) {
  const text = clean(value).toLowerCase();
  return text === "__" || text === "unavailable" || text === "n/a";
}

async function main() {
  const workbookPath = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve(process.cwd(), "أسعار آيسلندا.xlsx");

  if (!fs.existsSync(workbookPath)) {
    throw new Error(`Excel file not found: ${workbookPath}`);
  }

  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY;

  if (!process.env.SUPABASE_URL || !supabaseKey) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.");
  }

  const workbook = XLSX.readFile(workbookPath, { cellDates: false });
  const rowsToImport = [];
  const vehicleColumns = [
    ["standard", 2],
    ["comfort", 3],
    ["suv", 4],
    ["van", 5]
  ];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: null,
      raw: true
    });

    const origin = clean(rows?.[0]?.[0] || sheetName);
    if (!origin) continue;

    // First three rows are the title, vehicle header and column labels.
    for (let i = 3; i < rows.length; i++) {
      const row = rows[i] || [];
      const destination = clean(row[0]);
      const description = clean(row[1]);
      if (!destination || !description) continue;

      const distanceKm = parseDistance(description);
      const durationMinutes = parseDuration(description);

      for (const [vehicleType, columnIndex] of vehicleColumns) {
        const rawPrice = row[columnIndex];
        if (rawPrice === null || rawPrice === undefined || clean(rawPrice) === "") continue;

        const unavailable = isUnavailable(rawPrice);
        const price = unavailable ? null : Number(rawPrice);

        if (!unavailable && (!Number.isFinite(price) || price < 0)) {
          console.warn(`Skipping invalid price: ${origin} -> ${destination} (${vehicleType})`);
          continue;
        }

        rowsToImport.push({
          origin_name: origin,
          destination_name: destination,
          distance_km: distanceKm,
          duration_minutes: durationMinutes,
          vehicle_type: vehicleType,
          price_eur: price,
          is_available: !unavailable,
          source_sheet: sheetName
        });
      }
    }
  }

  if (!rowsToImport.length) {
    throw new Error("No route prices were found in the workbook.");
  }

  const supabase = createClient(
    process.env.SUPABASE_URL,
    supabaseKey,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const batchSize = 250;
  let imported = 0;

  for (let i = 0; i < rowsToImport.length; i += batchSize) {
    const batch = rowsToImport.slice(i, i + batchSize);
    const { error } = await supabase
      .from("route_prices")
      .upsert(batch, {
        onConflict: "origin_name,destination_name,vehicle_type"
      });

    if (error) throw error;
    imported += batch.length;
    console.log(`Imported ${imported}/${rowsToImport.length} route-price records`);
  }

  console.log(
    `Finished. Imported ${imported} vehicle-price records from ${workbook.SheetNames.length} worksheets.`
  );
}

main().catch(error => {
  console.error("Price import failed:", error.message);
  process.exitCode = 1;
});
