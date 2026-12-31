import type { IArchitecturePart } from '../models/project.model.js';

const MAX_PARTS = 6;

/** Keeps the diagram drawable: unique names, and links only to parts in it. */
export const cleanParts = (parts: IArchitecturePart[]): IArchitecturePart[] => {
  const unique = [
    ...new Map(
      parts
        .map((part) => ({ ...part, name: part.name.trim() }))
        .filter((part) => part.name)
        .map((part) => [part.name, part]),
    ).values(),
  ].slice(0, MAX_PARTS);
  const names = new Set(unique.map((part) => part.name));

  return unique.map((part) => ({
    ...part,
    uses: [...new Set(part.uses.map((name) => name.trim()))].filter(
      (name) => name !== part.name && names.has(name),
    ),
  }));
};
