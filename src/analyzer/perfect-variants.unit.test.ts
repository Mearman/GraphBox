/**
 * Unit tests for perfect variant graph class analyzers
 */

import { describe, expect, it } from "vitest";

import { computeModular, computePtolemaic, computeQuasiLine } from "./perfect-variants.js";
import type { AnalyzerGraph } from "./types.js";

/**
 * Helper to create a simple undirected graph
 * @param vertices
 * @param edges
 */
const makeGraph = (vertices: string[], edges: Array<[string, string]>): AnalyzerGraph => ({
	vertices: vertices.map(id => ({ id })),
	edges: edges.map(([source, target], index) => ({
		id: `e${index}`,
		endpoints: [source, target],
		directed: false,
	})),
});

describe("computeQuasiLine", () => {
	it("should classify empty graph as quasi-line", () => {
		const g = makeGraph([], []);
		expect(computeQuasiLine(g).kind).toBe("quasi_line");
	});

	it("should classify single vertex as quasi-line", () => {
		const g = makeGraph(["A"], []);
		expect(computeQuasiLine(g).kind).toBe("quasi_line");
	});

	it("should classify triangle as quasi-line", () => {
		const g = makeGraph(["A", "B", "C"], [
			["A", "B"],
			["B", "C"],
			["C", "A"],
		]);
		expect(computeQuasiLine(g).kind).toBe("quasi_line");
	});

	it("should classify path graph as quasi-line", () => {
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["B", "C"],
			["C", "D"],
		]);
		expect(computeQuasiLine(g).kind).toBe("quasi_line");
	});

	it("should detect a claw and classify as not quasi-line", () => {
		const g = makeGraph(["0", "1", "2", "3"], [["0", "1"], ["0", "2"], ["0", "3"]]);
		expect(computeQuasiLine(g).kind).toBe("not_quasi_line");
	});

	it("should classify line graph (triangle) as quasi-line", () => {
		const g = makeGraph(["A", "B", "C"], [
			["A", "B"],
			["B", "C"],
			["C", "A"],
		]);
		expect(computeQuasiLine(g).kind).toBe("quasi_line");
	});

	it("should classify small graphs (n < 5) as quasi-line", () => {
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["B", "C"],
			["C", "D"],
			["D", "A"],
		]);
		expect(computeQuasiLine(g).kind).toBe("quasi_line");
	});

	it("should return unconstrained for directed graphs", () => {
		const g: AnalyzerGraph = {
			vertices: [{ id: "A" }, { id: "B" }],
			edges: [{ id: "e0", endpoints: ["A", "B"], directed: true }],
		};
		expect(computeQuasiLine(g).kind).toBe("unconstrained");
	});
});

describe("computePtolemaic", () => {
	it("should classify empty graph as ptolemaic", () => {
		const g = makeGraph([], []);
		expect(computePtolemaic(g).kind).toBe("ptolemaic");
	});

	it("should classify single vertex as ptolemaic", () => {
		const g = makeGraph(["A"], []);
		expect(computePtolemaic(g).kind).toBe("ptolemaic");
	});

	it("should classify triangle as ptolemaic (chordal + distance-hereditary)", () => {
		const g = makeGraph(["A", "B", "C"], [
			["A", "B"],
			["B", "C"],
			["C", "A"],
		]);
		expect(computePtolemaic(g).kind).toBe("ptolemaic");
	});

	it("should classify tree as ptolemaic", () => {
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["B", "C"],
			["B", "D"],
		]);
		expect(computePtolemaic(g).kind).toBe("ptolemaic");
	});

	it("should detect 4-cycle as not ptolemaic (not chordal)", () => {
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["B", "C"],
			["C", "D"],
			["D", "A"],
		]);
		expect(computePtolemaic(g).kind).toBe("not_ptolemaic");
	});

	it("should detect 5-cycle as not ptolemaic (not chordal)", () => {
		const g = makeGraph(["A", "B", "C", "D", "E"], [
			["A", "B"],
			["B", "C"],
			["C", "D"],
			["D", "E"],
			["E", "A"],
		]);
		expect(computePtolemaic(g).kind).toBe("not_ptolemaic");
	});

	it("should classify complete graph as ptolemaic", () => {
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["A", "C"],
			["A", "D"],
			["B", "C"],
			["B", "D"],
			["C", "D"],
		]);
		expect(computePtolemaic(g).kind).toBe("ptolemaic");
	});

	it("should return unconstrained for directed graphs", () => {
		const g: AnalyzerGraph = {
			vertices: [{ id: "A" }, { id: "B" }],
			edges: [{ id: "e0", endpoints: ["A", "B"], directed: true }],
		};
		expect(computePtolemaic(g).kind).toBe("unconstrained");
	});
});

describe("computeModular", () => {
	it("should classify empty graph as modular", () => {
		const g = makeGraph([], []);
		expect(computeModular(g).kind).toBe("modular");
	});

	it("should classify single vertex as modular", () => {
		const g = makeGraph(["A"], []);
		expect(computeModular(g).kind).toBe("modular");
	});

	it("should detect triangle as not modular (all pairs are twins)", () => {
		const g = makeGraph(["A", "B", "C"], [
			["A", "B"],
			["B", "C"],
			["C", "A"],
		]);
		// In a complete graph, any two vertices have identical external neighborhoods
		// So they form non-trivial modules
		expect(computeModular(g).kind).toBe("not_modular");
	});

	it("should detect twins (identical neighborhoods) as not modular", () => {
		// Graph with twins: A and B both connect to C
		// External neighborhoods of A and B are identical
		const g = makeGraph(["A", "B", "C"], [
			["A", "C"],
			["B", "C"],
		]);
		expect(computeModular(g).kind).toBe("not_modular");
	});

	it("should classify path as modular", () => {
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["B", "C"],
			["C", "D"],
		]);
		expect(computeModular(g).kind).toBe("modular");
	});

	it("should detect non-trivial module in larger graph", () => {
		// Star graph: center C, leaves A, B, D, E
		// All leaves have identical neighborhoods (just C)
		const g = makeGraph(["A", "B", "C", "D", "E"], [
			["A", "C"],
			["B", "C"],
			["D", "C"],
			["E", "C"],
		]);
		expect(computeModular(g).kind).toBe("not_modular");
	});

	it("should decide large graphs exactly", () => {
		const names = Array.from({ length: 30 }, (_, index) => `v${index}`);
		const path = names.slice(1).map((name, index): [string, string] => [names[index], name]);
		expect(computeModular(makeGraph(names, path)).kind).toBe("modular");
		// A second leaf beside an end vertex makes the two leaves a module
		expect(computeModular(makeGraph([...names, "twin"], [...path, [names[1], "twin"]])).kind).toBe("not_modular");
	});

	it("should return unconstrained for directed graphs", () => {
		const g: AnalyzerGraph = {
			vertices: [{ id: "A" }, { id: "B" }],
			edges: [{ id: "e0", endpoints: ["A", "B"], directed: true }],
		};
		expect(computeModular(g).kind).toBe("unconstrained");
	});

	it("should handle disconnected graph", () => {
		// Two disconnected edges (4 isolated pairs)
		const g = makeGraph(["A", "B", "C", "D"], [
			["A", "B"],
			["C", "D"],
		]);

		// A-B are twins, C-D are twins
		expect(computeModular(g).kind).toBe("not_modular");
	});
});
