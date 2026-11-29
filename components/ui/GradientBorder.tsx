import React from 'react';
import { cn as mergeTailwindClasses } from "@/lib/utils";

interface GradientBorderProps {
  children: React.ReactNode;
  className?: string;
  borderRadius?: string;
  animated?: boolean;
}

function GradientBorder({
  children,
  className = "",
  borderRadius = "rounded-2xl",
  animated = true
}: GradientBorderProps) {
  return (
    <>
      <div
        className={mergeTailwindClasses(`${borderRadius} ${className} ${animated ? 'animate-border' : ''}`, "[background:linear-gradient(45deg,_#080b11,_#172033)_padding-box,_conic-gradient(from_var(--border-angle),_#475569_80%,_#6366f1_86%,_#818cf8_90%,_#6366f1_94%,_#475569)_border-box] [background-clip:padding-box,_border-box] [border:2px_solid_transparent] [--border-angle:0deg]")}

      >
        {children}
      </div>

    </>
  );
}

export default GradientBorder;
