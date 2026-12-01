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

const NOMINATIM_HEADERS = {
  "User-Agent": "ReportSaathi/1.0 (https://github.com/harshhh0527/ReportSaathi)",
};

async function nominatimGeocode(
  query: string,
  countryCode?: string
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const ccParam = countryCode ? `&countrycodes=${encodeURIComponent(countryCode.toLowerCase())}` : "";
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1${ccParam}&q=${encodeURIComponent(
    query
  )}`;
  const res = await fetch(url, { headers: NOMINATIM_HEADERS });
  if (!res.ok) return null;
  const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  if (!data || data.length === 0) return null;
  return {
    lat: parseFloat(data[0].lat),
    lng: parseFloat(data[0].lon),
    displayName: data[0].display_name,
  };
}

/**
 * Worldwide geocoder: tries country-biased full address -> global full address -> city/region fallback.
 */
async function geocodeWorldwide(
  address: string
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  const trimmed = address.trim();
  if (!trimmed) return null;

  // 1. Try global Nominatim search (no country restriction)
  const globalMatch = await nominatimGeocode(trimmed);
  if (globalMatch) return globalMatch;

  // 2. Try global Photon search (handles street + region names like "27 martingrove way, NE, alberta, canada")
  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&limit=1`,
      { headers: NOMINATIM_HEADERS }
    );
    if (photonRes.ok) {
      const pData = (await photonRes.json()) as {
        features?: {
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; street?: string; city?: string; state?: string; country?: string };
        }[];
      };
      const f = pData.features?.[0];
      if (f?.geometry?.coordinates) {
        const [lng, lat] = f.geometry.coordinates;
        const props = f.properties || {};
        const displayName = [props.name || props.street, props.city, props.state, props.country]
          .filter(Boolean)
          .join(", ");
        return { lat, lng, displayName: displayName || trimmed };
      }
    }
  } catch {
    // Continue to city fallback
  }

  // 3. Fallback to city/region
  if (trimmed.includes(",")) {
    const parts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
    const cityPart = parts[parts.length - 1];
    if (cityPart) {
      const cityGeo = await nominatimGeocode(cityPart);
      if (cityGeo) {
        try {
          const photonRes = await fetch(
            `https://photon.komoot.io/api/?q=${encodeURIComponent(trimmed)}&lat=${cityGeo.lat}&lon=${cityGeo.lng}&limit=1`,
            { headers: NOMINATIM_HEADERS }
          );
          if (photonRes.ok) {
            const pData = (await photonRes.json()) as {
              features?: {
                geometry?: { coordinates?: [number, number] };
                properties?: { name?: string; city?: string; state?: string; country?: string };
              }[];
            };
            const f = pData.features?.[0];
            if (f?.geometry?.coordinates) {
              const [lng, lat] = f.geometry.coordinates;
              if (haversineKm(cityGeo.lat, cityGeo.lng, lat, lng) <= 25) {
                const props = f.properties || {};
                const displayName = [props.name, props.city, props.state, props.country]
                  .filter(Boolean)
                  .join(", ");
                return { lat, lng, displayName: displayName || trimmed };
              }
            }
          }
        } catch {
          // Fall back to cityGeo
        }
        return cityGeo;
      }
    }
  }

  return null;
}

const SPECIALTY_KEYWORDS: Record<string, string[]> = {
  Cardiologist: ["cardio", "heart", "vascular", "escorts", "fortis"],
  Endocrinologist: ["endocrin", "diabet", "thyroid", "hormone"],
  Hematologist: ["hemato", "haemato", "blood", "oncology"],
  Nephrologist: ["nephro", "kidney", "renal", "dialysis"],
  "Hepatologist / Gastroenterologist": ["gastro", "liver", "hepato", "digestive"],
  Urologist: ["urolog", "kidney", "stone"],
  Ophthalmologist: ["eye", "ophthalm", "retina", "vision", "lasik", "netra"],
};

const IRRELEVANT_FACILITY_KEYWORDS = [
  "dental",
  "dentist",
  "orthodontic",
  "implant",
  "tooth",
  "teeth",
  "eye",
  "optical",
  "optician",
  "vision",
  "lasik",
  "veterinary",
  "vet ",
  "pet ",
  "animal",
  "cosmetic",
  "beauty",
  "salon",
  "hair",
  "laboratory",
  "diagnostic",
  "pathology",
  "scanning",
  "x-ray",
];

async function searchPhoton(
  query: string,
  lat: number,
  lng: number
): Promise<NearbyDoctorPlace[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    query
  )}&lat=${lat}&lon=${lng}&limit=30`;
  try {
    const res = await fetch(url, { headers: NOMINATIM_HEADERS });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      features?: {
        geometry?: { coordinates?: [number, number] };
        properties?: {
          osm_id?: number;
          name?: string;
          osm_key?: string;
          osm_value?: string;
          street?: string;
          city?: string;
          state?: string;
          country?: string;
          postcode?: string;
        };
      }[];
    };

    const results: NearbyDoctorPlace[] = [];
    for (const f of data.features || []) {
      const coords = f.geometry?.coordinates;
      const props = f.properties || {};
      if (!coords || !props.name) continue;

      const [pLng, pLat] = coords;
      const dist = haversineKm(lat, lng, pLat, pLng);
      if (dist > 3) continue; // Strictly within 3km of patient

      const key = (props.osm_key || "").toLowerCase();
      const val = (props.osm_value || "").toLowerCase();
      const isMedical =
        key === "healthcare" ||
        ["hospital", "clinic", "doctors"].includes(val);
      if (!isMedical) continue;

      const type: NearbyDoctorPlace["type"] = val.includes("hospital")
        ? "Hospital"
        : val.includes("clinic")
        ? "Clinic"
        : "Doctor";

      const addr = [props.street, props.city, props.state, props.postcode, props.country]
        .filter(Boolean)
        .join(", ");

      results.push({
        id: `photon-${props.osm_id || Math.random()}`,
        name: props.name,
        type,
        address: addr || "Nearby medical facility",
        phone: null,
        distanceKm: dist,
        lat: pLat,
        lng: pLng,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function searchOverpass3Km(lat: number, lng: number): Promise<NearbyDoctorPlace[]> {
  const query = `[out:json][timeout:8];(node["amenity"~"doctors|clinic|hospital"](around:3000,${lat},${lng});way["amenity"~"doctors|clinic|hospital"](around:3000,${lat},${lng});node["healthcare"~"doctor|clinic|hospital|centre"](around:3000,${lat},${lng}););out center 30;`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      elements?: {
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }[];
    };
    const results: NearbyDoctorPlace[] = [];
    for (const el of data.elements || []) {
      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      const tags = el.tags || {};
      const name = tags.name || tags["name:en"];
      if (!elLat || !elLng || !name) continue;
      const dist = haversineKm(lat, lng, elLat, elLng);
      if (dist > 3) continue;
      const amenity = (tags.amenity || tags.healthcare || "").toLowerCase();
      const type: NearbyDoctorPlace["type"] = amenity.includes("hospital")
        ? "Hospital"
        : amenity.includes("clinic")
        ? "Clinic"
        : "Doctor";
      const addr = [tags["addr:street"], tags["addr:suburb"] || tags["addr:city"], tags["addr:postcode"]]
        .filter(Boolean)
        .join(", ");
      results.push({
        id: `osm-${el.id}`,
        name,
        type,
        address: addr || "Nearby medical facility",
        phone: tags.phone || tags["contact:phone"] || null,
        distanceKm: dist,
        lat: elLat,
        lng: elLng,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${elLat},${elLng}`,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function geocodeWithAzureMaps(
  address: string,
  azureKey: string
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  try {
    const url = `https://atlas.microsoft.com/search/address/json?api-version=1.0&subscription-key=${encodeURIComponent(
      azureKey
    )}&query=${encodeURIComponent(address)}&limit=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: {
        position?: { lat: number; lon: number };
        address?: { freeformAddress?: string };
      }[];
    };
    const top = data.results?.[0];
    if (!top?.position) return null;
    return {
      lat: top.position.lat,
      lng: top.position.lon,
      displayName: top.address?.freeformAddress || address,
    };
  } catch {
    return null;
  }
}

async function searchAzureMapsPoi(
  query: string,
  lat: number,
  lng: number,
  azureKey: string
): Promise<NearbyDoctorPlace[]> {
  try {
    const url = `https://atlas.microsoft.com/search/poi/json?api-version=1.0&subscription-key=${encodeURIComponent(
      azureKey
    )}&query=${encodeURIComponent(query)}&lat=${lat}&lon=${lng}&radius=3000&limit=15`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: {
        id?: string;
        poi?: { name?: string; phone?: string; categories?: string[] };
        address?: { freeformAddress?: string };
        position?: { lat: number; lon: number };
        dist?: number;
      }[];
    };
    const results: NearbyDoctorPlace[] = [];
    for (const r of data.results || []) {
      const name = r.poi?.name;
      const pos = r.position;
      if (!name || !pos) continue;
      const distKm =
        typeof r.dist === "number"
          ? Math.round((r.dist / 1000) * 10) / 10
          : haversineKm(lat, lng, pos.lat, pos.lon);
      if (distKm > 3) continue;
      const cats = (r.poi?.categories || []).join(" ").toLowerCase();
      const type: NearbyDoctorPlace["type"] = cats.includes("hospital")
        ? "Hospital"
        : cats.includes("clinic")
        ? "Clinic"
        : "Doctor";
      results.push({
        id: `azure-${r.id || Math.random()}`,
        name,
        type,
        address: r.address?.freeformAddress || "Nearby medical facility",
        phone: r.poi?.phone || null,
        distanceKm: distKm,
        lat: pos.lat,
        lng: pos.lon,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pos.lat},${pos.lon}`,
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function geocodeWithGeoapify(
  address: string,
  geoapifyKey: string
): Promise<{ lat: number; lng: number; displayName: string } | null> {
  try {
    const url = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
      address
    )}&limit=1&apiKey=${encodeURIComponent(geoapifyKey)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as {
      features?: {
        geometry?: { coordinates?: [number, number] };
        properties?: { formatted?: string };
      }[];
    };
    const top = data.features?.[0];
    if (!top?.geometry?.coordinates) return null;
    const [lng, lat] = top.geometry.coordinates;
    return {
      lat,
      lng,
      displayName: top.properties?.formatted || address,
    };
  } catch {
    return null;
  }
}

async function searchGeoapifyHealthcare(
  lat: number,
  lng: number,
  geoapifyKey: string
): Promise<NearbyDoctorPlace[]> {
  try {
    const url = `https://api.geoapify.com/v2/places?categories=healthcare.hospital,healthcare.clinic_or_praxis&filter=circle:${lng},${lat},3000&bias=proximity:${lng},${lat}&limit=25&apiKey=${encodeURIComponent(
      geoapifyKey
    )}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      features?: {
        geometry?: { coordinates?: [number, number] };
        properties?: {
          place_id?: string;
          name?: string;
          categories?: string[];
          formatted?: string;
          address_line2?: string;
          distance?: number;
          contact?: { phone?: string };
        };
      }[];
    };
    const results: NearbyDoctorPlace[] = [];
    for (const f of data.features || []) {
      const props = f.properties || {};
      const coords = f.geometry?.coordinates;
      if (!props.name || !coords) continue;
      const [pLng, pLat] = coords;
      const distKm =
        typeof props.distance === "number"
          ? Math.round((props.distance / 1000) * 10) / 10
          : haversineKm(lat, lng, pLat, pLng);
      if (distKm > 3) continue;
      const cats = (props.categories || []).join(" ").toLowerCase();
      const type: NearbyDoctorPlace["type"] = cats.includes("hospital")
        ? "Hospital"
        : cats.includes("clinic")
        ? "Clinic"
        : "Doctor";
      results.push({
        id: `geoapify-${props.place_id || Math.random()}`,
        name: props.name,
        type,
        address: props.address_line2 || props.formatted || "Nearby medical facility",
        phone: props.contact?.phone || null,
        distanceKm: distKm,
        lat: pLat,
        lng: pLng,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${pLat},${pLng}`,
      });
    }
    return results;
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let { lat, lng } = body as {
      lat?: number;
      lng?: number;
      address?: string;
      specialty?: string;
      country?: string;
    };
    const { address, specialty = "Doctor", country } = body as {
      address?: string;
      specialty?: string;
      country?: string;
    };

    let resolvedLocation = address?.trim() || "";
    const azureKey = process.env.AZURE_MAPS_KEY?.trim();
    const geoapifyKey = process.env.GEOAPIFY_API_KEY?.trim();

    if ((typeof lat !== "number" || typeof lng !== "number") && resolvedLocation) {
      const geo =
        (geoapifyKey ? await geocodeWithGeoapify(resolvedLocation, geoapifyKey) : null) ||
        (azureKey ? await geocodeWithAzureMaps(resolvedLocation, azureKey) : null) ||
        (await geocodeWorldwide(resolvedLocation));
      if (!geo) {
        return NextResponse.json(
          {
            error: "LOCATION_NOT_FOUND",
            message: "Could not find that address or city. Please try a nearby city or postal code.",
          },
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

    const isEyeSpecialty = specialty.toLowerCase().includes("ophthalm");
    const specialtyQuery = isEyeSpecialty ? "eye" : specialty.split("/")[0].trim();
    const excludedKeywords = isEyeSpecialty
      ? IRRELEVANT_FACILITY_KEYWORDS.filter(
          (kw) => !["eye", "optical", "optician", "vision", "lasik"].includes(kw)
        )
      : IRRELEVANT_FACILITY_KEYWORDS;

    // Query Geoapify (if configured) + Azure Maps (if configured) + Overpass + Photon in parallel
    const [geoapifyPlaces, azureSpec, azureHosp, overpassPlaces, hospitals, clinics, medicals, specialtyPlaces] =
      await Promise.all([
        geoapifyKey ? searchGeoapifyHealthcare(lat, lng, geoapifyKey) : Promise.resolve([]),
        azureKey ? searchAzureMapsPoi(specialtyQuery, lat, lng, azureKey) : Promise.resolve([]),
        azureKey ? searchAzureMapsPoi("hospital clinic", lat, lng, azureKey) : Promise.resolve([]),
        searchOverpass3Km(lat, lng),
        searchPhoton("hospital", lat, lng),
        searchPhoton("clinic", lat, lng),
        searchPhoton("medical", lat, lng),
        searchPhoton(specialtyQuery, lat, lng),
      ]);

    const combined = [
      ...geoapifyPlaces,
      ...azureSpec,
      ...azureHosp,
      ...overpassPlaces,
      ...specialtyPlaces,
      ...hospitals,
      ...medicals,
      ...clinics,
    ];
    const specKeywords = SPECIALTY_KEYWORDS[specialty] || [];

    // Deduplicate by lowercase name, exclude unrelated specialties, and rank 3 tiers
    const seen = new Set<string>();
    const unique = combined.filter((p) => {
      const lower = p.name.toLowerCase().trim();
      if (seen.has(lower)) return false;
      seen.add(lower);

      // Exclude unrelated specialty clinics & labs
      if (excludedKeywords.some((kw) => lower.includes(kw))) {
        return false;
      }
      return true;
    });

    const getTier = (p: NearbyDoctorPlace): number => {
      const lower = p.name.toLowerCase();
      if (specKeywords.some((kw) => lower.includes(kw))) return 1; // Direct specialty match
      if (p.type === "Hospital" || lower.includes("hospital") || lower.includes("medical cent")) {
        return 2; // Multi-specialty hospital / medical center
      }
      return 3; // General clinic / doctor
    };

    const sorted = unique
      .sort((a, b) => {
        const tierDiff = getTier(a) - getTier(b);
        if (tierDiff !== 0) return tierDiff;
        return a.distanceKm - b.distanceKm;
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
