import { describe, expect, it } from "vitest";
import {
 parseDefaultHoursInput,
 parsePlannedHoursInput,
 resolvePlanningHoursForForecast,
} from "../planning-hours-resolution";

describe("resolvePlanningHoursForForecast", () => {
 it("uses planned_hours when set", () => {
 expect(resolvePlanningHoursForForecast({ plannedHours: 3, typeDefaultHours: 8 })).toEqual({
 kind: "resolved",
 hours: 3,
 source: "planned_hours",
 });
 });
 it("falls back to type default", () => {
 expect(resolvePlanningHoursForForecast({ plannedHours: null, typeDefaultHours: 7.5 })).toEqual({
 kind: "resolved",
 hours: 7.5,
 source: "type_default_hours",
 });
 });
 it("returns uncovered when both missing", () => {
 expect(resolvePlanningHoursForForecast({ plannedHours: null, typeDefaultHours: null })).toEqual({
 kind: "uncovered",
 });
 });

 it("does not invent implicit 8h/day or other day heuristics (PLCA1 P4)", () => {
 expect(resolvePlanningHoursForForecast({ plannedHours: null, typeDefaultHours: null })).toEqual({
 kind: "uncovered",
 });
 expect(resolvePlanningHoursForForecast({ plannedHours: null, typeDefaultHours: undefined })).toEqual({
 kind: "uncovered",
 });
 });
});

describe("parsePlannedHoursInput", () => {
 it("accepts null and empty string as no override", () => {
 expect(parsePlannedHoursInput(null)).toBeNull();
 expect(parsePlannedHoursInput("")).toBeNull();
 });
 it("parses decimals", () => {
 expect(parsePlannedHoursInput("2,5")).toBe(2.5);
 expect(parsePlannedHoursInput(4)).toBe(4);
 });
 it("rejects negative", () => {
 expect(() => parsePlannedHoursInput(-1)).toThrow("planned_hours must be >= 0");
 });
});

describe("parseDefaultHoursInput", () => {
 it("mirrors planned hours rules", () => {
 expect(parseDefaultHoursInput(null)).toBeNull();
 expect(parseDefaultHoursInput(0)).toBe(0);
 });
});
