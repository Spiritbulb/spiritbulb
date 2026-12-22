// app/go/reach/og/route.tsx
// The 1200x630 link-preview image for the bare /go/reach link. Rendered once at build.
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { bySlug } from "@/lib/products";

export const dynamic = "force-static";

export async function GET() {
  const reach = bySlug("reach");
  const logo = await readFile(join(process.cwd(), "public/reach.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px 96px",
          background: "#FCFCFF",
          borderTop: `24px solid ${reach.color}`,
        }}
      >
        {/* reach.png is 2145x742. ImageResponse (Satori) takes only a plain img. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={347} height={120} alt="" />
        <div style={{ marginTop: 56, fontSize: 64, fontWeight: 700, color: "#0C0D0E", lineHeight: 1.1 }}>
          {reach.heading}
        </div>
        <div style={{ marginTop: 28, fontSize: 32, color: "#4A4D55", lineHeight: 1.35 }}>
          {reach.tagline}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
