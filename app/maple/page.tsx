import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "메이플스토리 가계부 | Asset Manager",
  description: "메이플스토리 메소 수익 및 지출 관리",
};

export default function MapleLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}