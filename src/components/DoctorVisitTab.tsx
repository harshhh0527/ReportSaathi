"use client";

import React, { useState, useEffect, useCallback } from "react";
import type { ExtractedReport, GuidanceResult, SummaryResponse } from "@/lib/types";
import { recommendSpecialist } from "@/lib/specialist";
import type { NearbyDoctorPlace } from "@/app/api/doctors/route";
import {
  Stethoscope,
  MapPin,
  Navigation,
  Search,
  ExternalLink,
  Phone,
  Loader2,
  Building2,
} from "lucide-react";

interface DoctorVisitTabProps {
  report: ExtractedReport;
  guidance: GuidanceResult;
  country: string;
  languageCode?: string;
  uiLabels?: SummaryResponse["ui_labels"];
  patientAddress: string;
  onAddressChange: (addr: string) => void;
  patientCoords: { lat: number; lng: number } | null;
  onCoordsChange: (coords: { lat: number; lng: number } | null) => void;
}

export function DoctorVisitTab({
  report,
  guidance,
  country,
  languageCode = "en-IN",
  uiLabels,
  patientAddress,
  onAddressChange,
  patientCoords,
  onCoordsChange,
}: DoctorVisitTabProps) {
  const recommendation = recommendSpecialist(report, guidance);

  const [places, setPlaces] = useState<NearbyDoctorPlace[]>([]);
  const [resolvedLocation, setResolvedLocation] = useState<string>("");
  const [googleMapsSearchUrl, setGoogleMapsSearchUrl] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const searchNearbyDoctors = useCallback(
    async (coords?: { lat: number; lng: number } | null, addr?: string) => {
      const targetCoords = coords ?? patientCoords;
      const targetAddr = (addr ?? patientAddress).trim();

      if (!targetCoords && !targetAddr) {
        return;
      }

      setIsLoading(true);
      setError(null);
      setHasSearched(true);

      try {
        const res = await fetch("/api/doctors", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lat: targetCoords?.lat,
            lng: targetCoords?.lng,
            address: targetAddr || undefined,
            specialty: recommendation.primarySpecialty,
            country,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || "Could not find nearby doctors.");
        }

        setPlaces(data.places || []);
        setResolvedLocation(data.resolvedLocation || targetAddr);
        setGoogleMapsSearchUrl(data.googleMapsSearchUrl || "");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to look up nearby doctors.");
      } finally {
        setIsLoading(false);
      }
    },
    [patientCoords, patientAddress, recommendation.primarySpecialty]
  );

  // Auto-search on tab open if location was already provided before upload
  useEffect(() => {
    if (!hasSearched && (patientCoords || patientAddress.trim())) {
      searchNearbyDoctors(patientCoords, patientAddress);
    }
  }, [hasSearched, patientCoords, patientAddress, searchNearbyDoctors]);

  const handleUseGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is not supported by your browser. Please enter your city or pincode.");
      return;
    }

    setIsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        onCoordsChange(coords);
        onAddressChange("Current GPS Location");
        searchNearbyDoctors(coords, "");
      },
      () => {
        setIsLoading(false);
        setError("Location permission denied. Please type your city, area, or pincode instead.");
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-4">
      {/* Recommended Specialist Card */}
      <div className="rounded-2xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/30 p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                {uiLabels?.recommendedSpecialistTitle &&
                !languageCode.startsWith("en") &&
                uiLabels.recommendedSpecialistTitle.toLowerCase() !== "recommended specialist"
                  ? `${uiLabels.recommendedSpecialistTitle} (Recommended Specialist)`
                  : "Recommended Specialist"}
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {recommendation.primarySpecialty}
              </h3>
            </div>
          </div>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-800">
            Alternative: {recommendation.secondarySpecialty}
          </span>
        </div>
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {recommendation.reason}
        </p>
      </div>

      {/* Location / Address Search Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-sky-600" />
          <span>Enter your city, area, or pincode to find nearby doctors & clinics</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={patientAddress}
            onChange={(e) => {
              onAddressChange(e.target.value);
              onCoordsChange(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                searchNearbyDoctors(null, patientAddress);
              }
            }}
            placeholder="e.g., Andheri West Mumbai, 400053, or Delhi"
            className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
          <button
            type="button"
            onClick={handleUseGps}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shrink-0"
          >
            <Navigation className="w-3.5 h-3.5 text-sky-600" />
            <span>Use My Location</span>
          </button>
          <button
            type="button"
            onClick={() => searchNearbyDoctors(null, patientAddress)}
            disabled={isLoading || (!patientAddress.trim() && !patientCoords)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Find Nearby</span>
          </button>
        </div>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
        )}
      </div>

      {/* Results List */}
      {isLoading && (
        <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span>Searching nearby clinics, hospitals, and doctors...</span>
        </div>
      )}

      {!isLoading && hasSearched && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Showing nearest medical facilities for{" "}
              <strong className="text-slate-800 dark:text-slate-200">
                {resolvedLocation || patientAddress}
              </strong>
            </span>
            {googleMapsSearchUrl && (
              <a
                href={googleMapsSearchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
              >
                <span>Search {recommendation.primarySpecialty} on Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {places.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                No individual clinics were listed in OpenStreetMap for this exact spot. Use the Google Maps button above to view all nearby {recommendation.primarySpecialty}s.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {places.map((place) => (
                <div
                  key={place.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {place.name}
                      </h4>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 shrink-0">
                        {place.distanceKm} km
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <Building2 className="w-3 h-3" />
                      <span>{place.type}</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {place.address}
                    </p>
                    {place.phone && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Phone className="w-3 h-3 text-sky-600" />
                        <span>{place.phone}</span>
                      </p>
                    )}
                  </div>

                  <a
                    href={place.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                  >
                    <span>Directions</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
