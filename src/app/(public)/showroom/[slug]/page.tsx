import type { Metadata } from "next";
import { Showroom } from "@/components/showroom/Showroom";

export const metadata: Metadata = {
  title: "Private Showroom — Gpa The Luxury",
  description: "Explore the residence in an interactive Blueprint Neon showroom.",
};

type ShowroomPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function ShowroomPage({ params }: ShowroomPageProps) {
  const { slug } = await params;
  return <Showroom slug={slug} />;
}
