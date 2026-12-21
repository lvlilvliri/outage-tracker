import { Exo_2 } from "next/font/google";

/** Основной шрифт интерфейса. Variable: толщина 100–900, есть кириллица. */
export const exo = Exo_2({
  subsets: ["latin", "cyrillic"],
  variable: "--font-exo",
  display: "swap",
});
