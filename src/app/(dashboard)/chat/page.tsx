import { BookOpen } from "lucide-react";

export default function ChatPage() {
  return (
    <section className="card m-6 flex flex-col items-center gap-4 p-12 text-center">
      <BookOpen size={28} className="text-[var(--accent)]" aria-hidden />
      <h1 className="text-xl font-semibold">Choose a warranty first</h1>
    </section>
  );
}
