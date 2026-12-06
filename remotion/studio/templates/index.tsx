// The template library (R2a · A1): one component per template, picked by id.
// The EDL carries the template's checked props and the video's theme.
import type { EdlTemplate } from "../../../lib/engine/edl-types";
import { themeColors, type TemplatePropsById } from "../../../lib/engine/templates";
import { BarChart } from "./BarChart";
import { Chat } from "./Chat";
import { Counter } from "./Counter";
import { Kinetic } from "./Kinetic";
import { List } from "./List";
import { Quote } from "./Quote";
import { Stat } from "./Stat";
import { Timeline } from "./Timeline";
import { Title } from "./Title";
import { Versus } from "./Versus";

export const TemplateCard: React.FC<{ template: EdlTemplate; durationFrames: number }> = ({ template, durationFrames }) => {
  const colors = themeColors(template.theme, template.color);
  const common = { colors, durationFrames, words: template.words };
  const p = template.props;
  switch (template.id) {
    case "title":
      return <Title {...common} props={p as TemplatePropsById["title"]} />;
    case "kinetic":
      return <Kinetic {...common} props={p as TemplatePropsById["kinetic"]} />;
    case "list":
      return <List {...common} props={p as TemplatePropsById["list"]} />;
    case "stat":
      return <Stat {...common} props={p as TemplatePropsById["stat"]} />;
    case "bar_chart":
      return <BarChart {...common} props={p as TemplatePropsById["bar_chart"]} />;
    case "versus":
      return <Versus {...common} props={p as TemplatePropsById["versus"]} />;
    case "quote":
      return <Quote {...common} props={p as TemplatePropsById["quote"]} />;
    case "chat":
      return <Chat {...common} props={p as TemplatePropsById["chat"]} />;
    case "counter":
      return <Counter {...common} props={p as TemplatePropsById["counter"]} />;
    case "timeline":
      return <Timeline {...common} props={p as TemplatePropsById["timeline"]} />;
  }
};
