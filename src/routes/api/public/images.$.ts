import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
};

export const Route = createFileRoute("/api/public/images/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const rawPath = (params._splat ?? "").replace(/^\/+/, "");
        if (!rawPath || rawPath.includes("..") || !/^[a-zA-Z0-9/_\-.]+$/.test(rawPath)) {
          return new Response("Not found", { status: 404 });
        }

        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) {
          return new Response("Not found", { status: 404 });
        }

        const storage = createClient(url, key, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const headers = new Headers(
                typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
              );
              if (init?.headers) {
                new Headers(init.headers).forEach((value, name) => headers.set(name, value));
              }
              if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
                headers.delete("Authorization");
              }
              headers.set("apikey", key);
              return fetch(input, { ...init, headers });
            },
          },
        });

        const { data, error } = await storage.storage.from("product-images").download(rawPath);

        if (error || !data) {
          return new Response("Not found", { status: 404 });
        }

        const ext = rawPath.split(".").pop()?.toLowerCase() ?? "";
        const contentType = data.type || MIME_BY_EXT[ext] || "application/octet-stream";
        const bytes = await data.arrayBuffer();

        return new Response(bytes, {
          status: 200,
          headers: {
            "content-type": contentType,
            "cache-control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});