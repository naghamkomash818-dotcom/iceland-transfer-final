const ROUTE_PRICE_COLUMNS = `
  id,
  origin_name,
  destination_name,
  distance_km,
  duration_minutes,
  vehicle_type,
  price_eur,
  is_available
`;

function normalizeName(value) {
  return String(value ?? "")
    .trim()
    .replace(/[Ðð]/g, "d")
    .replace(/[Þþ]/g, "th")
    .replace(/[Ææ]/g, "ae")
    .replace(/[Øø]/g, "o")
    .replace(/[ß]/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function normalizeVehicleType(value) {
  const name = normalizeName(value).replace(/\s+/g, "");
  if (name.includes("standard")) return "standard";
  if (name.includes("comfort")) return "comfort";
  if (name.includes("suv")) return "suv";
  if (name.includes("van")) return "van";
  return "";
}

async function getAllRoutePrices(db) {
  const batchSize = 1000;
  const allRows = [];

  for (let from = 0; ; from += batchSize) {
    const { data, error } = await db
      .from("route_prices")
      .select(ROUTE_PRICE_COLUMNS)
      .order("id", { ascending: true })
      .range(from, from + batchSize - 1);

    if (error) throw error;
    const rows = data || [];
    allRows.push(...rows);
    if (rows.length < batchSize) break;
    if (from >= 49000) {
      throw new Error("The route price table exceeds the supported read limit.");
    }
  }

  return allRows;
}

module.exports = { normalizeName, normalizeVehicleType, getAllRoutePrices };
