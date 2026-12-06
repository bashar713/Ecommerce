import { createFileRoute } from "@tanstack/react-router";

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

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage
          .from("product-images")
          .download(rawPath);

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