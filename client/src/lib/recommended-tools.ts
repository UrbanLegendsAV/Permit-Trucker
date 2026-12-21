/**
 * Tools the owner of this app recommends to food truck operators.
 *
 * This is the only place these entries live. To change the wording or the link,
 * edit the entry. To stop showing a tool, delete its entry. With an empty list the
 * home card, the Account link and the "Recommended tools" page all disappear.
 *
 * Only state what the app's owner has confirmed about a tool. No prices, features
 * or other claims that have not been checked with the tool's maker.
 */
export interface RecommendedTool {
  /** Short id, used to remember that a person closed the card. */
  id: string;
  name: string;
  /** One line saying what it is. */
  description: string;
  url: string;
  /** Shown next to the link whenever the link is shown. */
  disclosure: string;
  /** Show a small card for this tool low on the home screen. At most the first one is shown. */
  showOnHome: boolean;
}

export const RECOMMENDED_TOOLS: RecommendedTool[] = [
  {
    id: "tabl",
    name: "TABL",
    description: "A point-of-sale system built for food trucks, for taking in-person sales and selling at public events.",
    url: "https://choose.tabl.page/?ref=biz_ZnXo6WM4",
    disclosure: "This is a referral link. The makers of PermitPilot may receive a referral bonus if you sign up.",
    showOnHome: true,
  },
];

export const NOT_A_REQUIREMENT = "Recommended tool, not a permit requirement";
