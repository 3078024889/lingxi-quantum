import ToolLocalizedHeading from "./ToolLocalizedHeading";
import type {ReactNode} from "react";

export default function AdvancedToolPage(props: {
  title: ReactNode;
  intro: ReactNode;
  children: ReactNode;
  note?: ReactNode;
  guide?: ReactNode;
  hidePriceHint?: boolean;
}) {
  return <ToolLocalizedHeading {...props} />;
}
