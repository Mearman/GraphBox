/**
 * Checks every graph-class predicate against a brute-force statement of the class's definition, on every graph up to seven vertices (one per isomorphism class) and on every small directed graph.
 *
 * The definitions here are deliberately exponential and share no code with the predicates.
 */

import { describe, expect, it } from "vitest";

import { SUBGRAPH_PATTERNS } from "../algorithms/extraction/forbidden-subgraphs";
import {
	computeATFree,
	computeBullFree,
	computeC5Free,
	computeDistanceHereditary,
	computeGemFree,
	computeHHFree,
	computeP5Free,
	computeWeaklyChordal
} from "./forbidden-subgraph";
import { computeCircularArc, computeProperCircularArc } from "./intersection";
import { computeModular, computePtolemaic, computeQuasiLine } from "./perfect-variants";
import {
	isBipartite,
	isChordal,
	isClawFree,
	isCograph,
	isComparability,
	isComplete,
	isCompleteBipartite,
	isCubic,
	isDAG,
	isEulerian,
	isForest,
	isGraphConnected,
	isHamiltonian,
	isInterval,
	isKRegular,
	isLineGraph,
	isPerfect,
	isPermutation,
	isPlanar,
	isRegular,
	isSelfComplementary,
	isSplit,
	isStar,
	isStronglyRegular,
	isThreshold,
	isTraceable,
	isTree,
	isVertexTransitive,
} from "./predicates";
import { computeProbeChordal, computeProbeInterval } from "./probe";
import { computeWeaklyChordal as computeStructuralWeaklyChordal } from "./structural";
import type { AnalyzerGraph } from "./types";

/** A simple graph on vertices 0..n-1 as neighbour bit masks. */
type Masks = readonly number[];

const range = (n: number): number[] => Array.from({ length: n }, (_, index) => index);
const bits = (mask: number): number[] => range(31).filter((index) => mask & (1 << index));
const adjacent = (g: Masks, u: number, v: number): boolean => (g[u] & (1 << v)) !== 0;
const edgesOf = (g: Masks): Array<[number, number]> =>
	range(g.length).flatMap((u) => bits(g[u]).filter((v) => v > u).map((v): [number, number] => [u, v]));
const fromEdges = (n: number, edges: ReadonlyArray<readonly [number, number]>): Masks => {
	const g = range(n).map(() => 0);
	for (const [u, v] of edges) {
		g[u] |= 1 << v;
		g[v] |= 1 << u;
	}
	return g;
};

const permutationCache = new Map<number, number[][]>();
const permutations = (n: number): number[][] => {
	let found = permutationCache.get(n);
	if (!found) {
		found = n === 0
			? [[]]
			: permutations(n - 1).flatMap((p) => range(n).map((at) => [...p.slice(0, at), n - 1, ...p.slice(at)]));
		permutationCache.set(n, found);
	}
	return found;
};

/**
 * Canonical key: the smallest adjacency bit string over all vertex orders that sort degrees.
 * @param g
 */
const canonical = (g: Masks): string => {
	const n = g.length;
	const degree = g.map((mask) => bits(mask).length);
	const wanted = [...degree].sort((a, b) => a - b);
	let best = "";
	for (const p of permutations(n)) {
		if (p.some((v, index) => degree[v] !== wanted[index])) continue;
		let key = "";
		for (let index = 1; index < n; index++) {
			for (let other = 0; other < index; other++) key += adjacent(g, p[index], p[other]) ? "1" : "0";
		}
		if (best === "" || key < best) best = key;
	}
	return `${n}:${best}`;
};

/**
 * Every graph on 1..max vertices, one per isomorphism class, by adding a vertex to each smaller one.
 * @param max
 */
const allGraphs = (max: number): Masks[] => {
	let level: Masks[] = [[0]];
	const all = [...level];
	for (let n = 2; n <= max; n++) {
		const next = new Map<string, Masks>();
		for (const g of level) {
			for (let joined = 0; joined < 1 << (n - 1); joined++) {
				const grown = [...g.map((mask, v) => (joined & (1 << v) ? mask | (1 << (n - 1)) : mask)), joined];
				next.set(canonical(grown), grown);
			}
		}
		level = [...next.values()];
		all.push(...level);
	}
	return all;
};

const toAnalyzer = (n: number, edges: ReadonlyArray<readonly [number, number]>, directed: boolean): AnalyzerGraph => ({
	vertices: range(n).map((v) => ({ id: `v${v}` })),
	edges: edges.map(([u, v], index) => ({ id: `e${index}`, endpoints: [`v${u}`, `v${v}`], directed })),
});

// ---------------------------------------------------------------------------
// Definitions
// ---------------------------------------------------------------------------

const degrees = (g: Masks): number[] => g.map((mask) => bits(mask).length);
const reach = (g: Masks, start: number, allowed: number): number => {
	let seen = 1 << start;
	let frontier = seen;
	while (frontier) {
		let next = 0;
		for (const v of bits(frontier)) next |= g[v];
		frontier = next & allowed & ~seen;
		seen |= frontier;
	}
	return seen;
};
const everything = (g: Masks): number => (1 << g.length) - 1;
const connected = (g: Masks): boolean => reach(g, 0, everything(g)) === everything(g);
/**
 * Acyclic: repeatedly deleting vertices of degree at most one empties the graph.
 * @param g
 */
const forest = (g: Masks): boolean => {
	let left = everything(g);
	for (;;) {
		const leaf = bits(left).find((v) => bits(g[v] & left).length <= 1);
		if (leaf === undefined) return left === 0;
		left &= ~(1 << leaf);
	}
};
const colourable = (g: Masks, colours: number, vertices = everything(g)): boolean => {
	const order = bits(vertices);
	const used: number[] = [];
	const place = (at: number): boolean =>
		at === order.length ||
		range(colours).some((colour) => {
			if (order.slice(0, at).some((u) => used[u] === colour && adjacent(g, u, order[at]))) return false;
			used[order[at]] = colour;
			return place(at + 1);
		});
	return place(0);
};
const clique = (g: Masks, set: number): boolean => bits(set).every((v) => (g[v] & set) === (set & ~(1 << v)));
const independent = (g: Masks, set: number): boolean => bits(set).every((v) => (g[v] & set) === 0);
const subsets = (g: Masks): number[] => range(1 << g.length);
/**
 * Degree sequence inside an induced subgraph, sorted.
 * @param g
 * @param set
 */
const shape = (g: Masks, set: number): string => bits(set).map((v) => bits(g[v] & set).length).sort().join("");
const hasInduced = (g: Masks, size: number, degreeShape: string): boolean =>
	subsets(g).some((set) => bits(set).length === size && shape(g, set) === degreeShape);
const chordal = (g: Masks): boolean =>
	!subsets(g).some(
		(set) => bits(set).length >= 4 && bits(set).every((v) => bits(g[v] & set).length === 2) && reach(g, bits(set)[0], set) === set,
	);
/**
 * Olariu: some vertex order has, for all u < v < w, uw an edge only if uv is.
 * @param g
 */
const interval = (g: Masks): boolean =>
	permutations(g.length).some((p) =>
		p.every((u, i) => p.every((w, k) => k <= i + 1 || !adjacent(g, u, w) || p.slice(i + 1, k).every((v) => adjacent(g, u, v)))),
	);
const comparability = (g: Masks): boolean => {
	const edges = edgesOf(g);
	const out = range(g.length).map(() => 0);
	/**
	 * No directed path u -> v -> w among the oriented edges may lack u -> w, unless uw is still to be oriented.
	 * @param oriented
	 */
	const consistent = (oriented: number): boolean => {
		const pending = new Set(edges.slice(oriented).map(([a, b]) => `${a},${b}`));
		return range(g.length).every((u) =>
			bits(out[u]).every((v) =>
				bits(out[v]).every(
					(w) => (out[u] & (1 << w)) !== 0 || (adjacent(g, u, w) && pending.has(u < w ? `${u},${w}` : `${w},${u}`)),
				),
			),
		);
	};
	const orient = (at: number): boolean => {
		if (at === edges.length) return true;
		const [a, b] = edges[at];
		return [[a, b], [b, a]].some(([from, to]) => {
			out[from] |= 1 << to;
			const found = consistent(at + 1) && orient(at + 1);
			out[from] &= ~(1 << to);
			return found;
		});
	};
	return orient(0);
};
/** The inversion graphs of all permutations, as canonical keys. */
const inversionKeys = new Map<number, Set<string>>();
const permutationGraph = (g: Masks): boolean => {
	const n = g.length;
	let keys = inversionKeys.get(n);
	if (!keys) {
		keys = new Set(
			permutations(n).map((p) =>
				canonical(fromEdges(n, range(n).flatMap((i) => range(n).filter((j) => i < j && p[i] > p[j]).map((j): [number, number] => [i, j])))),
			),
		);
		inversionKeys.set(n, keys);
	}
	return keys.has(canonical(g));
};
/** Wagner: no K5 or K3,3 minor. */
const planarCache = new Map<string, boolean>();
const planar = (g: Masks): boolean => {
	if (g.length < 5) return true;
	const key = canonical(g);
	const cached = planarCache.get(key);
	if (cached !== undefined) return cached;
	const k5 = subsets(g).some((set) => bits(set).length === 5 && clique(g, set));
	const k33 = subsets(g).some(
		(left) =>
			bits(left).length === 3 &&
			subsets(g).some((right) => bits(right).length === 3 && !(left & right) && bits(left).every((v) => (g[v] & right) === right)),
	);
	const contracted = (): boolean =>
		edgesOf(g).every(([u, v]) => {
			const merged = edgesOf(g)
				.map(([a, b]) => [a === v ? u : a, b === v ? u : b])
				.filter(([a, b]) => a !== b)
				.map(([a, b]): [number, number] => [a > v ? a - 1 : a, b > v ? b - 1 : b]);
			return planar(fromEdges(g.length - 1, merged));
		});
	const result = !k5 && !k33 && contracted();
	planarCache.set(key, result);
	return result;
};
/**
 * A closed walk using every edge exactly once.
 * @param g
 */
const eulerian = (g: Masks): boolean => {
	const edges = edgesOf(g);
	if (edges.length === 0) return true;
	const used = new Set<number>();
	const start = edges[0][0];
	const walk = (at: number): boolean => {
		if (used.size === edges.length) return at === start;
		return edges.some(([a, b], index) => {
			if (used.has(index) || (a !== at && b !== at)) return false;
			used.add(index);
			const found = walk(a === at ? b : a);
			used.delete(index);
			return found;
		});
	};
	return degrees(g).every((d) => d % 2 === 0) && walk(start);
};
const path = (g: Masks, order: number[]): boolean => order.every((v, i) => i === 0 || adjacent(g, order[i - 1], v));
const hamiltonian = (g: Masks): boolean => g.length >= 3 && permutations(g.length).some((p) => path(g, p) && adjacent(g, p[0], p[g.length - 1]));
const traceable = (g: Masks): boolean => permutations(g.length).some((p) => path(g, p));
const perfect = (g: Masks): boolean =>
	subsets(g).every((set) => {
		const omega = Math.max(...range(1 << g.length).filter((c) => (c & set) === c && clique(g, c)).map((c) => bits(c).length));
		return colourable(g, omega, set);
	});
/**
 * Krausz: the edges split into cliques with each vertex in at most two of them.
 * @param g
 */
const lineGraph = (g: Masks): boolean => {
	const covers = new Array<number>(g.length).fill(0);
	const solve = (left: ReadonlyArray<readonly [number, number]>): boolean => {
		if (left.length === 0) return true;
		const [a, b] = left[0];
		return subsets(g).some((set) => {
			if (!(set & (1 << a)) || !(set & (1 << b)) || !clique(g, set) || bits(set).some((v) => covers[v] === 2)) return false;
			const inside = left.filter(([u, v]) => set & (1 << u) && set & (1 << v));
			const size = bits(set).length;
			if (inside.length !== (size * (size - 1)) / 2) return false;
			for (const v of bits(set)) covers[v]++;
			const found = solve(left.filter((edge) => !inside.includes(edge)));
			for (const v of bits(set)) covers[v]--;
			return found;
		});
	};
	return solve(edgesOf(g));
};
const completeBipartite = (g: Masks): boolean =>
	subsets(g).some((left) => {
		const right = everything(g) & ~left;
		return left !== 0 && right !== 0 && bits(left).every((v) => g[v] === right) && bits(right).every((v) => g[v] === left);
	});
const complement = (g: Masks): Masks => g.map((mask, v) => everything(g) & ~mask & ~(1 << v));
const vertexTransitive = (g: Masks): boolean => {
	const images = new Set(
		permutations(g.length)
			.filter((p) => edgesOf(g).every(([u, v]) => adjacent(g, p[u], p[v])))
			.map((p) => p[0]),
	);
	return images.size === g.length;
};
/**
 * Regular, and neither complete nor empty, with constant common-neighbour counts for adjacent and for non-adjacent pairs.
 * @param g
 */
const stronglyRegular = (g: Masks): boolean => {
	const edgeCount = edgesOf(g).length;
	if (new Set(degrees(g)).size !== 1 || edgeCount === 0 || edgeCount === (g.length * (g.length - 1)) / 2) return false;
	const counts = [new Set<number>(), new Set<number>()];
	for (const u of range(g.length)) {
		for (const v of range(g.length)) {
			if (u < v) counts[adjacent(g, u, v) ? 0 : 1].add(bits(g[u] & g[v]).length);
		}
	}
	return counts.every((set) => set.size <= 1);
};

const DEFINITIONS: ReadonlyArray<readonly [string, (g: AnalyzerGraph) => boolean, (g: Masks) => boolean]> = [
	["isTree", isTree, (g) => connected(g) && forest(g)],
	["isForest", isForest, forest],
	["isBipartite", isBipartite, (g) => colourable(g, 2)],
	["isComplete", isComplete, (g) => clique(g, everything(g))],
	["isRegular", isRegular, (g) => new Set(degrees(g)).size === 1],
	["isGraphConnected", isGraphConnected, connected],
	["isEulerian", isEulerian, eulerian],
	["isStar", isStar, (g) => forest(g) && degrees(g).includes(g.length - 1)],
	["isPlanar", isPlanar, planar],
	["isChordal", isChordal, chordal],
	["isInterval", isInterval, interval],
	["isPermutation", isPermutation, permutationGraph],
	["isComparability", isComparability, comparability],
	["isHamiltonian", isHamiltonian, hamiltonian],
	["isTraceable", isTraceable, traceable],
	["isPerfect", isPerfect, perfect],
	["isSplit", isSplit, (g) => subsets(g).some((set) => clique(g, set) && independent(g, everything(g) & ~set))],
	["isCograph", isCograph, (g) => !hasInduced(g, 4, "1122")],
	["isThreshold", isThreshold, (g) => !hasInduced(g, 4, "1122") && !hasInduced(g, 4, "2222") && !hasInduced(g, 4, "1111")],
	["isLineGraph", isLineGraph, lineGraph],
	["isClawFree", isClawFree, (g) => !hasInduced(g, 4, "1113")],
	["isCubic", isCubic, (g) => degrees(g).every((d) => d === 3)],
	["isKRegular(2)", isKRegular(2), (g) => degrees(g).every((d) => d === 2)],
	["isStronglyRegular", isStronglyRegular, stronglyRegular],
	["isSelfComplementary", isSelfComplementary, (g) => canonical(g) === canonical(complement(g))],
	["isVertexTransitive", isVertexTransitive, vertexTransitive],
	["isCompleteBipartite", isCompleteBipartite, completeBipartite],
];

/** Graphs of up to eight vertices that have been, or are likely to be, misjudged. */
const WITNESSES: Masks[] = [
	// K3,3 with one edge subdivided twice.
	fromEdges(8, [[0, 4], [0, 5], [1, 3], [1, 4], [1, 5], [2, 3], [2, 4], [2, 5], [0, 6], [6, 7], [7, 3]]),
];

const GRAPHS = [...allGraphs(7), ...WITNESSES];
const describeGraph = (g: Masks): string => `n=${g.length} ${edgesOf(g).map(([u, v]) => `${u}${v}`).join(",")}`;

describe("graph-class predicates against their definitions", () => {
	it("enumerates every graph up to seven vertices", () => {
		expect(GRAPHS.length - WITNESSES.length).toBe(1 + 2 + 4 + 11 + 34 + 156 + 1044);
	});

	it.each(DEFINITIONS)("%s", { timeout: 600_000 }, (_name, predicate, definition) => {
		const falsePositives: string[] = [];
		const falseNegatives: string[] = [];
		for (const g of GRAPHS) {
			const expected = definition(g);
			if (predicate(toAnalyzer(g.length, edgesOf(g), false)) === expected) continue;
			(expected ? falseNegatives : falsePositives).push(describeGraph(g));
		}
		expect({
			falsePositives: falsePositives.slice(0, 3),
			falsePositiveCount: falsePositives.length,
			falseNegatives: falseNegatives.slice(0, 3),
			falseNegativeCount: falseNegatives.length,
		}).toEqual({ falsePositives: [], falsePositiveCount: 0, falseNegatives: [], falseNegativeCount: 0 });
	});
});

/** Every directed graph on 1..4 vertices, without loops. */
const DIRECTED = range(4).flatMap((index) => {
	const n = index + 1;
	const arcs = range(n).flatMap((u) => range(n).filter((v) => v !== u).map((v): [number, number] => [u, v]));
	return range(1 << arcs.length).map((mask) => ({ n, arcs: arcs.filter((_, at) => mask & (1 << at)) }));
});

describe("directed predicates against their definitions", () => {
	it("isDAG: some vertex order has every arc pointing forwards", () => {
		const wrong = DIRECTED.filter(
			({ n, arcs }) => isDAG(toAnalyzer(n, arcs, true)) !== permutations(n).some((p) => arcs.every(([u, v]) => p.indexOf(u) < p.indexOf(v))),
		);
		expect(wrong.slice(0, 3)).toEqual([]);
	});

	it("isEulerian: a closed directed walk uses every arc exactly once", () => {
		const closedWalk = (arcs: Array<[number, number]>): boolean => {
			const used = new Set<number>();
			const walk = (at: number): boolean =>
				used.size === arcs.length
					? at === arcs[0][0]
					: arcs.some(([a, b], index) => {
						if (used.has(index) || a !== at) return false;
						used.add(index);
						const found = walk(b);
						used.delete(index);
						return found;
					});
			return arcs.length === 0 || walk(arcs[0][0]);
		};
		// An arcless directed graph has no direction to read, so it is judged as undirected above.
		const wrong = DIRECTED.filter(({ n, arcs }) => arcs.length > 0 && isEulerian(toAnalyzer(n, arcs, true)) !== closedWalk(arcs));
		expect(wrong.slice(0, 3)).toEqual([]);
	});
});

// ---------------------------------------------------------------------------
// GraphSpec axes without a named predicate
// ---------------------------------------------------------------------------

/** Forbidden graphs, written here independently of the pattern library. */
const FORBIDDEN: Readonly<Record<string, Masks>> = {
	P5: fromEdges(5, [[0, 1], [1, 2], [2, 3], [3, 4]]),
	C5: fromEdges(5, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]),
	bull: fromEdges(5, [[0, 1], [1, 2], [2, 0], [0, 3], [1, 4]]),
	gem: fromEdges(5, [[0, 1], [1, 2], [2, 3], [4, 0], [4, 1], [4, 2], [4, 3]]),
	house: fromEdges(5, [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 4]]),
	banner: fromEdges(5, [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4]]),
	net: fromEdges(6, [[0, 1], [1, 2], [2, 0], [0, 3], [1, 4], [2, 5]]),
	dart: fromEdges(5, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [0, 4]]),
	kite: fromEdges(5, [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [3, 4]]),
};
const induced = (g: Masks, set: number): Masks => {
	const kept = bits(set);
	return kept.map((v) => kept.reduce((mask, w, at) => (adjacent(g, v, w) ? mask | (1 << at) : mask), 0));
};
const contains = (g: Masks, pattern: Masks): boolean => {
	const key = canonical(pattern);
	return subsets(g).some((set) => bits(set).length === pattern.length && canonical(induced(g, set)) === key);
};
const asteroidalTriple = (g: Masks): boolean => {
	const linked = (x: number, y: number, z: number): boolean => {
		const allowed = everything(g) & ~g[z] & ~(1 << z);
		return (allowed & (1 << x)) !== 0 && (reach(g, x, allowed) & (1 << y)) !== 0;
	};
	return range(g.length).some((x) =>
		range(g.length).some((y) =>
			range(g.length).some((z) => x < y && y < z && !adjacent(g, x, y) && !adjacent(g, x, z) && !adjacent(g, y, z) && linked(x, y, z) && linked(x, z, y) && linked(y, z, x)),
		),
	);
};
const longHole = (g: Masks): boolean =>
	subsets(g).some(
		(set) => bits(set).length >= 5 && bits(set).every((v) => bits(g[v] & set).length === 2) && reach(g, bits(set)[0], set) === set,
	);
/**
 * Distances inside `set` from `from`, by breadth; unreached vertices are absent.
 * @param g
 * @param from
 * @param set
 */
const distances = (g: Masks, from: number, set: number): Map<number, number> => {
	const found = new Map([[from, 0]]);
	for (const [v, d] of found) {
		for (const w of bits(g[v] & set)) if (!found.has(w)) found.set(w, d + 1);
	}
	return found;
};
/**
 * Every connected induced subgraph keeps the distances of the whole graph.
 * @param g
 */
const distanceHereditary = (g: Masks): boolean => {
	const whole = range(g.length).map((v) => distances(g, v, everything(g)));
	return subsets(g).every((set) =>
		set === 0 ||
		reach(g, bits(set)[0], set) !== set ||
		bits(set).every((u) => [...distances(g, u, set)].every(([v, d]) => d === whole[u].get(v))),
	);
};
/**
 * Ptolemy's inequality holds for every four vertices of a component.
 * @param g
 */
const ptolemaic = (g: Masks): boolean => {
	const d = range(g.length).map((v) => distances(g, v, everything(g)));
	const between = (u: number, v: number): number => d[u].get(v) ?? 0;
	return range(g.length).every((u) =>
		[...d[u].keys()].every((v) =>
			[...d[u].keys()].every((w) =>
				[...d[u].keys()].every((x) => between(u, v) * between(w, x) <= between(u, w) * between(v, x) + between(u, x) * between(v, w)),
			),
		),
	);
};
const quasiLine = (g: Masks): boolean => range(g.length).every((v) => colourable(complement(g), 2, g[v]));
/**
 * No set of two or more vertices, short of all of them, looks the same from every vertex outside it.
 * @param g
 */
const prime = (g: Masks): boolean =>
	!subsets(g).some(
		(set) =>
			bits(set).length >= 2 &&
			set !== everything(g) &&
			bits(everything(g) & ~set).every((w) => (g[w] & set) === 0 || (g[w] & set) === set),
	);

type Axis = (g: AnalyzerGraph) => { kind: string };
const AXES: ReadonlyArray<readonly [string, Axis, string, (g: Masks) => boolean]> = [
	["p5Free", (g) => computeP5Free(g), "p5_free", (g) => !contains(g, FORBIDDEN.P5)],
	["c5Free", (g) => computeC5Free(g), "c5_free", (g) => !contains(g, FORBIDDEN.C5)],
	["bullFree", (g) => computeBullFree(g), "bull_free", (g) => !contains(g, FORBIDDEN.bull)],
	["gemFree", (g) => computeGemFree(g), "gem_free", (g) => !contains(g, FORBIDDEN.gem)],
	["atFree", (g) => computeATFree(g), "at_free", (g) => !asteroidalTriple(g)],
	["hhFree", (g) => computeHHFree(g), "hh_free", (g) => !contains(g, FORBIDDEN.house) && !longHole(g)],
	["distanceHereditary", (g) => computeDistanceHereditary(g), "distance_hereditary", distanceHereditary],
	["weaklyChordal", (g) => computeWeaklyChordal(g), "weakly_chordal", (g) => !longHole(g) && !longHole(complement(g))],
	["structural weaklyChordal", (g) => computeStructuralWeaklyChordal(g), "weakly_chordal", (g) => !longHole(g) && !longHole(complement(g))],
	["ptolemaic", (g) => computePtolemaic(g), "ptolemaic", ptolemaic],
	["quasiLine", (g) => computeQuasiLine(g), "quasi_line", quasiLine],
	["modular", (g) => computeModular(g), "modular", prime],
];

/**
 * Axes with no practical exact test here: a positive answer must be right, and there is never a negative one.
 * @param g
 */
const SOUND_ONLY: ReadonlyArray<readonly [string, Axis, string, (g: Masks) => boolean]> = [
	["circularArc", (g) => computeCircularArc(g), "circular_arc", interval],
	["properCircularArc", (g) => computeProperCircularArc(g), "proper_circular_arc", (g) => interval(g) && !hasInduced(g, 4, "1113")],
	["probeChordal", (g) => computeProbeChordal(g), "probe_chordal", chordal],
	["probeInterval", (g) => computeProbeInterval(g), "probe_interval", interval],
];

describe("GraphSpec axes against their definitions", () => {
	it.each(Object.entries(FORBIDDEN))("the %s pattern is that graph", (name, expected) => {
		const pattern = Object.values(SUBGRAPH_PATTERNS).find((candidate) => candidate.name === name);
		expect(pattern && canonical(fromEdges(pattern.size, pattern.edges))).toBe(canonical(expected));
	});

	it.each(AXES)("%s", { timeout: 600_000 }, (_name, axis, member, definition) => {
		const wrong = GRAPHS.filter((g) => (axis(toAnalyzer(g.length, edgesOf(g), false)).kind === member) !== definition(g));
		expect(wrong.slice(0, 3).map(describeGraph)).toEqual([]);
	});

	it.each(SOUND_ONLY)("%s only answers what it can show", { timeout: 600_000 }, (_name, axis, member, definition) => {
		const wrong = GRAPHS.filter((g) => {
			const { kind } = axis(toAnalyzer(g.length, edgesOf(g), false));
			return kind === member ? !definition(g) : kind !== "unconstrained";
		});
		expect(wrong.slice(0, 3).map(describeGraph)).toEqual([]);
	});

	it.each([...AXES, ...SOUND_ONLY])("%s is unconstrained for a directed graph", (_name, axis) => {
		expect(axis(toAnalyzer(3, [[0, 1], [1, 2]], true))).toEqual({ kind: "unconstrained" });
	});
});
