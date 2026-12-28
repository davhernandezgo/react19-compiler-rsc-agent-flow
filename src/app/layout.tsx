import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "React 19 & RSC Autonomous Workflow Designer",
  description:
    "Interactive multi-agent DAG workflow designer powered by React 19 Compiler, Next.js 15 Server Components, Server Actions, @xyflow/react, and Clean Architecture.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#070b14] text-slate-100 selection:bg-sky-500/30">
        {children}
      </body>
    </html>
  );
}
