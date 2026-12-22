import { computePlanar } from "../analyzer/geometric.js";
import type { TestGraph } from "../generation/generators/types"
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types";

// ============================================================================
// GEOMETRIC VALIDATORS
// ============================================================================

/**
 * Validate unit disk graph property.
 * Unit disk graphs are defined by geometric constraints (points within radius).
 * @param graph
 *
 * Trusts generator metadata where it is present, or does not check the structure: a valid result is not proof that the graph has the property.
 */
export const validateUnitDisk = (graph: TestGraph): PropertyValidationResult => {
	const { spec, nodes, edges } = graph;

	if (spec.unitDisk?.kind !== "unit_disk") {
		return {
			property: "unitDisk",
			expected: spec.unitDisk?.kind ?? "unconstrained",
			actual: spec.unitDisk?.kind ?? "unconstrained",
			valid: true,
		};
	}

	if (nodes.length < 2) {
		return {
			property: "unitDisk",
			expected: "unit_disk",
			actual: "trivial",
			valid: true,
		};
	}

	// Check for coordinate metadata
	const hasCoordinates = nodes.every(n => n.data?.x !== undefined && n.data?.y !== undefined);

	if (hasCoordinates) {
		const unitRadius = spec.unitDisk?.kind === "unit_disk" && spec.unitDisk.unitRadius !== undefined
			? spec.unitDisk.unitRadius
			: 1;

		// Verify all edges satisfy distance constraint
		for (const edge of edges) {
			const sourceNode = nodes.find(n => n.id === edge.source);
			const targetNode = nodes.find(n => n.id === edge.target);

			if (!sourceNode || !targetNode) continue;
			if (!sourceNode.data || !targetNode.data) continue;

			const dx = (sourceNode.data.x as number) - (targetNode.data.x as number);
			const dy = (sourceNode.data.y as number) - (targetNode.data.y as number);
			const distribution = Math.hypot(dx, dy);

			if (distribution > unitRadius) {
				return {
					property: "unitDisk",
					expected: "unit_disk",
					actual: "invalid_edge",
					valid: false,
					message: `Edge distance ${distribution.toFixed(2)} exceeds unit radius ${unitRadius}`,
				};
			}
		}

		const adjacent = new Set(edges.flatMap(e => [`${e.source} ${e.target}`, `${e.target} ${e.source}`]));
		const missing = nodes.some((u, at) => nodes.slice(at + 1).some(w =>
			!adjacent.has(`${u.id} ${w.id}`) &&
			Math.hypot((u.data?.x as number) - (w.data?.x as number), (u.data?.y as number) - (w.data?.y as number)) <= unitRadius));
		if (missing) {
			return {
				property: "unitDisk",
				expected: "unit_disk",
				actual: "missing_edge",
				valid: false,
				message: `Two points within the unit radius ${unitRadius} are not joined`,
			};
		}

		return {
			property: "unitDisk",
			expected: "unit_disk",
			actual: "unit_disk",
			valid: true,
		};
	}

	return {
		property: "unitDisk",
		expected: "unit_disk",
		actual: "unknown",
		valid: true,
		message: "Unit disk validation requires coordinate metadata",
	};
};

/**
 * Validate planar graph property.
 * Planar graphs can be drawn in the plane without edge crossings.
 * @param graph
 */
export const validatePlanar = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("planar", graph, graph.spec.planar?.kind, computePlanar);
