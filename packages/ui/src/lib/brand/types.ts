/** One logo of the brand icon pack (24×24 path from Simple Icons). */
export interface BrandIcon {
  slug: string;
  title: string;
  /** Brand colour, "#rrggbb". */
  hex: string;
  /** SVG path data in a 0 0 24 24 box. */
  path: string;
  /** Other names the app is known by, letters and digits only. */
  aliases: string[];
}
