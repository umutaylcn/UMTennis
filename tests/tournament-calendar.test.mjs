import assert from "node:assert/strict";
import test from "node:test";
import { nextTournaments } from "../app/tournament-calendar.ts";

test("calendar rolls forward without splitting dates across timezones",()=>{
  const now=Date.parse("2027-01-04T22:00:00Z");
  const london=nextTournaments(now,"Europe/London");
  assert.equal(london.length,4);
  assert.deepEqual(london.map(event=>event.date),["2027-01-04","2027-01-04","2027-01-11","2027-01-11"]);
  assert.equal(nextTournaments(now,"Europe/Istanbul")[0].date,"2027-01-11");
  assert.deepEqual(nextTournaments(Date.parse("2027-12-01"),"UTC"),[]);
});
