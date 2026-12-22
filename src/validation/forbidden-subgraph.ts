/**
 * Forbidden subgraph class validators.
 */

import {
	computeATFree,
	computeBullFree,
	computeC5Free,
	computeDistanceHereditary,
	computeGemFree,
	computeHHFree,
	computeP5Free
} from "../analyzer/forbidden-subgraph.js";
import type { TestGraph } from "../generation/generators/types.js";
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types.js";

/**
 * Validate the P5Free property.
 * @param graph - Test graph to validate
 */
export const validateP5Free = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("P5Free", graph, graph.spec.p5Free?.kind, computeP5Free);

/**
 * Validate the C5Free property.
 * @param graph - Test graph to validate
 */
export const validateC5Free = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("C5Free", graph, graph.spec.c5Free?.kind, computeC5Free);

/**
 * Validate the BullFree property.
 * @param graph - Test graph to validate
 */
export const validateBullFree = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("BullFree", graph, graph.spec.bullFree?.kind, computeBullFree);

/**
 * Validate the GemFree property.
 * @param graph - Test graph to validate
 */
export const validateGemFree = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("GemFree", graph, graph.spec.gemFree?.kind, computeGemFree);

/**
 * Validate the DistanceHereditary property.
 * @param graph - Test graph to validate
 */
export const validateDistanceHereditary = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("DistanceHereditary", graph, graph.spec.distanceHereditary?.kind, computeDistanceHereditary);

/**
 * Validate the ATFree property.
 * @param graph - Test graph to validate
 */
export const validateATFree = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("ATFree", graph, graph.spec.atFree?.kind, computeATFree);

/**
 * Validate the HHFree property.
 * @param graph - Test graph to validate
 */
export const validateHHFree = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("HHFree", graph, graph.spec.hhFree?.kind, computeHHFree);
