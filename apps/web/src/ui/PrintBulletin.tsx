// "Print bulletin": opens the place's one-page watch bulletin (pages/Bulletin.tsx), made for print.
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { bulletinHref } from "../lib/bulletin";
import { Printer } from "./icons";

export function PrintBulletin({ place, year, group, isDisabled }: { place: number | null | undefined; year: number; group: string | null; isDisabled?: boolean }) {
  if (!place) return null;
  return (
    <Button
      label="Print bulletin"
      tooltip="Open a one-page bulletin of this list, made to print on A4 or Letter"
      icon={<Icon icon={Printer} size="sm" />}
      href={bulletinHref(place, year, group)}
      isDisabled={isDisabled}
    />
  );
}
