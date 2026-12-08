import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "개인 가계부 | Asset Manager",
  description: "미국 및 한국 계좌 자산 관리",
};

export default function RealLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}