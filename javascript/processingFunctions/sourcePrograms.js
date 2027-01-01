import { parse } from "acorn";

// The book prints expressions without a semicolon where it shows a value, and Source rejects them.
// A program that does not parse, such as a template of the book, is returned as it is.
export const insertSemicolons = program => {
  const positions = [];
  try {
    parse(program, {
      ecmaVersion: 2022,
      sourceType: "module",
      onInsertedSemicolon: position => positions.push(position)
    });
  } catch {
    return program;
  }
  return positions
    .sort((a, b) => b - a)
    .reduce((s, i) => s.slice(0, i) + ";" + s.slice(i), program);
};

// The names that a program declares at the top level, none if it does not parse
export const topLevelNames = program => {
  try {
    return parse(program, {
      ecmaVersion: 2022,
      sourceType: "module"
    }).body.flatMap(statement =>
      statement.type === "FunctionDeclaration"
        ? [statement.id.name]
        : statement.type === "VariableDeclaration"
          ? statement.declarations.map(declaration => declaration.id.name)
          : []
    );
  } catch {
    return [];
  }
};
