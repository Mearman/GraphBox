/**
 * Exact recognition of simple undirected graph classes.
 *
 * Every function here either decides its class from the definition or a characterisation of it, or (where only an exponential search is practical) returns `undefined` above {@link EXACT_SEARCH_VERTEX_LIMIT}. None guesses.
 */

import { hasInducedSubgraph, SUBGRAPH_PATTERNS } from "../algorithms/extraction/forbidden-subgraphs";
import type { AnalyzerGraph } from "./types";

/** A simple undirected graph on vertices 0..n-1: `graph[v]` is the set of neighbours of `v`. */
export type SimpleGraph = ReadonlyArray<ReadonlySet<number>>;

/** Largest vertex count on which the exponential searches (odd holes, isomorphism) are attempted. */
export const EXACT_SEARCH_VERTEX_LIMIT = 10;

const binaryGraph = (g: AnalyzerGraph): Array<Set<number>> => {
	const index = new Map(g.vertices.map((v, at) => [v.id, at]));
	const graph = g.vertices.map(() => new Set<number>());
	for (const edge of g.edges) {
		if (edge.directed || edge.endpoints.length !== 2) continue;
		const u = index.get(edge.endpoints[0]);
		const v = index.get(edge.endpoints[1]);
		if (u === undefined || v === undefined || u === v) continue;
		graph[u].add(v);
		graph[v].add(u);
	}
	return graph;
};

/**
 * The simple graph underlying the undirected binary edges of `g`, ignoring directed edges, hyperedges, self-loops and repeated edges.
 * @param g - Graph to read
 */
export const underlyingGraph = (g: AnalyzerGraph): SimpleGraph => binaryGraph(g);

/**
 * `g` as a simple undirected graph, or `undefined` if it is not one (a directed edge, a hyperedge, a self-loop, a repeated edge or an edge to an unknown vertex).
 * @param g - Graph to read
 */
export const asSimpleGraph = (g: AnalyzerGraph): SimpleGraph | undefined => {
	if (!g.edges.every((e) => !e.directed && e.endpoints.length === 2)) return undefined;
	const graph = binaryGraph(g);
	const degreeSum = graph.reduce((sum, neighbours) => sum + neighbours.size, 0);
	return degreeSum === 2 * g.edges.length ? graph : undefined;
};

const vertices = (g: SimpleGraph): number[] => g.map((_, v) => v);
const edgeCount = (g: SimpleGraph): number => g.reduce((sum, neighbours) => sum + neighbours.size, 0) / 2;

export const complementGraph = (g: SimpleGraph): SimpleGraph =>
	g.map((neighbours, u) => new Set(vertices(g).filter((v) => v !== u && !neighbours.has(v))));

/**
 * Connected components of the subgraph induced by `within`.
 * @param g - Graph
 * @param within - Vertices to keep
 */
const components = (g: SimpleGraph, within: ReadonlySet<number>): number[][] => {
	const seen = new Set<number>();
	const found: number[][] = [];
	for (const start of within) {
		if (seen.has(start)) continue;
		seen.add(start);
		const component = [start];
		for (const v of component) {
			for (const w of g[v]) {
				if (within.has(w) && !seen.has(w)) {
					seen.add(w);
					component.push(w);
				}
			}
		}
		found.push(component);
	}
	return found;
};

export const isConnectedGraph = (g: SimpleGraph): boolean => components(g, new Set(vertices(g))).length <= 1;

/**
 * No cycle: every component has one edge fewer than it has vertices.
 * @param g - Graph
 */
export const isForestGraph = (g: SimpleGraph): boolean => edgeCount(g) === g.length - components(g, new Set(vertices(g))).length;

/**
 * Maximum cardinality search: the graph is chordal exactly when each vertex's earlier neighbours form a clique.
 * @param g - Graph
 */
export const isChordalGraph = (g: SimpleGraph): boolean => {
	const weight = g.map(() => 0);
	const numbered = new Set<number>();
	while (numbered.size < g.length) {
		let next = -1;
		for (const v of vertices(g)) {
			if (!numbered.has(v) && (next < 0 || weight[v] > weight[next])) next = v;
		}
		const earlier = [...g[next]].filter((v) => numbered.has(v));
		if (!earlier.every((u, at) => earlier.slice(at + 1).every((v) => g[u].has(v)))) return false;
		numbered.add(next);
		for (const v of g[next]) weight[v]++;
	}
	return true;
};

/**
 * Whether three vertices are pairwise joined by paths that avoid the closed neighbourhood of the third.
 * @param g - Graph
 */
export const hasAsteroidalTripleGraph = (g: SimpleGraph): boolean => {
	// componentAway[x][y]: the component of g minus the closed neighbourhood of x that holds y.
	const componentAway = g.map((neighbours, x) => {
		const label = new Map<number, number>();
		const rest = new Set(vertices(g).filter((v) => v !== x && !neighbours.has(v)));
		for (const [at, component] of components(g, rest).entries()) {
			for (const v of component) label.set(v, at);
		}
		return label;
	});
	const linked = (x: number, y: number, z: number): boolean => {
		const at = componentAway[x].get(y);
		return at !== undefined && at === componentAway[x].get(z);
	};
	return vertices(g).some((x) =>
		vertices(g).some((y) => y > x && vertices(g).some((z) => z > y && linked(x, y, z) && linked(y, x, z) && linked(z, x, y))),
	);
};

/**
 * Lekkerkerker and Boland: interval graphs are the chordal graphs with no asteroidal triple.
 * @param g - Graph
 */
export const isIntervalGraph = (g: SimpleGraph): boolean => isChordalGraph(g) && !hasAsteroidalTripleGraph(g);

/**
 * Golumbic: a graph has a transitive orientation exactly when no implication class holds both an arc and its reverse.
 * @param g - Graph
 */
export const isComparabilityGraph = (g: SimpleGraph): boolean => {
	const n = g.length;
	const parent = new Map<number, number>();
	const find = (arc: number): number => {
		let root = arc;
		for (let up = parent.get(root); up !== undefined; up = parent.get(root)) root = up;
		if (root !== arc) parent.set(arc, root);
		return root;
	};
	const union = (a: number, b: number): void => {
		const rootA = find(a);
		const rootB = find(b);
		if (rootA !== rootB) parent.set(rootA, rootB);
	};
	for (const [a, neighbours] of g.entries()) {
		const list = [...neighbours];
		for (const [at, b] of list.entries()) {
			for (const c of list.slice(at + 1)) {
				if (g[b].has(c)) continue;
				union(a * n + b, a * n + c);
				union(b * n + a, c * n + a);
			}
		}
	}
	return g.every((neighbours, a) => [...neighbours].every((b) => find(a * n + b) !== find(b * n + a)));
};

/**
 * Pnueli, Lempel and Even: a permutation graph is a comparability graph whose complement is one too.
 * @param g - Graph
 */
export const isPermutationGraph = (g: SimpleGraph): boolean => isComparabilityGraph(g) && isComparabilityGraph(complementGraph(g));

/**
 * Foldes and Hammer: split graphs are the chordal graphs with chordal complements.
 * @param g - Graph
 */
export const isSplitGraph = (g: SimpleGraph): boolean => isChordalGraph(g) && isChordalGraph(complementGraph(g));

/**
 * No induced path on four vertices: every induced subgraph on two or more vertices is disconnected or has a disconnected complement.
 * @param g - Graph
 */
export const isCographGraph = (g: SimpleGraph): boolean => {
	const complement = complementGraph(g);
	const reducible = (within: number[]): boolean => {
		if (within.length < 2) return true;
		const set = new Set(within);
		let parts = components(g, set);
		if (parts.length === 1) parts = components(complement, set);
		return parts.length > 1 && parts.every((part) => reducible(part));
	};
	return reducible(vertices(g));
};

/**
 * Chvatal and Hammer: threshold graphs are those emptied by repeatedly deleting an isolated or dominating vertex.
 * @param g - Graph
 */
export const isThresholdGraph = (g: SimpleGraph): boolean => {
	const left = new Set(vertices(g));
	while (left.size > 0) {
		const removable = [...left].find((v) => {
			const degree = [...g[v]].filter((w) => left.has(w)).length;
			return degree === 0 || degree === left.size - 1;
		});
		if (removable === undefined) return false;
		left.delete(removable);
	}
	return true;
};

export const isClawFreeGraph = (g: SimpleGraph): boolean =>
	g.every((neighbours) => {
		const list = [...neighbours];
		return !list.some((a, i) =>
			list.some((b, j) => j > i && !g[a].has(b) && list.some((c, k) => k > j && !g[a].has(c) && !g[b].has(c))),
		);
	});

/**
 * Van Rooij and Wilf: a line graph is a claw-free graph in which two odd triangles sharing an edge always span a complete graph. A triangle is odd when some vertex is adjacent to an odd number of its corners.
 * @param g - Graph
 */
export const isLineGraphGraph = (g: SimpleGraph): boolean => {
	if (!isClawFreeGraph(g)) return false;
	const odd = (a: number, b: number, c: number): boolean =>
		g.some((neighbours) => (Number(neighbours.has(a)) + Number(neighbours.has(b)) + Number(neighbours.has(c))) % 2 === 1);
	return g.every((neighbours, a) =>
		[...neighbours].every((b) => {
			const thirds = [...neighbours].filter((c) => g[b].has(c) && odd(a, b, c));
			return thirds.every((c, at) => thirds.slice(at + 1).every((d) => g[c].has(d)));
		}),
	);
};

/**
 * Edge sets of the biconnected blocks (Hopcroft and Tarjan).
 * @param g - Graph
 */
const blocks = (g: SimpleGraph): Array<Array<[number, number]>> => {
	const depth = new Map<number, number>();
	const stack: Array<[number, number]> = [];
	const found: Array<Array<[number, number]>> = [];
	const visit = (v: number, parent: number): number => {
		const own = depth.size;
		depth.set(v, own);
		let low = own;
		for (const w of g[v]) {
			const seen = depth.get(w);
			if (seen === undefined) {
				const at = stack.length;
				stack.push([v, w]);
				const childLow = visit(w, v);
				low = Math.min(low, childLow);
				if (childLow >= own) found.push(stack.splice(at));
			} else if (w !== parent && seen < own) {
				stack.push([v, w]);
				low = Math.min(low, seen);
			}
		}
		return low;
	};
	for (const v of vertices(g)) {
		if (!depth.has(v)) visit(v, -1);
	}
	return found;
};

/**
 * Some cycle of a biconnected graph with at least three vertices, as vertices in order.
 * @param block - Adjacency of the block
 */
const findCycle = (block: ReadonlyMap<number, ReadonlySet<number>>): number[] => {
	const path: number[] = [];
	const seen = new Set<number>();
	const walk = (v: number, parent: number): number[] | undefined => {
		seen.add(v);
		path.push(v);
		for (const w of block.get(v) ?? []) {
			if (w === parent) continue;
			if (path.includes(w)) return path.slice(path.indexOf(w));
			if (!seen.has(w)) {
				const cycle = walk(w, v);
				if (cycle) return cycle;
			}
		}
		path.pop();
		return undefined;
	};
	const [start] = block.keys();
	const cycle = walk(start, -1);
	if (!cycle) throw new Error("A biconnected block on three or more vertices has a cycle");
	return cycle;
};

/** A part of a block not yet drawn: the drawn vertices it touches, and a path through it between two of them. */
type Fragment = { attachments: number[]; path: () => number[] };

/**
 * Demoucron, Malgrange and Pertuiset: draw a cycle, then repeatedly draw a path of some undrawn fragment across a face that holds all of its attachments.
 * @param edges - Edges of one biconnected block
 */
const isPlanarBlock = (edges: ReadonlyArray<readonly [number, number]>): boolean => {
	const block = new Map<number, Set<number>>();
	for (const [u, v] of edges) {
		for (const [from, to] of [[u, v], [v, u]]) {
			const neighbours = block.get(from);
			if (neighbours) neighbours.add(to);
			else block.set(from, new Set([to]));
		}
	}
	// Fewer than five vertices or nine edges cannot hold a subdivision of K5 or K3,3.
	if (block.size < 5 || edges.length < 9) return true;
	if (edges.length > 3 * block.size - 6) return false;

	const neighboursOf = (v: number): ReadonlySet<number> => block.get(v) ?? new Set();
	const drawn = new Set<number>();
	const drawnEdges = new Set<string>();
	const key = (u: number, v: number): string => (u < v ? `${u},${v}` : `${v},${u}`);
	const draw = (path: readonly number[]): void => {
		for (const [at, v] of path.entries()) {
			drawn.add(v);
			if (at > 0) drawnEdges.add(key(path[at - 1], v));
		}
	};

	const cycle = findCycle(block);
	draw([...cycle, cycle[0]]);
	const faces = [cycle, [...cycle]];

	const fragments = (): Fragment[] => {
		const chords: Fragment[] = edges
			.filter(([u, v]) => drawn.has(u) && drawn.has(v) && !drawnEdges.has(key(u, v)))
			.map(([u, v]) => ({ attachments: [u, v], path: () => [u, v] }));
		const undrawn = new Set([...block.keys()].filter((v) => !drawn.has(v)));
		const grouped = new Set<number>();
		const bridges: Fragment[] = [];
		for (const start of undrawn) {
			if (grouped.has(start)) continue;
			grouped.add(start);
			const inside = [start];
			const attachments = new Set<number>();
			for (const v of inside) {
				for (const w of neighboursOf(v)) {
					if (drawn.has(w)) attachments.add(w);
					else if (!grouped.has(w)) {
						grouped.add(w);
						inside.push(w);
					}
				}
			}
			const path = (): number[] => {
				const [from] = attachments;
				const queue = [...neighboursOf(from)].filter((v) => inside.includes(v)).map((v) => [from, v]);
				const seen = new Set(queue.map((p) => p[1]));
				for (const route of queue) {
					const end = route.at(-1) ?? from;
					for (const w of neighboursOf(end)) {
						if (drawn.has(w) && w !== from) return [...route, w];
						if (!drawn.has(w) && !seen.has(w)) {
							seen.add(w);
							queue.push([...route, w]);
						}
					}
				}
				throw new Error("A fragment of a biconnected block has two attachments");
			};
			bridges.push({ attachments: [...attachments], path });
		}
		return [...chords, ...bridges];
	};

	while (drawnEdges.size < edges.length) {
		const choices = fragments().map((fragment) => ({
			fragment,
			admissible: faces.filter((face) => fragment.attachments.every((v) => face.includes(v))),
		}));
		const choice = choices.find((c) => c.admissible.length < 2) ?? choices[0];
		if (choice.admissible.length === 0) return false;
		const [face] = choice.admissible;
		const path = choice.fragment.path();
		const interior = path.slice(1, -1);
		const from = face.indexOf(path[0]);
		const rotated = [...face.slice(from), ...face.slice(0, from)];
		const to = rotated.indexOf(path.at(-1) ?? path[0]);
		faces.splice(faces.indexOf(face), 1, [...rotated.slice(0, to + 1), ...interior.toReversed()], [...rotated.slice(to), rotated[0], ...interior]);
		draw(path);
	}
	return true;
};

/**
 * A graph is planar exactly when each of its biconnected blocks is.
 * @param g - Graph
 */
export const isPlanarGraph = (g: SimpleGraph): boolean => blocks(g).every((block) => isPlanarBlock(block));

export const isBipartiteGraph = (g: SimpleGraph): boolean => {
	const colour = new Map<number, number>();
	return vertices(g).every((start) => {
		if (colour.has(start)) return true;
		colour.set(start, 0);
		const queue = [start];
		for (const v of queue) {
			const own = colour.get(v) ?? 0;
			for (const w of g[v]) {
				const other = colour.get(w);
				if (other === own) return false;
				if (other === undefined) {
					colour.set(w, 1 - own);
					queue.push(w);
				}
			}
		}
		return true;
	});
};

/**
 * An induced cycle of odd length at least five.
 * @param g - Graph
 */
const hasOddHole = (g: SimpleGraph): boolean => {
	const extend = (path: number[]): boolean => {
		const [start] = path;
		const end = path.at(-1) ?? start;
		return [...g[end]].some((next) => {
			if (next <= start || path.includes(next) || path.slice(1, -1).some((v) => g[v].has(next))) return false;
			if (path.length > 1 && g[start].has(next)) return path.length >= 4 && path.length % 2 === 0;
			return extend([...path, next]);
		});
	};
	return vertices(g).some((start) => extend([start]));
};

/**
 * Strong perfect graph theorem: perfect means no odd hole in the graph or its complement. Bipartite, chordal and comparability graphs and their complements are perfect at any size; other graphs above {@link EXACT_SEARCH_VERTEX_LIMIT} are undecided.
 * @param g - Graph
 */
export const isPerfectGraph = (g: SimpleGraph): boolean | undefined => {
	const complement = complementGraph(g);
	const known = [g, complement].some((h) => isBipartiteGraph(h) || isChordalGraph(h) || isComparabilityGraph(h));
	if (known) return true;
	if (g.length > EXACT_SEARCH_VERTEX_LIMIT) return undefined;
	return !hasOddHole(g) && !hasOddHole(complement);
};

/**
 * Whether some isomorphism from `g` to `h` (of equal size) extends the assignment of `g`'s vertices 0.. given in `image`.
 * @param g - Source graph
 * @param h - Target graph
 * @param image - Images chosen so far
 */
const extendsToIsomorphism = (g: SimpleGraph, h: SimpleGraph, image: number[]): boolean => {
	const v = image.length;
	if (v === g.length) return true;
	return vertices(h).some(
		(to) => fits(g, h, image, to) && extendsToIsomorphism(g, h, [...image, to]),
	);
};
const fits = (g: SimpleGraph, h: SimpleGraph, image: readonly number[], to: number): boolean => {
	const v = image.length;
	return !image.includes(to) && g[v].size === h[to].size && image.every((other, u) => g[v].has(u) === h[to].has(other));
};

/**
 * Isomorphic to its own complement; `undefined` when a graph passing the edge-count test is too large to search.
 * @param g - Graph
 */
export const isSelfComplementaryGraph = (g: SimpleGraph): boolean | undefined => {
	if (4 * edgeCount(g) !== g.length * (g.length - 1)) return false;
	if (g.length > EXACT_SEARCH_VERTEX_LIMIT) return undefined;
	return extendsToIsomorphism(g, complementGraph(g), []);
};

/**
 * Some automorphism maps the first vertex to each other vertex; `undefined` when a regular graph is too large to search.
 * @param g - Graph
 */
export const isVertexTransitiveGraph = (g: SimpleGraph): boolean | undefined => {
	if (g.some((neighbours) => neighbours.size !== g[0].size)) return false;
	if (g.length > EXACT_SEARCH_VERTEX_LIMIT) return undefined;
	return vertices(g).every((to) => extendsToIsomorphism(g, g, [to]));
};

/**
 * Parameters of a strongly regular graph, or `undefined` if the graph is not one. Complete and edgeless graphs are excluded, as is conventional.
 * @param g - Graph
 */
export const stronglyRegularParameters = (g: SimpleGraph): { k: number; lambda: number; mu: number } | undefined => {
	const edges = edgeCount(g);
	if (edges === 0 || 2 * edges === g.length * (g.length - 1)) return undefined;
	const k = g[0].size;
	if (g.some((neighbours) => neighbours.size !== k)) return undefined;
	const lambdas = new Set<number>();
	const mus = new Set<number>();
	for (const [u, neighbours] of g.entries()) {
		for (const v of vertices(g).slice(u + 1)) {
			(neighbours.has(v) ? lambdas : mus).add([...neighbours].filter((w) => g[v].has(w)).length);
		}
	}
	if (lambdas.size !== 1 || mus.size !== 1) return undefined;
	const [lambda] = lambdas;
	const [mu] = mus;
	return { k, lambda, mu };
};

/**
 * Part sizes (`m` the smaller) of a complete bipartite graph with two non-empty parts, or `undefined` if the graph is not one.
 * @param g - Graph
 */
export const completeBipartiteParts = (g: SimpleGraph): { m: number; n: number } | undefined => {
	if (g.length < 2) return undefined;
	const right = g[0];
	const left = vertices(g).filter((v) => !right.has(v));
	if (right.size === 0) return undefined;
	const complete = vertices(g).every((v) => {
		const other = right.has(v) ? left : [...right];
		return g[v].size === other.length && other.every((w) => g[v].has(w));
	});
	return complete ? { m: Math.min(left.length, right.size), n: Math.max(left.length, right.size) } : undefined;
};

/**
 * An induced cycle of length at least five. Such a cycle holds an induced path u-v-w-x whose ends are joined again outside the closed neighbourhoods of v and w, and any such join closes one.
 * @param g - Graph
 */
const hasLongHole = (g: SimpleGraph): boolean =>
	g.some((ofV, v) =>
		[...ofV].some((w) =>
			[...ofV].some((u) =>
				u !== w && !g[w].has(u) && [...g[w]].some((x) => {
					if (x === v || ofV.has(x) || g[u].has(x)) return false;
					const allowed = new Set(vertices(g).filter((y) => y === u || y === x || (y !== v && y !== w && !ofV.has(y) && !g[w].has(y))));
					return components(g, allowed).some((part) => part.includes(u) && part.includes(x));
				}),
			),
		),
	);

/**
 * No induced cycle of length at least five in the graph or its complement.
 * @param g - Graph
 */
export const isWeaklyChordalGraph = (g: SimpleGraph): boolean => !hasLongHole(g) && !hasLongHole(complementGraph(g));

/**
 * No induced house and no induced cycle of length at least five.
 * @param g - Graph
 */
export const isHouseHoleFreeGraph = (g: SimpleGraph): boolean => !hasLongHole(g) && !hasInducedSubgraph(adjacencyMap(g), SUBGRAPH_PATTERNS.house);

const adjacencyMap = (g: SimpleGraph): ReadonlyMap<number, ReadonlySet<number>> => new Map(g.entries());

/**
 * Bandelt and Mulder: distance-hereditary graphs are those reduced to single vertices by repeatedly deleting an isolated vertex, a pendant vertex or one of a pair of twins.
 * @param g - Graph
 */
export const isDistanceHereditaryGraph = (g: SimpleGraph): boolean => {
	const left = new Set(vertices(g));
	const around = (v: number): number[] => [...g[v]].filter((w) => left.has(w));
	const twins = (u: number, v: number): boolean => {
		const ofU = around(u).filter((w) => w !== v);
		return ofU.length === around(v).filter((w) => w !== u).length && ofU.every((w) => g[v].has(w));
	};
	while (left.size > 1) {
		const removable = [...left].find((v) => around(v).length <= 1 || [...left].some((u) => u !== v && twins(u, v)));
		if (removable === undefined) return false;
		left.delete(removable);
	}
	return true;
};

/**
 * Howorka: ptolemaic graphs are the chordal distance-hereditary graphs.
 * @param g - Graph
 */
export const isPtolemaicGraph = (g: SimpleGraph): boolean => isChordalGraph(g) && isDistanceHereditaryGraph(g);

/**
 * The neighbourhood of every vertex is covered by two cliques, that is, its complement is bipartite.
 * @param g - Graph
 */
export const isQuasiLineGraph = (g: SimpleGraph): boolean =>
	g.every((neighbours) => {
		const list = [...neighbours];
		return isBipartiteGraph(list.map((u) => new Set(list.flatMap((v, at) => (u === v || g[u].has(v) ? [] : [at])))));
	});

/**
 * Every module is trivial: the smallest module holding any two vertices is the whole graph.
 * @param g - Graph
 */
export const isPrimeGraph = (g: SimpleGraph): boolean =>
	g.length <= 2 ||
	vertices(g).every((a) =>
		vertices(g).slice(a + 1).every((b) => {
			const module = new Set([a, b]);
			// A vertex adjacent to some but not all members belongs to every module holding them.
			const splitter = (): number | undefined =>
				vertices(g).find((w) => !module.has(w) && [...module].some((v) => g[w].has(v)) && [...module].some((v) => !g[w].has(v)));
			for (let w = splitter(); w !== undefined; w = splitter()) module.add(w);
			return module.size === g.length;
		}),
	);

type Undecided = { kind: "unconstrained" };

/**
 * Classify a simple undirected graph; anything else, or an undecided answer, is unconstrained.
 * @param g - Graph to classify
 * @param decide - Recognition, `undefined` when undecided
 * @param yes - Kind reported for members
 * @param no - Kind reported for non-members
 */
export const classify = <Y extends string, N extends string>(g: AnalyzerGraph, decide: (graph: SimpleGraph) => boolean | undefined, yes: Y, no: N): { kind: Y } | { kind: N } | Undecided => {
	const graph = asSimpleGraph(g);
	const member = graph && decide(graph);
	if (member === undefined) return { kind: "unconstrained" };
	return member ? { kind: yes } : { kind: no };
};
