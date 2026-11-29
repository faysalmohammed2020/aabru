"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn as mergeTailwindClasses } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="relative min-h-screen bg-background text-foreground overflow-hidden">
      {/* subtle grid bg */}
      <div
        className={mergeTailwindClasses("pointer-events-none absolute inset-0 opacity-25", "[background-image:linear-gradient(to_right,_hsl(var(--border))_1px,_transparent_1px),_linear-gradient(to_bottom,_hsl(var(--border))_1px,_transparent_1px)] [background-size:64px_64px]")}

      />

      {/* glow vignette */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl opacity-25 bg-primary" />
      </div>


      {/* center content */}
      <div className="relative z-10 min-h-screen flex items-center justify-center px-4">
        <div className="w-full max-w-2xl text-center">
          {/* 404 pixel look */}
          <div className="mx-auto inline-flex flex-col items-center">
            <div
              className={mergeTailwindClasses("select-none font-black leading-none text-[90px] sm:text-[120px] md:text-[150px] tracking-[0.08em]", "text-[hsl(var(--primary))] [text-shadow:0_0_12px_rgba(0,0,0,0.35),_0_0_18px_hsl(var(--primary)_/_0.55)] [font-family:ui-monospace,_SFMono-Regular,_Menlo,_Monaco,_Consolas,_\"Liberation_Mono\",_\"Courier_New\",_monospace]")}

            >
              404
            </div>

            <div className="mt-4 text-sm sm:text-base text-primary">
              Signal Lost... Searching for Home Base
            </div>

            <div className="mt-8">
              <Button
                asChild
                className="
                  btn-primary
                  h-11 px-10 rounded-md
                  shadow-sm hover:shadow-md
                  transition
                "
              >
                <Link href="/">Go to Home</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
