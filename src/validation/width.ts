/**
 * Width validators. The analysers behind them are heuristics.
 */

import {
	computeCliquewidth,
	computePathwidth
} from "../analyzer/width.js";
import type { TestGraph } from "../generation/generators/types.js";
import { validateByAnalysis } from "./analysis-result.js";
import type { PropertyValidationResult } from "./types.js";

/**
 * Validate the Pathwidth property.
 * @param graph - Test graph to validate
 */
export const validatePathwidth = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("Pathwidth", graph, graph.spec.pathwidth?.kind, computePathwidth);

/**
 * Validate the Cliquewidth property.
 * @param graph - Test graph to validate
 */
export const validateCliquewidth = (graph: TestGraph): PropertyValidationResult =>
	validateByAnalysis("Cliquewidth", graph, graph.spec.cliquewidth?.kind, computeCliquewidth);
