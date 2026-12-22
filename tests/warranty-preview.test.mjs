// Run with Node 22.6+ using node --experimental-strip-types --test tests/warranty-preview.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  availability,
  checkDefect,
  coverage,
  eligibleDocuments,
  finishReading,
  initialStore,
  label,
  library,
  listDocuments,
  markPrivate,
  modelYears,
  pending,
  pins,
  possibleYears,
  rangeError,
  review,
  reviewConflict,
  sampleUploadFile,
  saveUpload,
  staffDocument,
  updateModelYears,
  upload,
  visibleReports,
} from "../src/mocks/regularExtended.ts";

const truck = { make: "Ridgeline", model: "RX500", assetType: "truck", year: 2021 };

test("one booklet appears for every covered year, retaining its range on every surface", () => {
  const db = initialStore();
  const vehicle = db.vehicles.find((v) => v.id === "ridgeline");
  const [row] = library(db, "user", { q: "RX500 2021" }).data;
  assert.equal(label(row), "Ridgeline RX500 2019–2023");
  assert.equal(label(vehicle), "Ridgeline RX500 2021");
  for (const year of [2018, 2019, 2021, 2023, 2024]) {
    const expected = year >= 2019 && year <= 2023;
    assert.equal(library(db, "user", { q: "rx500 " + year }).total, Number(expected));
    assert.equal(
      coverage(db, { ...vehicle, year }, "user").regular?.documentId,
      expected ? row.documentId : undefined,
    );
  }
  assert.equal(library(db, "user", { q: "RX500 2021", assetType: "trailer" }).total, 0);
  assert.deepEqual(possibleYears(db, vehicle), [2023, 2022, 2021, 2020, 2019]);
  assert.equal(coverage(db, { ...vehicle, year: undefined }, "user").regularStatus, "needs_year");
  for (const d of [
    pins(db, "user").find((d) => d.documentId === row.documentId),
    coverage(db, vehicle, "user").regular,
    availability(db, "user", vehicle).documents[0],
    eligibleDocuments(db, "user").find((g) => g.vehicles.some((d) => d.documentId === row.documentId)),
    staffDocument(db, row.documentId),
  ]) {
    assert.equal(d.yearTo, 2023);
    assert.equal(d.years, row.years);
  }
});

test("upload and review reject an overlapping endpoint and allow clearing the end year", () => {
  const db = initialStore();
  assert.equal(modelYears(2021, 2021).yearTo, null);
  for (const [year, end] of [
    [undefined, 2023],
    [2022, 2021],
    [1990, 2021],
  ]) {
    assert.ok(rangeError(year, end));
  }
  const request = { ...truck, file: sampleUploadFile(), warrantyKind: "regular", year: 2018 };
  const conflict = upload(db, "user", { ...request, yearTo: 2019 });
  assert.equal(conflict.code, "already_on_platform");
  assert.equal(conflict.existing.years, "2019–2023");
  assert.ok(upload(db, "user", request).documentId);
  const doc = staffDocument(db, "overlap");
  assert.equal(reviewConflict(db, doc).duplicateOf.documentId, conflict.existing.documentId);
  const changed = updateModelYears(doc, "admin", { year: 2025, yearTo: null });
  assert.equal(reviewConflict(db, changed), null);
  assert.equal(changed.yearTo, null);
  assert.equal(changed.years, "2025");
});

test("the PDF reader can expand a Regular booklet without changing the saved vehicle", () => {
  const db = initialStore();
  const request = { ...truck, make: "Sample", warrantyKind: "regular", file: sampleUploadFile() };
  const result = upload(db, "user", request);
  const saved = saveUpload(db, "user", request, result, "detected");
  assert.equal(saved.documents[0].years, "2021");
  const ready = finishReading(saved, result.documentId);
  assert.equal(ready.vehicles[0].year, 2021);
  assert.equal(coverage(ready, ready.vehicles[0], "user").regular.years, "2019–2023");
  assert.equal(pending(ready).find((d) => d.documentId === result.documentId).years, "2019–2023");
});

test("Extended uploads ignore ranges and stop a vehicle check on the first covered answer", () => {
  const db = initialStore();
  const request = {
    ...truck,
    vehicleId: "ridgeline",
    yearTo: 2015,
    warrantyKind: "extended",
    vin: db.vehicles.find((v) => v.id === "ridgeline").vin,
    file: sampleUploadFile(),
    purchaseDate: new Date().toISOString().slice(0, 10),
  };
  const result = upload(db, "user", request);
  const reading = saveUpload(db, "user", request, result);
  const body = {
    vehicleId: request.vehicleId,
    reportedDefect: "Power window motor failed",
    currentMileage: 45000,
  };
  const skipped = checkDefect(reading, "user", body);
  assert.equal(skipped.skippedWarranties[0].reason, "still_being_read");
  assert.deepEqual(
    skipped.checkedWarranties.map((w) => w.warrantyKind),
    ["regular"],
  );
  const ready = finishReading(reading, result.documentId);
  const doc = ready.documents[0];
  assert.equal(doc.yearTo, null);
  assert.equal(doc.reviewStatus, "private");
  assert.equal(review(doc, "certified", "admin"), doc);
  const report = checkDefect(ready, "user", body);
  assert.equal(report.primaryDecision, "COVERED");
  assert.equal(report.checkedWarranties.length, 1);
  assert.equal(report.checkedWarranties[0].reviewed, null);
  assert.equal(report.decidedBy, "extended");
  const excluded = checkDefect(ready, "user", { ...body, reportedDefect: "Brake pads are worn" });
  assert.deepEqual(
    excluded.checkedWarranties.map((w) => w.warrantyKind),
    ["extended", "regular"],
  );
});

test("a VIN flag converted to Extended vanishes from staff documents, review and defect links", () => {
  const db = initialStore();
  const response = markPrivate(db, "reviewer", "flag", { warrantyKind: "extended" }, (updated) => {
    db.documents = db.documents.map((d) => (d.documentId === updated.documentId ? updated : d));
  });
  assert.deepEqual(Object.keys(response).sort(), ["documentId", "message", "warrantyKind"]);
  assert.equal(staffDocument(db, "flag"), undefined);
  assert.ok(pending(db).every((d) => d.warrantyKind === "regular"));
  for (const role of ["reviewer", "admin"]) {
    assert.ok(
      listDocuments(db, role).every(
        (d) =>
          d.warrantyKind === "regular" || (d.processingStatus === "failed" && !d.vin && !d.originalFilename),
      ),
    );
    assert.ok(visibleReports(db, role).every((r) => r.documentId !== "flag"));
    assert.ok(
      eligibleDocuments(db, role).every((g) => g.vehicles.every((v) => v.warrantyKind === "regular")),
    );
  }
  assert.equal(listDocuments(db, "user").find((d) => d.documentId === "flag").reviewStatus, "private");
});
