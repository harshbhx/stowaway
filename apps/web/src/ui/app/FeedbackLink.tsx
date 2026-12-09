// "Is this list right for your country? Tell us": one line under a list that opens the public list-feedback form on
// GitHub (.github/ISSUE_TEMPLATE/list-feedback.yml) with the place, year and group already filled in, using GitHub's
// issue-form query parameters (the parameter names are the form's field ids).
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { GROUP_LABEL, yearLabel } from "../../lib/data";

const NEW_ISSUE = "https://github.com/harshbhx/stowaway/issues/new";

/** The list's group as the form's dropdown spells it ("All species" when no group is picked). */
const groupLabel = (group: string | null | undefined) => (group ? GROUP_LABEL[group] ?? group : "All species");

/** The pre-filled form: place, year ("Today" or a past year) and group, and a title that names the list. */
export function feedbackUrl(place: string, year: number, group?: string | null): string {
  const y = yearLabel(year);
  const g = groupLabel(group);
  const q = new URLSearchParams({ template: "list-feedback.yml", title: `List feedback: ${place}, ${y}, ${g}`, place, year: y, group: g });
  return `${NEW_ISSUE}?${q.toString()}`;
}

export function FeedbackLink({ place, year, group, padded }: { place: string; year: number; group?: string | null; padded?: boolean }) {
  return (
    <div className={padded ? "feedback-link padded" : "feedback-link"} data-testid="feedback-link">
      <Text type="supporting" color="secondary">
        Is this list right for your country?{" "}
        <Link href={feedbackUrl(place, year, group)} isExternalLink hasUnderline>
          Tell us
        </Link>
      </Text>
    </div>
  );
}
