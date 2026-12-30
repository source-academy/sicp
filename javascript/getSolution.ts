import { getCompanionLanguage } from "./editions";
import { ancestorHasTag } from "./utilityFunctions";

// The exercise's solution for this edition: one inside the other language's
// half of a SPLIT does not belong to it.
export const getSolution = (exercise: Element): Element | undefined =>
  Array.from(exercise.getElementsByTagName("SOLUTION")).find(
    solution => !ancestorHasTag(solution, getCompanionLanguage().blockTag)
  );
