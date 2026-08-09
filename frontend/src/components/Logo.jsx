import React from "react";

export function Logo({ size = 36, light = false }) {
  const heart = "#8B5FBF";
  const house = light ? "#FFFFFF" : "#0F1F3D";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M32 12 L54 30 V54 H10 V30 Z" stroke={house} strokeWidth="4" strokeLinejoin="round" fill="none" />
      <path d="M32 40 c-5-6-11-2-11 3 c0 5 11 11 11 11 s11-6 11-11 c0-5-6-9-11-3z" fill={heart} />
    </svg>
  );
}

export function LogoMark({ light = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${light ? "bg-white/10" : "bg-primary"}`}>
        <span className="font-heading font-extrabold text-white text-lg">RH</span>
      </div>
      <div className="leading-tight">
        <div className={`font-heading font-bold text-[15px] ${light ? "text-white" : "text-navy"}`}>Rumah Hanania</div>
        <div className={`text-[11px] ${light ? "text-white/60" : "text-[#64748B]"}`}>Sistem Persuratan Digital</div>
      </div>
    </div>
  );
}
