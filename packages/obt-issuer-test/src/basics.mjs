// The one small reading that the files of this package share. No import.

/** An object of JSON: not null and not a list. */
export const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
