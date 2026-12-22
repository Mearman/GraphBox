import { describe, expect, it } from "vitest";

import type { TestEdge,TestGraph, TestNode } from "../generation/generators/types";
import {
	validateArcTransitive,
	validateEdgeTransitive,
	validateLine,
	validateSelfComplementary,
	validateStronglyRegular,
	validateThreshold,
	validateVertexTransitive,
} from "./symmetry";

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

// Helper to create nodes with individual data
const createNodesWithData = (dataArray: Array<Record<string, unknown> | undefined>): TestNode[] =>
	dataArray.map((data, index) => ({
		id: `n${index}`,
		data,
	}));

// Helper to create edges
const createEdge = (source: string, target: string): TestEdge => ({
	source,
	target,
});

/** A member and a non-member of each class, both claiming the class. */
const CASES = [
	["Line", validateLine, "line", "line_graph", [3, [[0, 1], [1, 2], [2, 0]]], [4, [[0, 1], [0, 2], [0, 3]]]],
	["SelfComplementary", validateSelfComplementary, "selfComplementary", "self_complementary", [4, [[0, 1], [1, 2], [2, 3]]], [4, [[0, 1], [1, 2], [2, 3], [3, 0]]]],
	["Threshold", validateThreshold, "threshold", "threshold", [4, [[0, 1], [0, 2], [0, 3]]], [4, [[0, 1], [1, 2], [2, 3], [3, 0]]]],
	["StronglyRegular", validateStronglyRegular, "stronglyRegular", "strongly_regular", [5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]], [4, [[0, 1], [1, 2], [2, 3]]]],
	["VertexTransitive", validateVertexTransitive, "vertexTransitive", "vertex_transitive", [5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]], [4, [[0, 1], [1, 2], [2, 3]]]],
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

describe("validateEdgeTransitive", () => {
	it("returns valid when edge-transitive is not specified", () => {
		const nodes = createNodes(3);
		const edges = [createEdge("n0", "n1")];
		const graph = createGraph(nodes, edges);

		const result = validateEdgeTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.property).toBe("edgeTransitive");
		expect(result.expected).toBe("unconstrained");
	});

	it("returns valid for trivial graphs with less than 2 nodes", () => {
		const nodes = createNodes(1);
		const spec = createSpec({ edgeTransitive: { kind: "edge_transitive" } });
		const graph = createGraph(nodes, [], spec);

		const result = validateEdgeTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.actual).toBe("trivial");
	});

	it("validates edge-transitive with metadata", () => {
		const nodes = createNodesWithData([
			{ edgeTransitive: true },
			{ edgeTransitive: true },
			{ edgeTransitive: true },
		]);
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n1", "n2"),
			createEdge("n2", "n0"),
		];
		const spec = createSpec({ edgeTransitive: { kind: "edge_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateEdgeTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.actual).toBe("edge_transitive");
	});

	it("validates complete graph as edge-transitive (fallback)", () => {
		const nodes = createNodes(4);
		// Complete graph K4: 6 edges
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n0", "n2"),
			createEdge("n0", "n3"),
			createEdge("n1", "n2"),
			createEdge("n1", "n3"),
			createEdge("n2", "n3"),
		];
		const spec = createSpec({ edgeTransitive: { kind: "edge_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateEdgeTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.message).toContain("complete graph");
	});

	it("returns invalid for non-complete graph without metadata", () => {
		const nodes = createNodes(4);
		// Path graph: not edge-transitive without metadata
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n1", "n2"),
			createEdge("n2", "n3"),
		];
		const spec = createSpec({ edgeTransitive: { kind: "edge_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateEdgeTransitive(graph);

		expect(result.valid).toBe(false);
		expect(result.actual).toBe("unknown");
		expect(result.message).toContain("Cannot verify");
	});
});

describe("validateArcTransitive", () => {
	it("returns valid when arc-transitive is not specified", () => {
		const nodes = createNodes(3);
		const edges = [createEdge("n0", "n1")];
		const graph = createGraph(nodes, edges);

		const result = validateArcTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.property).toBe("arcTransitive");
		expect(result.expected).toBe("unconstrained");
	});

	it("returns valid for trivial graphs with less than 3 nodes", () => {
		const nodes = createNodes(2);
		const edges = [createEdge("n0", "n1")];
		const spec = createSpec({ arcTransitive: { kind: "arc_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateArcTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.actual).toBe("trivial");
	});

	it("validates arc-transitive with metadata", () => {
		const nodes = createNodesWithData([
			{ arcTransitive: true },
			{ arcTransitive: true },
			{ arcTransitive: true },
		]);
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n1", "n2"),
			createEdge("n2", "n0"),
		];
		const spec = createSpec({ arcTransitive: { kind: "arc_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateArcTransitive(graph);

		expect(result.valid).toBe(true);
		expect(result.actual).toBe("arc_transitive");
	});

	it("returns invalid when not all vertices have metadata", () => {
		const nodes = createNodesWithData([
			{ arcTransitive: true },
			{ arcTransitive: true },
			{ otherData: "something" },
		]);
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n1", "n2"),
			createEdge("n2", "n0"),
		];
		const spec = createSpec({ arcTransitive: { kind: "arc_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateArcTransitive(graph);

		expect(result.valid).toBe(false);
		expect(result.actual).toBe("incomplete_metadata");
	});

	it("returns invalid when graph is not regular (fallback check)", () => {
		const nodes = createNodes(4);
		// Path graph: not regular
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n1", "n2"),
			createEdge("n2", "n3"),
		];
		const spec = createSpec({ arcTransitive: { kind: "arc_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateArcTransitive(graph);

		expect(result.valid).toBe(false);
		expect(result.actual).toBe("irregular");
	});

	it("returns unknown for regular graph without metadata", () => {
		const nodes = createNodes(4);
		// 4-cycle: regular but we can't verify arc-transitivity
		const edges = [
			createEdge("n0", "n1"),
			createEdge("n1", "n2"),
			createEdge("n2", "n3"),
			createEdge("n3", "n0"),
		];
		const spec = createSpec({ arcTransitive: { kind: "arc_transitive" } });
		const graph = createGraph(nodes, edges, spec);

		const result = validateArcTransitive(graph);

		expect(result.valid).toBe(false);
		expect(result.actual).toBe("unknown");
		expect(result.message).toContain("regularity is necessary but not sufficient");
	});
});
