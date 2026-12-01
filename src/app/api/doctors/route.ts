import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 30;

export interface NearbyDoctorPlace {
  id: string;
  name: string;
  type: "Doctor" | "Clinic" | "Hospital";
  address: string;
  phone: string | null;
  distanceKm: number;
  lat: number;
  lng: number;
  mapsUrl: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

async function geocodeAddress(
  address: string
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
    address
  )}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": "ReportSaathi/1.0 (https://github.com/harshhh0527/ReportSaathi)",
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!data || data.length === 0) return null;
  return {
    lat: parseFloat(data[0].lat),
    lng: parseFloat(data[0].lon),
    displayName: data[0].display_name,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let { lat, lng } = body as {
      lat?: number;
      lng?: number;
      address?: string;
      specialty?: string;
    };
    const { address, specialty = "Doctor" } = body as {
      address?: string;
      specialty?: string;
    };

    let resolvedLocation = address?.trim() || "";

    if ((typeof lat !== "number" || typeof lng !== "number") && resolvedLocation) {
      const geo = await geocodeAddress(resolvedLocation);
      if (!geo) {
        return NextResponse.json(
          { error: "LOCATION_NOT_FOUND", message: "Could not find that address or city. Please try a nearby city or pincode." },
          { status: 404 }
        );
      }
      lat = geo.lat;
      lng = geo.lng;
      resolvedLocation = geo.displayName;
    }

    if (typeof lat !== "number" || typeof lng !== "number") {
      return NextResponse.json(
        { error: "MISSING_LOCATION", message: "Please provide a location or use GPS." },
        { status: 400 }
      );
    }

    // Query OpenStreetMap Overpass API for real nearby doctors, clinics, and hospitals within 8km
    const radiusMeters = 8000;
    const overpassQuery = `
      [out:json][timeout:15];
      (
        node["amenity"~"doctors|clinic|hospital"](around:${radiusMeters},${lat},${lng});
        way["amenity"~"doctors|clinic|hospital"](around:${radiusMeters},${lat},${lng});
        node["healthcare"~"doctor|clinic|hospital"](around:${radiusMeters},${lat},${lng});
      );
      out center 25;
    `;

    const overpassRes = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(overpassQuery)}`,
    });

    const places: NearbyDoctorPlace[] = [];

    if (overpassRes.ok) {
      const overpassData = (await overpassRes.json()) as {
        elements?: {
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }[];
      };

      for (const el of overpassData.elements || []) {
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        const tags = el.tags || {};
        const name = tags.name || tags["name:en"];
        if (!elLat || !elLng || !name) continue;

        const amenity = tags.amenity || tags.healthcare || "";
        const type: NearbyDoctorPlace["type"] = amenity.includes("hospital")
          ? "Hospital"
          : amenity.includes("clinic")
          ? "Clinic"
          : "Doctor";

        const addrParts = [
          tags["addr:street"],
          tags["addr:suburb"] || tags["addr:city"],
          tags["addr:postcode"],
        ].filter(Boolean);

        places.push({
          id: String(el.id),
          name,
          type,
          address: addrParts.join(", ") || "Nearby medical facility",
          phone: tags.phone || tags["contact:phone"] || null,
          distanceKm: haversineKm(lat, lng, elLat, elLng),
          lat: elLat,
          lng: elLng,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${elLat},${elLng}`,
        });
      }
    }

    // Sort by distance ascending and deduplicate by name
    const seen = new Set<string>();
    const sorted = places
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .filter((p) => {
        const key = p.name.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 12);

    const googleMapsSearchUrl = `https://www.google.com/maps/search/${encodeURIComponent(
      `${specialty} near ${lat},${lng}`
    )}`;

    return NextResponse.json({
      lat,
      lng,
      resolvedLocation: resolvedLocation || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      specialty,
      places: sorted,
      googleMapsSearchUrl,
    });
  } catch (err) {
    console.error("Doctors lookup error:", err);
    return NextResponse.json(
      { error: "LOOKUP_FAILED", message: "Could not fetch nearby doctors." },
      { status: 500 }
    );
  }
}
