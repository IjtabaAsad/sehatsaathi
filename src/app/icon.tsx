import { ImageResponse } from "next/og";

export const size = {
  width: 512,
  height: 512,
};

export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#28030F",
          borderRadius: 112,
        }}
      >
        <svg width="310" height="310" viewBox="0 0 36 36" fill="none">
          <path
            d="M18 18C18 11.5 13 6.5 9.2 9.2C6.5 11.2 11.5 18 18 18ZM18 18C24.5 18 29.5 13 26.8 9.2C24.8 6.5 18 11.5 18 18ZM18 18C18 24.5 23 29.5 26.8 26.8C29.5 24.8 24.5 18 18 18ZM18 18C11.5 18 6.5 23 9.2 26.8C11.2 29.5 18 24.5 18 18Z"
            stroke="#FBF582"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="18" r="2.6" fill="#FBF582" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
