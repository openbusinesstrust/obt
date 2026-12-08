/** The mandate as ODRL 2.2 for independent tools (OBT Part 2 clause 11.2). See mandateOdrl.mjs. */
export const ODRL_DIR: string;
export const LOCAL_DOCUMENTS: Readonly<Record<string, string>>;
export const PROFILE: string;
export const VALIDATOR_SHAPES: string;
export function documentLoader(url: string): Promise<{ contextUrl: null; documentUrl: string; document: Record<string, unknown> }>;
export function relativeTermsIn(expanded: unknown): string[];
export interface OdrlValidator { validate(quads: unknown[]): Promise<{ valid: boolean; validationResults: unknown[] }> }
export function validatorFor(profileTtl: string): OdrlValidator;
export function readAsOdrl(mandate: unknown, validator: OdrlValidator): Promise<{ expanded: unknown; relative: string[]; quads: number; valid: boolean; results: string[] }>;
