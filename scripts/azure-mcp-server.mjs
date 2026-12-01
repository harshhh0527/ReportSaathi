import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import fs from "node:fs";
import path from "node:path";

// Load AZURE_MAPS_KEY from .env if not already in process.env
function getAzureMapsKey() {
  if (process.env.AZURE_MAPS_KEY) return process.env.AZURE_MAPS_KEY.trim();
  try {
    const envPath = path.resolve(process.cwd(), ".env");
    const content = fs.readFileSync(envPath, "utf8");
    const match = content.match(/^AZURE_MAPS_KEY=(.+)$/m);
    if (match) return match[1].trim();
  } catch {
    // ignore
  }
  return "";
}

const server = new Server(
  { name: "azure-maps-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "azure_maps_geocode",
      description: "Geocode any worldwide address or city using Microsoft Azure Maps.",
      inputSchema: {
        type: "object",
        properties: {
          address: { type: "string", description: "Address, area, city, or postal code" },
        },
        required: ["address"],
      },
    },
    {
      name: "azure_maps_search_poi",
      description: "Search nearby hospitals, clinics, or specialist doctors using Azure Maps.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query (e.g., Ophthalmologist, hospital, clinic)" },
          lat: { type: "number", description: "Latitude" },
          lng: { type: "number", description: "Longitude" },
          radiusMeters: { type: "number", description: "Search radius in meters (default 3000)" },
        },
        required: ["query", "lat", "lng"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const azureKey = getAzureMapsKey();
  if (!azureKey) {
    return {
      isError: true,
      content: [{ type: "text", text: "AZURE_MAPS_KEY is not set in .env or environment." }],
    };
  }

  const { name, arguments: args } = request.params;

  if (name === "azure_maps_geocode") {
    const address = String(args?.address || "");
    const url = `https://atlas.microsoft.com/search/address/json?api-version=1.0&subscription-key=${encodeURIComponent(
      azureKey
    )}&query=${encodeURIComponent(address)}&limit=1`;
    const res = await fetch(url);
    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }

  if (name === "azure_maps_search_poi") {
    const query = String(args?.query || "hospital");
    const lat = Number(args?.lat);
    const lng = Number(args?.lng);
    const radius = Number(args?.radiusMeters || 3000);
    const url = `https://atlas.microsoft.com/search/poi/json?api-version=1.0&subscription-key=${encodeURIComponent(
      azureKey
    )}&query=${encodeURIComponent(query)}&lat=${lat}&lon=${lng}&radius=${radius}&limit=15`;
    const res = await fetch(url);
    const data = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }

  return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);
