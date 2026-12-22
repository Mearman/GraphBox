import { describe, expect, it } from "vitest";

import type { TestEdge,TestGraph, TestNode } from "../generation/generators/types";
import {
	validateChordal,
	validateClawFree,
	validateCograph,
	validateComparability,
	validateInterval,
	validatePerfect,
	validatePermutation,
	validateSplit,
} from "./structural-class";

// Helper to create a minimal spec
const createSpec = (overrides: Record<string, any> = {}) => ({
	directionality: { kind: "undirected" as const },
	weighting: { kind: "unweighted" as const },
	cycles: { kind: "cycles_allowed" as const },
	connectivity: { kind: "unconstrained" as const },
	schema: { kind: "homogeneous" as const },
	edgeMultiplicity: { kind: "simple" as const },
	selfLoops: { kind: "disallowed" as const },
	density: { kind: "unconstrained" as const },
	completeness: { kind: "incomplete" as const },
	...overrides,
});

// Helper to create a test graph
const createGraph = (
	nodes: TestNode[],
	edges: TestEdge[],
	specOverrides: Record<string, any> = {}
): TestGraph => ({
	nodes,
	edges,
	spec: createSpec(specOverrides) as any,
});

// Helper to create nodes
const createNodes = (count: number, data?: Record<string, unknown>): TestNode[] =>
	Array.from({ length: count }, (_, index) => ({
		id: `n${index}`,
		data: data ? { ...data } : undefined,
	}));

// Helper to create edges
const createEdge = (source: string, target: string): TestEdge => ({
	source,
	target,
});

/** A member and a non-member of each class, both claiming the class. */
const CASES = [
	["Split", validateSplit, "split", "split", [3, [[0, 1], [1, 2], [2, 0]]], [4, [[0, 1], [1, 2], [2, 3], [3, 0]]]],
	["Cograph", validateCograph, "cograph", "cograph", [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], [4, [[0, 1], [1, 2], [2, 3]]]],
	["ClawFree", validateClawFree, "clawFree", "claw_free", [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], [4, [[0, 1], [0, 2], [0, 3]]]],
	["Chordal", validateChordal, "chordal", "chordal", [3, [[0, 1], [1, 2], [2, 0]]], [4, [[0, 1], [1, 2], [2, 3], [3, 0]]]],
	["Interval", validateInterval, "interval", "interval", [4, [[0, 1], [1, 2], [2, 3]]], [4, [[0, 1], [1, 2], [2, 3], [3, 0]]]],
	["Permutation", validatePermutation, "permutation", "permutation", [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], [5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]]],
	["Comparability", validateComparability, "comparability", "comparability", [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], [5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]]],
	["Perfect", validatePerfect, "perfect", "perfect", [4, [[0, 1], [1, 2], [2, 3], [3, 0]]], [5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]]],
] as const;

const specified = (key: string, kind: string, [count, edges]: readonly [number, ReadonlyArray<readonly [number, number]>]) =>
	createGraph(
		// Generator metadata claiming the class must not be believed
		createNodes(count, { [`${key}Class`]: kind, permutationValue: 0, interval: { start: 0, end: 1 }, topologicalOrder: 0, baseEdge: { source: "a", target: "b" } }),
		edges.map(([u, v]) => createEdge(`n${u}`, `n${v}`)),
		{ [key]: { kind } }
	);

describe.each(CASES)("validate%s", (_name, validate, key, kind, member, other) => {
	it("accepts a member", () => {
		expect(validate(specified(key, kind, member))).toMatchObject({ valid: true, actual: kind });
	});

	it("rejects a non-member whatever the metadata says", () => {
		expect(validate(specified(key, kind, other)).valid).toBe(false);
	});

	it("is valid when the property is not specified", () => {
		expect(validate(createGraph(createNodes(2), [])).valid).toBe(true);
	});
});
