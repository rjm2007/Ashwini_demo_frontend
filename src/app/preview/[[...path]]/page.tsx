"use client";

import { useParams, usePathname } from "next/navigation";
import { Shell, PreviewLogin } from "../Shell";
import { usePreview } from "../store";
import { Home, Vehicles } from "../Vehicles";
import { Library, MyWarranties } from "../Documents";
import { Upload } from "../Upload";
import { Defects } from "../Defects";
import { Staff } from "../Staff";
import { Missing } from "../ui";

export default function Mockup() {
  const { path } = useParams<{ path: string[] }>();
  const pathname = usePathname();
  const { screen, staff, role } = usePreview();
  if (!path?.length) return <PreviewLogin />;
  if (path[0] === "sign-in") return <PreviewLogin form />;
  const valid =
    ["user", "admin", "reviewer"].includes(path[0]) &&
    path.length <= 4 &&
    (path.length !== 4 || (screen === "vehicles" && path[3] === "edit")) &&
    (!["upload", "home", "dashboard", "analytics", "api-keys"].includes(screen) || !path[2]) &&
    (screen !== "api-keys" || role === "admin") &&
    (!staff || !["vehicles", "warranties", "home"].includes(screen));
  const pages = {
    home: Home,
    vehicles: Vehicles,
    library: Library,
    warranties: MyWarranties,
    upload: Upload,
    defects: Defects,
  };
  const Page =
    valid &&
    (Object.hasOwn(pages, screen)
      ? pages[screen as keyof typeof pages]
      : staff && ["dashboard", "review", "documents", "support", "analytics", "api-keys"].includes(screen)
        ? Staff
        : null);
  return <Shell>{Page ? <Page key={pathname} /> : <Missing page />}</Shell>;
}
