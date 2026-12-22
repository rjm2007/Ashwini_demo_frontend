"use client";
import { useWorkspace } from "./store";
import { Staff } from "./Staff";
import { Home } from "./Vehicles";
export function Dashboard() {
  return useWorkspace().staff ? <Staff /> : <Home />;
}
