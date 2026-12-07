import SoloGame from "@/components/SoloGame";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Play Solo - Sunset Park",
  description: "Try Sunset Park solo and learn the basics before inviting friends to play co-op.",
};

export default function SoloPage() {
  return <SoloGame />;
}
