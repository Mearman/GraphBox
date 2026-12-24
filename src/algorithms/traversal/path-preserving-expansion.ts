import { GraphExpander } from "../../interfaces/graph-expander";
import type { DegreePrioritisedExpansionResult, ExpansionStats } from "./degree-prioritised-expansion";
import { type FrontierOrder, frontierSelector } from "./frontier-order";
import { PriorityQueue } from "./priority-queue";

/**
 * Configuration options for path-preserving expansion.
 */
export interface PathPreservingExpansionConfig {
	/** How the next frontier is chosen (default `"in-turn"`). */
	frontierOrder?: FrontierOrder;
	/**
	 * Target number of paths to discover per pair of seeds.
	 * When reached, the algorithm may terminate early.
	 * Default: undefined (run to frontier exhaustion).
	 */
	targetPathsPerPair?: number;
}

/**
 * State for a single expansion frontier.
 * @internal
 */
interface FrontierState {
	/** Index of this frontier (corresponds to seed index) */
	index: number;

	/** Priority queue of nodes to expand (priority = π_PPME) */
	frontier: PriorityQueue<string>;

	/** Set of visited nodes */
	visited: Set<string>;

	/** Parent pointers for path reconstruction */
	parents: Map<string, { parent: string; edge: string }>;
}

/**
 * Path-Preserving Multi-Frontier Expansion (PPME)
 *
 * **Thesis Alignment**: This is an advanced variant of degree-prioritised expansion
 * from Chapter 4 that favours nodes next to other frontiers, so that paths
 * between seeds complete sooner. It uses a modified priority function:
 *
 * π_PPME(v) = deg(v) / (1 + path_potential(v))
 *
 * where path_potential(v) counts how many of v's neighbours have been visited by
 * OTHER frontiers. A node with a higher path potential has a lower priority value and
 * is expanded sooner.
 *
 * **Design Motivation**:
 * In degree-prioritised expansion, multiple frontiers may converge on the same
 * high-degree nodes, producing paths that share significant overlap. PPME addresses
 * this by dynamically reducing the priority of nodes whose neighbours have already
 * been claimed by other frontiers, encouraging each frontier to explore distinct
 * regions of the graph.
 *
 * **Key Properties**:
 * 1. **Path diversity**: Frontiers naturally diverge by avoiding already-claimed regions
 * 2. **Parameter-free core**: Like degree-prioritised, no arbitrary cutoffs (optional
 *    targetPathsPerPair for early termination)
 * 3. **N-seed generalisation**: Works for N ≥ 1 with identical code path
 * 4. **Dynamic prioritisation**: Priority updates based on real-time frontier state
 *
 * **Algorithm**:
 * ```
 * 1. Initialize N frontiers, one per seed
 * 2. While any frontier is non-empty:
 *    a. Recompute priorities for frontier heads using π_PPME formula
 *    b. Select the frontier with the lowest-priority node at its front
 *    c. Pop that node and expand its neighbours
 *    d. For each new neighbour, check intersection with all other frontiers
 *    e. If intersection found, record path between the two seeds
 *    f. (Optional) Terminate early if targetPathsPerPair reached
 * 3. Return sampled subgraph (union of all visited nodes)
 * ```
 *
 * **Complexity**: O(E log V + V·D) where E = edges explored, V = vertices, D = avg degree
 * (additional D factor for path potential computation)
 *
 * @template T - Type of node data returned by expander
 * @example
 * ```typescript
 * const expansion = new PathPreservingExpansion(
 *   expander,
 *   ['seedA', 'seedB', 'seedC'],
 *   { targetPathsPerPair: 5 }
 * );
 * const result = await expansion.run();
 * console.log(`Found ${result.paths.length} diverse paths`);
 * console.log(`Sampled ${result.sampledNodes.size} nodes`);
 * ```
 *
 * @see DegreePrioritisedExpansion - Base algorithm without path-preservation penalty
 * @see BidirectionalBFS - Parameterised version for N=2 with resource constraints
 */
export class PathPreservingExpansion<T> {
	private readonly selectFrontier: () => number;
	private readonly frontiers: FrontierState[] = [];
	private readonly paths: Array<{ fromSeed: number; toSeed: number; nodes: string[] }> = [];
	private readonly sampledEdges = new Set<string>();
	private stats: ExpansionStats;
	/** Tracks when each node was first discovered (iteration number) */
	private readonly nodeDiscoveryIteration = new Map<string, number>();

	/** Track which frontier owns each node for O(1) intersection checking */
	private readonly nodeToFrontierIndex = new Map<string, number>();

	/** Track path signatures for O(1) deduplication */
	private readonly pathSignatures = new Set<string>();

	/** Count of paths discovered per seed pair */
	private readonly pathCounts = new Map<string, number>();

	/**
	 * Create a new path-preserving expansion.
	 *
	 * @param expander - Graph expander providing neighbour access
	 * @param seeds - Array of seed node IDs (N ≥ 1)
	 * @param config - Optional configuration for early termination
	 * @throws Error if no seeds provided
	 */
	constructor(
		private readonly expander: GraphExpander<T>,
		private readonly seeds: readonly string[],
		private readonly config: PathPreservingExpansionConfig = {}
	) {
		if (seeds.length === 0) {
			throw new Error("At least one seed node is required");
		}

		// Initialize N frontiers, one per seed
		for (const [index, seed] of seeds.entries()) {
			const frontier = new PriorityQueue<string>();
			// A frontier holds only its seed here, so the priority value cannot affect the order.
			const priority = expander.getDegree(seed);
			frontier.push(seed, priority);

			this.frontiers.push({
				index: index,
				frontier,
				visited: new Set([seed]),
				parents: new Map(),
			});

			// Track which frontier owns this seed
			this.nodeToFrontierIndex.set(seed, index);

			// Seeds are discovered at iteration 0
			this.nodeDiscoveryIteration.set(seed, 0);
		}

		this.selectFrontier = frontierSelector(this.frontiers, this.config.frontierOrder);

		this.stats = {
			nodesExpanded: 0,
			edgesTraversed: 0,
			iterations: 0,
			degreeDistribution: new Map(),
		};
	}

	/**
	 * Run the expansion to completion.
	 *
	 * Terminates when:
	 * - All frontiers are exhausted (no unexpanded nodes remain), OR
	 * - targetPathsPerPair reached for all seed pairs (if configured)
	 *
	 * @returns Expansion results including paths and sampled subgraph
	 */
	async run(): Promise<DegreePrioritisedExpansionResult> {
		// Core loop: always expand globally lowest-PPME-priority node
		while (this.hasNonEmptyFrontier() && !this.shouldTerminateEarly()) {
			this.stats.iterations++;

			// Select frontier with lowest-PPME-priority node at front
			const activeIndex = this.selectFrontier();
			if (activeIndex === -1) break; // Safety check (should not happen)

			const activeState = this.frontiers[activeIndex];
			const node = activeState.frontier.pop();
			if (!node) continue; // Safety check

			this.stats.nodesExpanded++;
			this.recordDegree(this.expander.getDegree(node));

			// Expand this node's neighbours
			const neighbors = await this.expander.getNeighbors(node);

			for (const { targetId, relationshipType } of neighbors) {
				// Skip if already visited by this frontier
				if (activeState.visited.has(targetId)) continue;

				this.stats.edgesTraversed++;

				// Record edge in output
				this.expander.addEdge(node, targetId, relationshipType);
				const edgeKey = `${node}->${targetId}`;
				this.sampledEdges.add(edgeKey);

				// Mark as visited and set parent for this frontier
				activeState.visited.add(targetId);
				activeState.parents.set(targetId, { parent: node, edge: relationshipType });

				// Track first discovery iteration (only if not already discovered)
				if (!this.nodeDiscoveryIteration.has(targetId)) {
					this.nodeDiscoveryIteration.set(targetId, this.stats.iterations);
				}

				// Check for intersection BEFORE setting ownership
				// If another frontier already visited this node, we have a path
				const otherFrontierIndex = this.nodeToFrontierIndex.get(targetId);
				const isIntersection = otherFrontierIndex !== undefined && otherFrontierIndex !== activeIndex;

				// Track which frontier owns this node (for O(1) intersection checking)
				// Must happen AFTER intersection check to preserve the original owner
				if (otherFrontierIndex === undefined) {
					this.nodeToFrontierIndex.set(targetId, activeIndex);
				}

				// Add to frontier with PPME priority
				const priority = await this.calculatePPMEPriority(targetId, activeIndex);
				activeState.frontier.push(targetId, priority);

				// Handle intersection if found
				if (isIntersection) {
					const path = this.reconstructPath(activeState, this.frontiers[otherFrontierIndex], targetId);
					if (path) {
						// Use path signature for O(1) deduplication
						const signature = this.createPathSignature(activeIndex, otherFrontierIndex, path);
						if (!this.pathSignatures.has(signature)) {
							this.pathSignatures.add(signature);
							this.paths.push({
								fromSeed: activeIndex,
								toSeed: otherFrontierIndex,
								nodes: path,
							});

							// Update path count for this seed pair
							const pairKey = this.getSeedPairKey(activeIndex, otherFrontierIndex);
							const count = this.pathCounts.get(pairKey) ?? 0;
							this.pathCounts.set(pairKey, count + 1);
						}
					}
				}
			}
		}

		// Compute union of all visited sets
		const sampledNodes = new Set<string>();
		const visitedPerFrontier: Array<Set<string>> = [];
		for (const state of this.frontiers) {
			for (const node of state.visited) {
				sampledNodes.add(node);
			}
			visitedPerFrontier.push(new Set(state.visited));
		}

		return {
			paths: this.paths,
			sampledNodes,
			sampledEdges: this.sampledEdges,
			visitedPerFrontier,
			stats: this.stats,
			nodeDiscoveryIteration: this.nodeDiscoveryIteration,
		};
	}

	/**
	 * Calculate PPME priority for a node: π_PPME(v) = deg(v) / (1 + path_potential(v)). Lower is expanded sooner (min-heap).
	 *
	 * @param nodeId - Node to calculate priority for
	 * @param currentFrontierIndex - Index of the frontier the node is being pushed onto
	 * @internal
	 */
	private async calculatePPMEPriority(nodeId: string, currentFrontierIndex: number): Promise<number> {
		const pathPotential = await this.computePathPotential(nodeId, currentFrontierIndex);
		return this.expander.getDegree(nodeId) / (1 + pathPotential);
	}

	/**
	 * Count the distinct neighbours of a node that any frontier other than the given one has visited.
	 *
	 * @param nodeId - Node to compute potential for
	 * @param currentFrontierIndex - Index of the frontier whose own visited set is ignored
	 * @internal
	 */
	private async computePathPotential(nodeId: string, currentFrontierIndex: number): Promise<number> {
		const neighbors = await this.expander.getNeighbors(nodeId);
		const distinct = new Set(neighbors.map(({ targetId }) => targetId));
		return [...distinct].filter((neighbor) =>
			this.frontiers.some((state) => state.index !== currentFrontierIndex && state.visited.has(neighbor))
		).length;
	}

	/**
	 * Check if any frontier has unexpanded nodes.
	 * @internal
	 */
	private hasNonEmptyFrontier(): boolean {
		return this.frontiers.some((state) => state.frontier.length > 0);
	}

	/**
	 * Check if early termination criteria are met.
	 * @internal
	 */
	private shouldTerminateEarly(): boolean {
		if (this.config.targetPathsPerPair === undefined) return false;

		// Check if all seed pairs have reached target path count
		const numberSeeds = this.seeds.length;
		if (numberSeeds < 2) return false; // No pairs to target

		for (let index = 0; index < numberSeeds; index++) {
			for (let index_ = index + 1; index_ < numberSeeds; index_++) {
				const pairKey = this.getSeedPairKey(index, index_);
				const count = this.pathCounts.get(pairKey) ?? 0;
				if (count < this.config.targetPathsPerPair) {
					return false; // This pair hasn't reached target yet
				}
			}
		}

		return true; // All pairs reached target
	}

	/**
	 * Get a canonical key for a seed pair (order-independent).
	 * @param indexA
	 * @param indexB
	 * @internal
	 */
	private getSeedPairKey(indexA: number, indexB: number): string {
		const [a, b] = indexA < indexB ? [indexA, indexB] : [indexB, indexA];
		return `${a}-${b}`;
	}

	/**
	 * Reconstruct path from meeting point between two frontiers.
	 * @param stateA
	 * @param stateB
	 * @param meetingNode
	 * @internal
	 */
	private reconstructPath(
		stateA: FrontierState,
		stateB: FrontierState,
		meetingNode: string
	): string[] | null {
		const pathFromA: string[] = [];
		const pathFromB: string[] = [];

		// Trace back from meeting point to seed A
		let current: string | undefined = meetingNode;
		while (current !== undefined) {
			pathFromA.unshift(current);
			const parent = stateA.parents.get(current);
			current = parent?.parent;
		}

		// Trace back from meeting point to seed B (excluding meeting node to avoid duplication)
		current = meetingNode;
		let parentInfo = stateB.parents.get(current);
		while (parentInfo) {
			pathFromB.push(parentInfo.parent);
			parentInfo = stateB.parents.get(parentInfo.parent);
		}

		// Validate path connects seeds
		const seedA = this.seeds[stateA.index];
		const seedB = this.seeds[stateB.index];

		if (pathFromA[0] !== seedA) return null;
		if (pathFromB.length > 0 && pathFromB.at(-1) !== seedB && // Path from B should end at seed B, or be empty if meeting node is seed B
      meetingNode !== seedB) return null;

		return [...pathFromA, ...pathFromB];
	}

	/**
	 * Create a unique signature for a path to enable O(1) deduplication.
	 * Signature is bidirectional (A-B same as B-A).
	 * @param fromSeed
	 * @param toSeed
	 * @param nodes
	 * @internal
	 */
	private createPathSignature(fromSeed: number, toSeed: number, nodes: string[]): string {
		// Sort seed indices to make signature bidirectional
		const [a, b] = fromSeed < toSeed ? [fromSeed, toSeed] : [toSeed, fromSeed];
		return `${a}-${b}-${nodes.length}`;
	}

	/**
	 * Record degree in distribution histogram.
	 * @param degree
	 * @internal
	 */
	private recordDegree(degree: number): void {
		const bucket = this.getDegreeBucket(degree);
		const count = this.stats.degreeDistribution.get(bucket) ?? 0;
		this.stats.degreeDistribution.set(bucket, count + 1);
	}

	/**
	 * Get histogram bucket for a degree value.
	 * @param degree
	 * @internal
	 */
	private getDegreeBucket(degree: number): string {
		if (degree <= 5) return "1-5";
		if (degree <= 10) return "6-10";
		if (degree <= 50) return "11-50";
		if (degree <= 100) return "51-100";
		if (degree <= 500) return "101-500";
		if (degree <= 1000) return "501-1000";
		return "1000+";
	}
}
