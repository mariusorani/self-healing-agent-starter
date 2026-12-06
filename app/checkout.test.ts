import test from "node:test";
import assert from "node:assert/strict";
import { calculateTotal } from "./checkout.ts";

test("applies AI20 discount code", () => {
  assert.equal(calculateTotal(100, "ai20"), 80);
});
