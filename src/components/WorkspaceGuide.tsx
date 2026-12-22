"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, CircleHelp, X } from "lucide-react";

type Role = "user" | "reviewer" | "admin";
type Guide = [string, string, string];

const practice = {
  user: ["Driver", "Check a truck against a warranty and find the clause that supports the result."],
  reviewer: ["Reviewer", "Compare a truck’s details with its warranty and decide whether to pass it on."],
  admin: ["Admin", "Check a reviewer’s work, certify the warranty and verify that drivers can use it."],
};

function guidance(route: string, detail: boolean, role: Role): Guide {
  const driver = role === "user";
  const admin = role === "admin";
  switch (route) {
    case "defects": return detail
      ? ["How do I check this answer?", "Open Details under the quote. Use View in PDF to compare the highlighted words with the surrounding conditions.", "A coverage check helps you read the warranty. The warranty provider decides whether to approve a repair claim."]
      : ["Which vehicle should I select?", "Choose New defect. Match the year, make and model, then check the last VIN digits if several warranties match.", "Describe the affected part and what happened. A purchase date and mileage help determine whether limits apply."];
    case "upload": return ["What happens after upload?", "Upload one complete, readable warranty PDF. A reviewer checks the vehicle details before an admin certifies the document.", "Already on file? Look for the vehicle under New defect. The vehicle appears after certification and processing."];
    case "documents": return driver
      ? ["Where are the fleet warranties?", "Documents lists your own uploads. You can use a certified fleet warranty by choosing its vehicle in a new defect.", "Open the result of your own report to see the quoted terms and the relevant page."]
      : ["What can I check here?", "Open a warranty to inspect its processing progress. Coverage becomes available after certification and processing.", "Ask Fixyee works inside a processed warranty. Confirm the answer against its cited page."];
    case "review": return admin
      ? ["Is the warranty ready to certify?", "Check the review history and vehicle details against the source. If the information is correct, certify the document.", "Watch the processing status before telling drivers the warranty is available."]
      : ["What should I verify?", "Compare the vehicle, year and warranty type with the original PDF. Correct any fields you can verify.", "Approve matching documents for admin certification. If the source is wrong or unreadable, reject it with a specific reason."];
    case "analytics": return ["What is waiting for a decision?", "Pending review counts files waiting for a reviewer. Awaiting certification counts files waiting for an admin.", "Use Review trends to check waiting times. Open the review queue to act on a document."];
    case "api-keys": return ["What changes when I save?", "Use Test to check a proposed value before saving. Check which services depend on it and whether a restart is needed.", "Removing a saved key may disable the provider if there is no server fallback."];
    default: return driver
      ? ["How do I check a repair?", "Start a new defect with the vehicle and problem. You can use an eligible truck even when someone else uploaded the warranty.", "If you can’t find it, check the vehicle lookup before uploading another copy."]
      : ["What needs attention?", "Open Review queue to see submissions that need a decision. Check the original PDF before acting.", admin
        ? "After certification, processing must finish before drivers can use the warranty."
        : "Your approval sends the warranty to an admin for final certification."];
  }
}

export default function WorkspaceGuide({ route, detail, role }: { route: string; detail: boolean; role?: Role }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  const current = role === "reviewer" || role === "admin" ? role : "user";
  const [label, lesson] = practice[current];
  const [question, answer, tip] = guidance(route, detail, current);
  return <>
    <button ref={trigger} type="button" aria-haspopup="dialog" className="icon-button guide-trigger" aria-label="Page help and tutorial"
      title="Page help and tutorial" onClick={() => setOpen(true)}><CircleHelp size={18}/></button>
    <dialog ref={dialog} aria-labelledby="guide-title" className="workspace-guide"
      onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}
      onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
      {open && <div>
        <header>{label} guide<button className="icon-button" aria-label="Close help" onClick={() => dialog.current?.close()}><X size={18}/></button></header>
        <h2 id="guide-title">{question}</h2>
        <p>{answer}</p><p>{tip}</p>
        <section>
          <h3>Try it with a sample truck</h3><p>{lesson} Practice opens in a separate tab with fictional records.</p>
          <a target="_blank" rel="noopener noreferrer" className="action" href={"/fixyee-guide.html#" + (current === "user" ? "driver" : current)}>
            Open {label.toLowerCase()} tutorial <ArrowUpRight size={16}/>
          </a>
        </section>
      </div>}
    </dialog>
  </>;
}
