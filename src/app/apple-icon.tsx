import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default async function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #f97316 0%, #ea580c 100%)",
          borderRadius: 36,
        }}
      >
        {/* Cowboy emoji */}
        <div style={{ fontSize: 100 }}>🤠</div>
      </div>
    ),
    {
      ...size,
    },
  );
}
