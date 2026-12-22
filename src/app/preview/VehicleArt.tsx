import { useId } from "react";
import type { Model } from "@/mocks/regularExtended";

// Small side elevations keep trucks and trailers distinguishable at a glance.
export default function VehicleArt({ vehicle }: { vehicle: Model }) {
  const id = useId().replaceAll(":", "");
  const trailer = vehicle.assetType === "trailer";
  const paint = trailer ? "#98aab3" : "#647a8b";
  const steel = "url(#" + id + "s)",
    body = "url(#" + id + "b)";
  const wheels = trailer ? [32, 60] : [32, 61, 164];
  return (
    <svg aria-hidden="true" className="wa-rig" viewBox="0 0 208 96" fill="none">
      <defs>
        <linearGradient id={id + "s"} x2="0" y2="1">
          <stop stopColor="#f6f9fc" />
          <stop offset=".36" stopColor="#b8c6d2" />
          <stop offset=".65" stopColor="#738795" />
          <stop offset="1" stopColor="#cdd7dc" />
        </linearGradient>
        <linearGradient id={id + "b"} x2=".3" y2="1">
          <stop stopColor={paint} />
          <stop offset=".45" stopColor={paint} />
          <stop offset="1" stopColor="#162e45" />
        </linearGradient>
      </defs>
      <ellipse cx="104" cy="87" rx="99" ry="4" fill="#1d3354" opacity=".15" />
      <path d="M14 61h176v12H14z" fill="#253648" />
      {trailer ? (
        <g>
          <path d="M9 10h190v50H9z" stroke="#5f778e" strokeWidth="2" fill="#cfdae2" />
          <path d="M10 12h187v31L10 55Z" fill="#e9eff3" />
          {Array.from({ length: 19 }, (_, i) => (
            <path key={i} d={"M" + (15 + i * 10) + " 13v42"} stroke="#8497a6" opacity=".53" />
          ))}
          <path d="M10 57h188" stroke="#b7401d" strokeWidth="2" strokeDasharray="10 13" />
          <path d="M9 64h188v10H9z" fill="var(--bg-surface)" />
          <path d="M68 65h79l-11 12H74Z" fill={steel} />
          <path d="M161 62v20m-5 0h10M12 64v17" stroke="#334453" strokeWidth="3" />
          <path d="M194 13h9v27h-9z" fill={steel} />
        </g>
      ) : (
        <g>
          <path d="M19 57h53v5H19zM43 53h24v5H43z" fill="#465a70" />
          <path d="M74 62V10q38-5 55 20l15 15 40 7 6 12-2 10h-7q-3-18-17-18t-17 18h-18V60Z" fill={body} />
          <path d="M73 13q41-6 55 17H73Z" fill={paint} />
          <path d="M74 17q25-3 40 1M79 31v28m24-29v29h29V44" stroke="white" opacity=".4" />
          <path d="M106 32h18l9 12h-27zM128 32h3l11 13h-5z" fill="#102639" stroke="#c7d6df" />
          <path d="M108 34h13l-13 8Z" fill="#8fb6cf" />
          <path d="M82 35h14v8H82zM146 51h16v3h-16z" fill="#1e2c3b" />
          <path d="M72 51h62l12-3 35 5" stroke="#e4ecf2" opacity=".88" strokeWidth="1.6" />
          <path d="M109 47h6m19-4v-8h4v9" stroke="#192c42" strokeWidth="2" />
          <rect x="76" y="60" width="30" height="15" rx="4" fill={steel} stroke="#65778a" />
          <path d="M82 60v15m18-15v15m7-10h23m-23 6h23" stroke="#3e566d" strokeWidth="2" />
          <path d="M185 54h5v14h-5zm-3 14h12v6h-12zM71 22h4v37h-4Z" fill={steel} />
          <path d="M177 60h8v4h-5zM115 21h7v3h-7z" fill="#ffcb79" />
          <path d="M13 68q3-12 18-12h30q12 0 15 11" stroke="#465c72" strokeWidth="3" />
        </g>
      )}
      {wheels.map((x) => (
        <g key={x} transform={"translate(" + x + ",74)"}>
          <circle r="13.5" fill="#151f29" />
          <circle r="10.8" stroke="#37434f" />
          <circle r="8.4" fill={steel} />
          <circle r="5.3" stroke="#324454" strokeWidth="2.7" strokeDasharray="2 2" />
          <circle r="3" fill="#8897a7" stroke="#e4e9ed" />
        </g>
      ))}
    </svg>
  );
}
