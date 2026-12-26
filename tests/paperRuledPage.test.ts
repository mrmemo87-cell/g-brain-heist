import test from "node:test";
import assert from "node:assert/strict";
import { RULE, toNextLine } from "../src/pages/paper/useRuledPage";

test("the space under a sheet always brings the page back onto a ruled line", () => {
  assert.equal(toNextLine(320), 0);
  assert.equal(toNextLine(321), 31);
  assert.equal(toNextLine(351), 1);
  for (let h = 1; h < 400; h += 1) assert.equal((h + toNextLine(h)) % RULE, 0);
});
