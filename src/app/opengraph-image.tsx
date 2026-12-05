import { ImageResponse } from "next/og";

export const alt = "Sunset Park - Online co-op puzzle platformer";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #f97316 0%, #ea580c 50%, #9a3412 100%)",
          fontFamily: "system-ui",
        }}
      >
        {/* Sunset backdrop */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: "40%",
            background: "linear-gradient(to top, #7c2d12 0%, #9a3412 50%, transparent 100%)",
          }}
        />

        {/* Title */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "40px",
            position: "relative",
            zIndex: 1,
          }}
        >
          <h1
            style={{
              fontSize: 120,
              fontWeight: "bold",
              color: "#ffd23f",
              textShadow: "4px 4px 0 #7c2d12",
              margin: 0,
              marginBottom: 20,
            }}
          >
            SUNSET PARK
          </h1>
          <p
            style={{
              fontSize: 42,
              color: "#fff",
              textShadow: "2px 2px 0 #7c2d12",
              margin: 0,
              marginBottom: 10,
            }}
          >
            Online Co-op Puzzle Platformer
          </p>
          <p
            style={{
              fontSize: 32,
              color: "#fde68a",
              textShadow: "1px 1px 0 #7c2d12",
              margin: 0,
            }}
          >
            2 to 8 Players • 65 Levels • Free to Play
          </p>
        </div>

        {/* Cowboys emoji representation */}
        <div
          style={{
            display: "flex",
            gap: 20,
            marginTop: 40,
            fontSize: 60,
            position: "relative",
            zIndex: 1,
          }}
        >
          <span>🤠</span>
          <span>🤠</span>
          <span>🤠</span>
          <span>🤠</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
