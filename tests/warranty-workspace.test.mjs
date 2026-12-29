import test from "node:test";
import assert from "node:assert/strict";
import {
  answerText, checkSummary, flagged, hasCitation, needsTypeCheck, notListedHeading, formatDate, isExclusion, label, matches, matchingVehicle,
  inServiceDateError, normalizeDocument, possibleYears, reportFromApi, today,
} from "../src/lib/warranty.ts";

const model = { assetType: "truck", make: "Ridgeline", model: "RX500", year: 2019 };
const booklet = { ...model, years: "2019–2023", yearTo: 2023 };

test("the first sale is optional and cannot follow today or the owner's purchase", () => {
  assert.equal(inServiceDateError(null, "2024-05-20"), "");
  assert.equal(inServiceDateError("", "2024-05-20"), "");
  assert.equal(inServiceDateError(today(), today()), "");
  assert.equal(inServiceDateError("2024-02-29"), "");
  assert.equal(inServiceDateError("2025-02-29"), "Use a valid date in MM/DD/YYYY format.");
  assert.equal(inServiceDateError("2099-01-01", "2024-05-20"), "The in-service date cannot be in the future.");
  assert.equal(inServiceDateError("2024-05-21", "2024-05-20"),
    "The original in-service date must be on or before the date you bought it.");
});

test("transfer terms take precedence over the part on the deciding warranty only", () => {
  const plan = { documentId: "private", clause: { heading: "Pump", quote: "Pump assembly", page: 5 } };
  const checked = [plan, { documentId: "maker", clause: { heading: "Engine", quote: "Crankshaft", page: 2 } }];
  for (const [decision, heading, quote] of [
    ["NOT_COVERED", "Original owner only", "The original purchaser only."],
    ["POSSIBLY_COVERED", "Transfer to a later owner", "Register with the dealer."],
  ]) {
    const first = { coverage_id: "transfer", document_id: "maker", warranty_heading: heading, quote, page_number: 4, decision };
    const data = { boughtUsed: true, inServiceDate: "2023-03-04", purchaseDate: "2025-06-07", documentId: "maker" };
    const live = reportFromApi({ ...data, checkedWarranties: checked, clause_results: [first] });
    const saved = reportFromApi({ ...data, contextJson: { checked_warranties: checked },
      messages: [{ role: "assistant", evidenceJson: { clause_results: [first] } }] });
    assert.deepEqual(live.checkedWarranties, saved.checkedWarranties);
    assert.deepEqual(saved.checkedWarranties[0], plan);
    assert.equal(saved.primaryCoverageId, "transfer");
    assert.equal(saved.boughtUsed, true);
    assert.equal(saved.inServiceDate, "2023-03-04");
    assert.equal(saved.purchaseDate, "2025-06-07");
    const citation = saved.checkedWarranties[1].clause;
    assert.equal(citation.heading, heading);
    assert.equal(citation.quote, quote);
    assert.equal(citation.page, 4);
    assert.deepEqual(reportFromApi({ ...data, clause_results: [first] }).legacyClauses, [first]);
    const noPage = reportFromApi({ ...data, checkedWarranties: checked, clause_results: [{ ...first, page_number: null }] });
    assert.equal(noPage.checkedWarranties[1].clause.page, null);
  }
});

test("warranty ranges support interior years without borrowing a different unit's mileage", () => {
  const unit = { ...model, id: "first", year: 2021, currentMileage: 1500 };
  assert.equal(label(booklet), "Ridgeline RX500 2019–2023");
  assert.equal(label(model), "Ridgeline RX500 2019");
  assert(matches(booklet, "RX500 2021"));
  assert(!matches(booklet, "2024"));
  assert.equal(matchingVehicle({ vehicles: [unit] }, booklet), unit);
  assert.equal(matchingVehicle({ vehicles: [unit, { ...unit, id: "second" }] }, booklet), undefined);
  assert.deepEqual(possibleYears({ library: [booklet] }, unit), [2023, 2022, 2021, 2020, 2019]);
});

test("civil dates stay fixed while timestamps follow local time", () => {
  const before = process.env.TZ;
  try {
    for (const [zone, expected] of [["America/Los_Angeles", "May 19, 2023"], ["Asia/Kolkata", "May 20, 2023"]]) {
      process.env.TZ = zone;
      assert.equal(formatDate("2023-05-20"), "May 20, 2023");
      assert.equal(formatDate("2023-05-20T01:15:00Z"), expected);
    }
  } finally {
    if (before) process.env.TZ = before;
    else delete process.env.TZ;
  }
});

test("staff name takes precedence and older documents still have an uploader", () => {
  const doc = { uploadedBy: "12345678-aaaa-aaaa-aaaa-123456789abc" };
  assert.equal(normalizeDocument({ ...doc, uploaderName: "Sam Carter" }).uploadedBy, "Sam Carter");
  assert.equal(normalizeDocument(doc).uploadedBy, "Account · 12345678");
});

test("pending Regular uploads can be flagged by document text alone or a VIN", () => {
  const regular = { warrantyKind: "regular", vinDetected: false };
  assert.equal(flagged(regular), false);
  assert.equal(flagged({ ...regular, looksExtended: true }), true);
  assert.equal(flagged({ ...regular, vinDetected: true }), true);
  assert.equal(flagged({ warrantyKind: "extended", looksExtended: true }), false);
});

const exclusion = {
  document_id: "regular", coverage_id: "exclusion", coverage_type: "Exclusion",
  excluded: true, page_number: 5, quote: "Normal wear and tear.",
  warranty_heading: "Warranty exclusion", decision: "NOT_COVERED",
};

test("top-level exclusion replaces only its own document's citation", () => {
  const other = { documentId: "plan", title: "My private plan", clause: { page: 3, quote: "Plan terms" } };
  const report = reportFromApi({
    documentId: "regular",
    contextJson: { checked_warranties: [other, { documentId: "regular", clause: { page: 1, quote: "Old part" } }] },
    messages: [{ role: "assistant", evidenceJson: { clause_results: [exclusion] } }],
  });
  assert.deepEqual(report.checkedWarranties[0], other);
  assert.equal(report.checkedWarranties[1].clause.page, 5);
  assert.equal(report.checkedWarranties[1].clause.quote, exclusion.quote);
  assert.equal(report.legacyClauses.length, 0);
  assert(isExclusion(exclusion));
});

test("legacy exclusions do not reuse a coverage row's page or display both clauses", () => {
  const legacy = reportFromApi({ clause_results: [exclusion, { warranty_heading: "An unrelated part" }] });
  assert.deepEqual(legacy.legacyClauses, [exclusion]);
  const old = reportFromApi({
    documentId: "regular",
    checkedWarranties: [{
      documentId: "plan", decision: "NOT_COVERED",
      clause: { quote: "A different row", page: 6, explanation: 'Excluded by the warranty: "Ordinary wear"' },
    }],
  });
  assert.equal(old.checkedWarranties[0].clause.page, null);
  assert.equal(old.checkedWarranties[0].clause.quote, "Ordinary wear");
});

test("driver copy omits the staff footer and a quote already displayed as evidence", () => {
  const text = 'Wear is excluded.\n> "Normal wear and tear."\n_For warranty staff — coverage reference: T6_';
  assert.equal(answerText(text, false, exclusion.quote), "Wear is excluded.");
  assert.match(answerText(text, true, exclusion.quote), /coverage reference: T6/);
  assert.equal(answerText('Excluded by the warranty: "Normal wear and tear."', false, exclusion.quote), "");
});

test("a second pending copy is flagged without implying the VIN or type is wrong", () => {
  const doc = { documentId: "one", warrantyKind: "regular", alsoPending: [{ documentId: "two" }] };
  assert(flagged(doc));
  assert(!needsTypeCheck(doc));
  assert(!flagged({ ...doc, alsoPending: [] }));
});

test("the check order groups private plans and includes only available warranty types", () => {
  assert.equal(checkSummary(2, true), "We'll check your 2 Extended plans first, then the maker's warranty.");
  assert.equal(checkSummary(1, false), "We'll check your Extended plan.");
  assert.equal(checkSummary(0, true), "We'll check the maker's warranty.");
  assert.equal(checkSummary(0, false), "");
});

test("not_listed has the same heading and no stale quote or page on fresh and stored answers", () => {
  const checked = [{ documentId: "one", title: "Maker's warranty", decision: "NOT_COVERED", clause: { page: 1, quote: "Old part" } }];
  const clauses = [{ coverage_id: "not_listed", explanation: "This part isn't listed." }];
  const fresh = reportFromApi({ documentId: "one", checkedWarranties: checked, clause_results: clauses });
  const stored = reportFromApi({ documentId: "one", contextJson: { checked_warranties: checked },
    messages: [{ role: "assistant", evidenceJson: { clause_results: clauses } }] });
  assert.deepEqual(fresh.checkedWarranties, stored.checkedWarranties);
  const { heading, page, quote } = stored.checkedWarranties[0].clause;
  assert.equal(heading, notListedHeading);
  assert.equal(page, null);
  assert.equal(quote, null);
  assert.equal(fresh.checkedWarranties[0].title, "Maker's warranty");
});

test("PDF citations require both an actual quote and a page", () => {
  assert(!hasCitation("   ", 4));
  assert(!hasCitation("Quoted part", null));
  assert(!hasCitation("Quoted part", 0));
  assert(hasCitation("Quoted part", 1));
});

test("a skipped plan retains the other VIN explanation and the dealer verdict isn't repeated", () => {
  const skipped = [{ documentId: "plan", warrantyKind: "extended", reason: "other_vin" }];
  const result = reportFromApi({ contextJson: { skipped_warranties: skipped, skipped_note: "Different VIN" } });
  assert.deepEqual(result.skippedWarranties, skipped);
  assert.equal(result.skippedNote, "Different VIN");
  assert.equal(answerText("**Possibly Covered — Ask Your Dealer**\nBring the report.", false), "Bring the report.");
});
