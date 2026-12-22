"use client";
import { useEffect, useState } from "react";
import { useWorkspace } from "./store";

export function Greeting() {
  const { person } = useWorkspace();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const hour = now.getHours();
  const greeting =
    hour < 5 ? "Welcome back" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const first = person.name?.includes("@") ? "" : person.name?.trim().split(/\s+/)[0];
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  return (
    <div className="wa-greeting">
      <time dateTime={now.toLocaleDateString("sv-SE")}>{date}</time>
      <h1>
        {greeting}
        {first ? ", " + first : ""}
      </h1>
    </div>
  );
}
