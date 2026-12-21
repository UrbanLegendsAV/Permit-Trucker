/**
 * Parts of the product that are not ready for the public are switched off here.
 * Each one can be turned on with an environment variable once it has been finished,
 * tested with real services, and (for anything that shows data) verified.
 *
 *   FEATURE_DIRECTORY=true  public food truck directory, truck pages, claim a listing, map, "find spots"
 *   FEATURE_BADGES=true     badges and leaderboard
 *   FEATURE_BILLING=true    paid plan and Stripe checkout
 *   FEATURE_AUTOFILL=true   document reading, form finder, PDF autofill, portal assistant
 */
export interface FeatureFlags {
  directory: boolean;
  badges: boolean;
  billing: boolean;
  autofill: boolean;
}

const on = (name: string) => process.env[name] === "true";

export function getFeatureFlags(): FeatureFlags {
  return {
    directory: on("FEATURE_DIRECTORY"),
    badges: on("FEATURE_BADGES"),
    billing: on("FEATURE_BILLING"),
    autofill: on("FEATURE_AUTOFILL"),
  };
}
