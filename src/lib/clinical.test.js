import assert from "node:assert/strict";
import { test } from "node:test";
import { consultantMeta, visibleCases } from "./clinical.js";

test("only-my-cases filters broad-access users to their mapped consultant", () => {
  const cases = [
    { id: "1", consultant: "DR. A" },
    { id: "2", consultant: "Dr. B" },
  ];
  const user = { role: "admin", mapped_consultant_name: "Dr. A" };

  assert.deepEqual(visibleCases(cases, user), cases);
  assert.deepEqual(visibleCases(cases, user, true), [cases[0]]);
});

test("broad-access users without a mapping are not hidden by a stale preference", () => {
  const cases = [{ id: "1", consultant: "Dr. A" }];

  assert.deepEqual(visibleCases(cases, { role: "admin" }, true), cases);
});

test("consultant metadata applies saved AKB labels and colors", () => {
  assert.deepEqual(
    consultantMeta("DR. AKB CONSULTANT", {
      consultants: {
        "DR. AKB CONSULTANT": { display_name: "AKB", color: "#F97316" },
      },
    }),
    { name: "DR. AKB CONSULTANT", short: "AKB", color: "#F97316" },
  );
});
