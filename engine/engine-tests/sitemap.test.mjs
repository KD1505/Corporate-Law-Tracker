import test from "node:test";
import assert from "node:assert/strict";
import {renderSitemap} from "../sitemap.mjs";
const home="https://www.corplawtracker.com/";
test("unchanged URL set is deterministic and contains no unverified lastmod",()=>{const a=renderSitemap([home,home+"india.html"]);assert.equal(a,renderSitemap([home,home+"india.html"]));assert(!a.includes("lastmod"));assert(a.includes("<loc>"+home+"india.html</loc>"));});
test("deduplicates while retaining order and escapes XML",()=>{const a=renderSitemap([home,home,home+"?a=1&b=2"]);assert.equal((a.match(/<loc>/g)||[]).length,2);assert(a.includes("?a=1&amp;b=2"));});
test("rejects external, noncanonical, fragment and malformed URLs",()=>{for(const bad of ["http://www.corplawtracker.com/","https://corplawtracker.com/","https://www.corplawtracker.com.evil/","https://www.corplawtracker.com/a#b","https://www.corplawtracker.com//a","https://www.corplawtracker.com/a b",null])assert.throws(()=>renderSitemap([bad]));});
test("removed URL is absent and re-added URL has no fabricated date",()=>{const p=home+"d/example.html";assert(!renderSitemap([home]).includes(p));assert(renderSitemap([home,p]).includes(p));assert(!renderSitemap([home,p]).includes("lastmod"));});
