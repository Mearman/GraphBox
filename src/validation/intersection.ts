/**
 * Circular-arc class validators.
 */

import {
	computeCircularArc,
	computeProperCircularArc
} from "../analyzer/intersection.js";
import type { TestGraph } from "../generation/generators/types.js";
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types.js";

/**
 * Validate the CircularArc property.
 * @param graph - Test graph to validate
 */
export const validateCircularArc = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("CircularArc", graph, graph.spec.circularArc?.kind, computeCircularArc);

/**
 * Validate the ProperCircularArc property.
 * @param graph - Test graph to validate
 */
export const validateProperCircularArc = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("ProperCircularArc", graph, graph.spec.properCircularArc?.kind, computeProperCircularArc);
