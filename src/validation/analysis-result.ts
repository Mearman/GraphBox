/**
 * Validation of a specified graph property by running its analyser on the generated graph.
 */

import type { AnalyzerGraph } from "../analyzer/types.js";
import type { TestGraph } from "../generation/generators/types.js";
import { fromTestGraph, toAnalyzerGraph } from "../utils/graph-adapters.js";
import type { PropertyValidationResult } from "./types.js";

/**
 * Compare the specified kind of a property with what its analyser finds. Valid only when the two agree, so a property the analyser cannot decide is not valid.
 * @param property - Property name reported in the result
 * @param graph - Generated graph
 * @param expected - Kind the specification asks for
 * @param analyze - Analyser of the property
 */
export const validateByAnalysis = (
	property: string,
	graph: TestGraph,
	expected: string | undefined,
	analyze: (g: AnalyzerGraph) => { kind: string },
): PropertyValidationResult => {
	if (expected === undefined || expected === "unconstrained") {
		return { property, expected: "unconstrained", actual: "unconstrained", valid: true };
	}
	const actual = analyze(toAnalyzerGraph(fromTestGraph(graph))).kind;
	if (actual === expected) return { property, expected, actual, valid: true };
	const message = actual === "unconstrained" ? `${property} cannot be decided for this graph` : `Expected ${expected} but found ${actual}`;
	return { property, expected, actual, valid: false, message };
};
