/**
 * The options every OBT schema is compiled with, at run time (the schema validators) and ahead of time (a browser
 * build, build/standaloneSchema.ts): one value, in a module that imports nothing, so a build script reads it without
 * loading ajv until it compiles.
 */
export const AJV_OPTIONS = { allErrors: true, strict: false, unicodeRegExp: true } as const;
